// The app's event (Dec 10 2026): one event at a time from the server's feed, its own dates and days, the fallback
// scoped to the 2026 Toronto event so events are never mixed.
// Run: node --test src/app/lib/eventFeed.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  FALLBACK_DAYS, FALLBACK_EVENT, FALLBACK_EVENT_KEY, FALLBACK_QUERIES, addDays, cleanFeedDetail, cleanFeedList, dateDayLabel,
  dayOptions, eventDayAt, eventNoun, eventWindow, fallbackSessionRows, feedPartnerRows, feedSessionRows, feedSpeakerRows,
  pickEventKey, sessionDayLabel, showsSessionHero, todayIn, venueOf, zonedMs,
} from "./eventFeed.js";

const VAN = {
  eventKey: "ttfc-2027-vancouver-briefing", name: "The City Briefing - Vancouver", label: "Vancouver · Briefing 2027", city: "Vancouver", type: "briefing",
  startDate: "2027-03-30", endDate: "2027-03-30", dateLabel: "Mar 30, 2027", timezone: "America/Vancouver", status: "upcoming",
  venue: { name: "JW Marriott Parq", address: "39 Smithe St, Vancouver" },
};
const CAL = { eventKey: "ttfc-2027-calgary-briefing", name: "The City Briefing - Calgary", label: "Calgary · Briefing 2027", city: "Calgary", type: "briefing", startDate: null, endDate: null, dateLabel: "June 2027 · One day", timezone: "America/Edmonton" };
const OLD = { ...FALLBACK_EVENT, status: "past" };
const iso = (ms) => new Date(ms).toISOString();

test("the feed's answers: accepted only in the feed's shape", () => {
  assert.equal(cleanFeedList(null), null);
  assert.equal(cleanFeedList({ error: "Not found" }), null);
  assert.equal(cleanFeedList({ events: [{ name: "No key" }] }), null);
  assert.deepEqual(cleanFeedList({ events: [OLD, VAN], defaultEventKey: VAN.eventKey }), { events: [OLD, VAN], defaultEventKey: VAN.eventKey });
  // A default that isn't one of the events: the first event.
  assert.equal(cleanFeedList({ events: [OLD, VAN], defaultEventKey: "gone" }).defaultEventKey, OLD.eventKey);
  assert.equal(cleanFeedDetail({ event: VAN, sessions: [] }), null);
  const d = cleanFeedDetail({ event: VAN, days: [{ day: 1 }], sessions: [], speakers: [], partners: [] });
  assert.deepEqual(d.tickets, { announced: false, types: [] });
  assert.equal(d.days.length, 1);
});

test("which event the app shows: the person's choice while it exists, else the server's default, else 2026", () => {
  const events = [OLD, VAN, CAL];
  assert.equal(pickEventKey({ events, defaultEventKey: VAN.eventKey }), VAN.eventKey);
  assert.equal(pickEventKey({ events, defaultEventKey: VAN.eventKey, chosen: OLD.eventKey }), OLD.eventKey);
  assert.equal(pickEventKey({ events, defaultEventKey: VAN.eventKey, chosen: "ttfc-2025-gone" }), VAN.eventKey);
  assert.equal(pickEventKey({ events, defaultEventKey: "" }), OLD.eventKey);
  assert.equal(pickEventKey({}), FALLBACK_EVENT_KEY);
});

test("time in the event's own city", () => {
  assert.equal(iso(zonedMs("2026-10-26", "09:00", "America/Toronto")), "2026-10-26T13:00:00.000Z");
  assert.equal(iso(zonedMs("2027-03-30", "09:05", "America/Vancouver")), "2027-03-30T16:05:00.000Z");
  assert.equal(iso(zonedMs("2026-12-10", "00:00", "America/Toronto")), "2026-12-10T05:00:00.000Z");
  assert.equal(zonedMs("", "09:00"), null);
  assert.equal(zonedMs("2027-03-30", "9am"), null);
  assert.equal(zonedMs("2027-03-30", "09:00", "Mars/Olympus"), null);
  assert.equal(addDays("2027-03-31", 1), "2027-04-01");
  assert.equal(todayIn("America/Vancouver", Date.parse("2027-03-31T05:00:00Z")), "2027-03-30");
  assert.equal(dateDayLabel("2027-03-30"), "Tue, Mar 30");
  assert.equal(dateDayLabel("soon"), "");
});

test("days: the Schedule's buttons and each session's day line come from the event's days", () => {
  assert.deepEqual(dayOptions(FALLBACK_DAYS), [{ value: 1, label: "Day 1 · Oct 26" }, { value: 2, label: "Day 2 · Oct 27" }]);
  assert.deepEqual(dayOptions([{ day: 1, date: "2027-03-30", label: "Tue, Mar 30" }]), [{ value: 1, label: "Tue, Mar 30" }]);
  assert.deepEqual(dayOptions([{ day: 1, date: null, label: "Day 1" }, { day: 2, date: null, label: "Day 2" }]), [{ value: 1, label: "Day 1" }, { value: 2, label: "Day 2" }]);
  assert.deepEqual(dayOptions([{ day: 1, date: null, label: "Day 1" }]), [{ value: 1, label: "Agenda" }]);
  assert.deepEqual(dayOptions([]), [{ value: 1, label: "Agenda" }]);
  assert.equal(sessionDayLabel({ day: 2 }, FALLBACK_DAYS), "Tue, Oct 27");
  assert.equal(sessionDayLabel({ day: 1, date: "2027-03-30" }, []), "Tue, Mar 30");
  assert.equal(sessionDayLabel({ day: 3 }, []), "Day 3");
  // Today's day number, in the event's city: 11 PM in Vancouver on the day is still the day.
  const days = [{ day: 1, date: "2027-03-30" }];
  assert.equal(eventDayAt(Date.parse("2027-03-31T06:00:00Z"), VAN, days), 1);
  assert.equal(eventDayAt(Date.parse("2027-03-31T08:00:00Z"), VAN, days), null);
  assert.equal(eventDayAt(Date.parse("2026-10-27T15:00:00Z"), OLD, FALLBACK_DAYS), 2);
  assert.equal(eventDayAt(Date.parse("2026-12-10T15:00:00Z"), OLD, FALLBACK_DAYS), null);
});

test("the countdown and the session hero follow the chosen event, not Oct 26 2026", () => {
  // 2026: exactly what the app had in code (9 AM Oct 26, 6 PM Oct 27, hero Oct 25 → Oct 28, Toronto).
  const old = eventWindow(OLD, [{ type: "keynote", start: zonedMs("2026-10-26", "07:55"), end: zonedMs("2026-10-27", "19:00") }]);
  assert.deepEqual([iso(old.doors), iso(old.end), iso(old.heroStart), iso(old.heroEnd)],
    ["2026-10-26T13:00:00.000Z", "2026-10-27T22:00:00.000Z", "2026-10-25T04:00:00.000Z", "2026-10-28T04:00:00.000Z"]);
  // Vancouver: its first programme session (breaks don't open the doors), its own timezone.
  const tz = "America/Vancouver";
  const sessions = [
    { type: "break", start: zonedMs("2027-03-30", "08:00", tz), end: zonedMs("2027-03-30", "08:30", tz) },
    { type: "keynote", start: zonedMs("2027-03-30", "08:30", tz), end: zonedMs("2027-03-30", "09:00", tz) },
    { type: "panel", start: zonedMs("2027-03-30", "18:30", tz), end: zonedMs("2027-03-30", "19:15", tz) },
  ];
  const van = eventWindow(VAN, sessions);
  assert.deepEqual([iso(van.doors), iso(van.end), iso(van.heroStart), iso(van.heroEnd)],
    ["2027-03-30T15:30:00.000Z", "2027-03-31T02:15:00.000Z", "2027-03-29T07:00:00.000Z", "2027-03-31T07:00:00.000Z"]);
  // No sessions yet: 9 AM to 6 PM on its day.
  const bare = eventWindow(VAN, []);
  assert.deepEqual([iso(bare.doors), iso(bare.end)], ["2027-03-30T16:00:00.000Z", "2027-03-31T01:00:00.000Z"]);
  // No date yet: nothing to count down to, never the session hero.
  const none = eventWindow(CAL, []);
  assert.deepEqual(none, { doors: null, end: null, heroStart: null, heroEnd: null });
  assert.equal(showsSessionHero(none, Date.now()), false);
  assert.equal(showsSessionHero(van, Date.parse("2027-03-30T20:00:00Z")), true);
  assert.equal(showsSessionHero(van, Date.parse("2026-10-26T15:00:00Z")), false);   // Oct 26 2026 means nothing to Vancouver
  assert.equal(showsSessionHero(old, Date.parse("2026-10-26T15:00:00Z")), true);
  assert.equal(eventNoun(VAN), "The Briefing");
  assert.equal(eventNoun(OLD), "The festival");
  assert.deepEqual(venueOf(VAN), { name: "JW Marriott Parq", address: "39 Smithe St, Vancouver", city: "Vancouver" });
  assert.deepEqual(venueOf(CAL), { name: "", address: "", city: "Calgary" });
});

test("the feed's rows carry each session's real date and instants", () => {
  const [row, undated] = feedSessionRows([
    { id: "d1-leuz", cmsId: "session-1f1d", day: 1, date: "2027-03-30", time: "14:20", endTime: "15:15", startsAt: "2027-03-30T21:20:00.000Z", endsAt: "2027-03-30T22:15:00.000Z",
      title: "From Pilot to P&L", type: "Roundtable", format: "dialogue", pillar: "ai", sector: "energy", stage: "", featured: false, isBreak: false, description: "", speakers: [{ name: "Ana Lee", org: "Acme" }], moderator: null, polls: "auto", qa: "auto" },
    { id: "x", day: 1, date: null, time: "09:00", endTime: "10:00", startsAt: null, endsAt: null, title: "No date yet" },
  ]);
  assert.deepEqual([row._id, row.sessionId, row.date, iso(row.startMs), iso(row.endMs)], ["session-1f1d", "d1-leuz", "2027-03-30", "2027-03-30T21:20:00.000Z", "2027-03-30T22:15:00.000Z"]);
  assert.deepEqual([row.pillar, row.moderator, row.speakers.length], ["ai", undefined, 1]);
  assert.deepEqual([undated._id, undated.date, undated.startMs, undated.endMs], ["x", null, 0, 0]);
  const sp = feedSpeakerRows([{ id: "a", name: "Ana Lee", photoUrl: "https://cdn.sanity.io/images/x/y/a.jpg?w=400", imageUrl: "https://cdn.sanity.io/images/x/y/a.jpg" }]);
  assert.deepEqual([sp[0]._id, sp[0].photoUrl], ["a", "https://cdn.sanity.io/images/x/y/a.jpg?w=400"]);
  const pa = feedPartnerRows([{ id: "p1", name: "dell", matrixGroup: "featured", logoScale: 120 }]);
  assert.deepEqual([pa[0]._id, pa[0].matrixGroup, pa[0].logoScale], ["p1", "featured", 120]);
  assert.deepEqual(feedSessionRows(null), []);
});

test("the fallback (feed not deployed, nothing saved): today's behaviour, the 2026 Toronto event only", () => {
  for (const q of Object.values(FALLBACK_QUERIES)) assert.match(q, /"event-ttfc-2026-main" in events\[\]\._ref/);
  assert.match(FALLBACK_QUERIES.partners, /active != false && showOnWebsite != false && showInApp != false/);
  const rows = fallbackSessionRows([{ _id: "a", day: 1, time: "09:00", endTime: "09:30" }, { _id: "b", day: 2, time: "17:00", endTime: "18:00" }, { _id: "c", day: 3, time: "09:00", endTime: "10:00" }]);
  assert.deepEqual(rows.map((r) => r.date), ["2026-10-26", "2026-10-27", null]);
  assert.deepEqual([iso(rows[0].startMs), iso(rows[1].endMs), rows[2].startMs], ["2026-10-26T13:00:00.000Z", "2026-10-27T22:00:00.000Z", 0]);
  assert.equal(FALLBACK_EVENT.venue.name, "The Westin Harbour Castle");
});
