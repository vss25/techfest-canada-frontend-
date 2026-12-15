/* =========================================================
   The app's event (Dec 10 2026)
   ---------------------------------------------------------
   The owner: "Ensure all information in the app is based on the
   same source as its for the website. I want to ensure most
   things are server side so I don't have to rely on app update
   to introduce something."

   The bug behind it: the app asked Sanity for every session,
   speaker and partner with no event filter and carried the 2026
   dates in its own code, so once the Vancouver and Montreal
   agendas were published the Schedule mixed Toronto 2026,
   Vancouver and Montreal and labelled them all Oct 26 / 27 2026.

   Now the app shows ONE event at a time, read from the server's
   event feed (the backend's services/appEventFeed.js):
     GET /api/app/events             the events + defaultEventKey
     GET /api/app/events/:eventKey   that event's details, days
                                     (real dates), sessions,
                                     speakers, partners, tickets
   It opens on defaultEventKey (the person's next event when they
   hold a pass, else the next upcoming one) and the person can
   switch (components/EventSwitcher.jsx). Dates, days, the venue,
   the event's name, the countdown and "what's on now" all come
   from the chosen event.

   If the feed can't be read and there is no saved copy (the
   endpoint not deployed yet), the app falls back to what it did
   before, but only for the 2026 Toronto event (FALLBACK_EVENT
   below, the same event the website falls back to), so events
   are never mixed.

   This file is the pure part (no window, no network), tested in
   eventFeed.test.mjs. lib/cms.js does the reading and the store.
========================================================= */

export const FALLBACK_EVENT_KEY = "ttfc-2026-main";
const FALLBACK_EVENT_ID = "event-ttfc-2026-main";

/** The 2026 Toronto event as the feed would describe it: used only while the feed has never been read. */
export const FALLBACK_EVENT = Object.freeze({
  eventKey: FALLBACK_EVENT_KEY,
  name: "The Tech Festival Canada 2026",
  label: "Toronto · Main Event 2026",
  city: "Toronto",
  type: "main-event",
  year: 2026,
  startDate: "2026-10-26",
  endDate: "2026-10-27",
  dateLabel: "Oct 26, 2026 – Oct 27, 2026",
  statusNote: "",
  timezone: "America/Toronto",
  venue: Object.freeze({ name: "The Westin Harbour Castle", address: "1 Harbour Square, Toronto, ON M5J 1A6" }),
});
export const FALLBACK_DAYS = Object.freeze([
  Object.freeze({ day: 1, date: "2026-10-26", label: "Mon, Oct 26" }),
  Object.freeze({ day: 2, date: "2026-10-27", label: "Tue, Oct 27" }),
]);

/* The fallback's Sanity queries: today's fields, scoped to the 2026 event with the website's rule
   (src/lib/events.js SCOPED: an empty `events` list means every event). */
const SCOPE = `(!defined(events) || count(events) == 0 || "${FALLBACK_EVENT_ID}" in events[]._ref)`;
export const FALLBACK_QUERIES = Object.freeze({
  sessions: `*[_type=="session" && !(_id in path("drafts.**")) && ${SCOPE}]|order(day asc, time asc){_id,sessionId,day,time,endTime,title,type,format,featured,isBreak,pillar,sector,stage,description,speakers[]{name,org},moderator{name,org},polls,qa}`,
  speakers: `*[_type=="speaker" && !(_id in path("drafts.**")) && ${SCOPE}]|order(order asc, coalesce(rowPosition,9999) asc){_id,name,title,company,bio,linkedin,speakerType,techPillar,sector,featured,"imageUrl":image.asset->url,"crop":image.crop,"hotspot":image.hotspot,"dims":image.asset->metadata.dimensions}`,
  // Partners: the website's rule, and the apps' own switch still hides (as the feed does).
  partners: `*[_type=="partner" && active != false && showOnWebsite != false && showInApp != false && ${SCOPE}]|order(category asc, order asc, name asc){_id,name,category,order,"website":coalesce(url, website),displayName,logoScale,"logo":logo.asset->url,matrixGroup,description}`,
});

const str = (v) => (typeof v === "string" ? v.trim() : "");
const list = (v) => (Array.isArray(v) ? v : []);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/* ---------- reading the feed's answers ---------- */

/** GET /api/app/events → { events, defaultEventKey }, or null when it isn't the feed's answer. */
export function cleanFeedList(json) {
  const events = list(json?.events).filter((e) => e && str(e.eventKey) && str(e.name));
  if (!events.length) return null;
  const def = str(json.defaultEventKey);
  return { events, defaultEventKey: events.some((e) => e.eventKey === def) ? def : events[0].eventKey };
}

/** GET /api/app/events/:eventKey → { event, days, sessions, speakers, partners, tickets }, or null when it isn't one. */
export function cleanFeedDetail(json) {
  const e = json?.event;
  if (!e || !str(e.eventKey) || !Array.isArray(json.sessions) || !Array.isArray(json.speakers) || !Array.isArray(json.partners)) return null;
  return {
    event: e, days: list(json.days), sessions: json.sessions, speakers: json.speakers, partners: json.partners,
    tickets: json.tickets && typeof json.tickets === "object" ? json.tickets : { announced: false, types: [] },
  };
}

/** The event the app shows: the person's own choice while it is still one of the events, else the server's default. */
export function pickEventKey({ events = [], defaultEventKey = "", chosen = "" } = {}) {
  const keys = list(events).map((e) => e?.eventKey).filter(Boolean);
  if (chosen && keys.includes(chosen)) return chosen;
  if (defaultEventKey && keys.includes(defaultEventKey)) return defaultEventKey;
  return keys[0] || FALLBACK_EVENT_KEY;
}

/* ---------- time in the event's own city ---------- */

function offsetMs(timeZone, ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second)) - ms;
}

/** A wall-clock time ("2027-03-30", "09:05") in `timeZone` → ms; null when unreadable. */
export function zonedMs(date, hhmm = "00:00", timeZone = "America/Toronto") {
  const m = /^(\d{1,2}):(\d{2})$/.exec(str(hhmm));
  if (!DATE.test(str(date)) || !m) return null;
  const [y, mo, d] = date.split("-").map(Number);
  const wall = Date.UTC(y, mo - 1, d, Number(m[1]), Number(m[2]));
  try {
    const t = wall - offsetMs(timeZone, wall);
    return wall - offsetMs(timeZone, t);
  } catch { return null; }   // a timezone this browser doesn't know
}

export function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Today's date ("YYYY-MM-DD") in `timeZone`. */
export function todayIn(timeZone, at = Date.now()) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date(at)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  } catch { return new Date(at).toISOString().slice(0, 10); }
}

const fmt = (date, opts) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...opts }).format(new Date(`${date}T12:00:00Z`)).replace(/\./g, "");
/** "Mon, Oct 26" */
export const dateDayLabel = (date) => (DATE.test(str(date)) ? fmt(date, { weekday: "short", month: "short", day: "numeric" }) : "");
/** "Oct 26" */
export const dateShortLabel = (date) => (DATE.test(str(date)) ? fmt(date, { month: "short", day: "numeric" }) : "");

/* ---------- days ---------- */

/** A session's day line: "Mon, Oct 26"; "Day 2" while the event has no date. */
export function sessionDayLabel(s, days = []) {
  const row = list(days).find((d) => d.day === s?.day);
  return str(row?.label) || dateDayLabel(s?.date) || (s?.day ? `Day ${s.day}` : "");
}

/** The Schedule's day buttons: "Day 1 · Oct 26", "Day 2 · Oct 27"; a one-day event: "Tue, Mar 30"; no date yet: "Day 1". */
export function dayOptions(days = []) {
  const rows = list(days).filter((d) => Number.isInteger(d?.day));
  if (!rows.length) return [{ value: 1, label: "Agenda" }];
  if (rows.length === 1) return [{ value: rows[0].day, label: dateDayLabel(rows[0].date) || "Agenda" }];
  return rows.map((d) => ({ value: d.day, label: d.date ? `Day ${d.day} · ${dateShortLabel(d.date)}` : `Day ${d.day}` }));
}

/** The event's day number that `at` falls on (in the event's city), else null. */
export function eventDayAt(at, event, days = []) {
  const today = todayIn(event?.timezone || "America/Toronto", at);
  return list(days).find((d) => d.date === today)?.day ?? null;
}

/* ---------- the countdown and "what's on now" ---------- */

/**
 * The event's times, in ms (null while it has no date):
 *   doors      the countdown's target: the first programme session's start (9 AM on the first day until there is one;
 *              the 2026 event: 9 AM, as before)
 *   end        after this the app says thank you: the last session's end (6 PM on the last day until there is one)
 *   heroStart  from the day before the first day until the day after the last (heroEnd), Home shows the session on
 *              now / next instead of the countdown
 * `sessions`: the mapped sessions ({ start, end, type }).
 */
export function eventWindow(event, sessions = []) {
  const tz = event?.timezone || "America/Toronto";
  const start = DATE.test(str(event?.startDate)) ? event.startDate : "";
  if (!start) return { doors: null, end: null, heroStart: null, heroEnd: null };
  const last = DATE.test(str(event?.endDate)) && event.endDate >= start ? event.endDate : start;
  const timed = list(sessions).filter((s) => s && s.type !== "break" && s.start > 0 && s.end > 0);
  const nine = zonedMs(start, "09:00", tz);
  const six = zonedMs(last, "18:00", tz);
  const first = timed.length ? Math.min(...timed.map((s) => s.start)) : null;
  const lastEnd = timed.length ? Math.max(...timed.map((s) => s.end)) : null;
  return {
    doors: event.eventKey === FALLBACK_EVENT_KEY || first === null ? nine : first,
    end: event.eventKey === FALLBACK_EVENT_KEY || lastEnd === null ? six : Math.max(lastEnd, six ?? 0),
    heroStart: zonedMs(addDays(start, -1), "00:00", tz),
    heroEnd: zonedMs(addDays(last, 1), "00:00", tz),
  };
}

/** Does Home show the session on now / next (true) or the countdown (false)? */
export const showsSessionHero = (win, at) => win?.heroStart != null && win?.heroEnd != null && at >= win.heroStart && at < win.heroEnd;

/** "The festival" for the Main Event, "The Briefing" for a city Briefing. */
export const eventNoun = (event) => (event?.type === "briefing" ? "The Briefing" : "The festival");

/** "Toronto · Canada" style line for the venue card; the city alone is enough. */
export const venueOf = (event) => ({ name: str(event?.venue?.name), address: str(event?.venue?.address), city: str(event?.city) });

/* ---------- the feed's rows as the app's CMS rows (lib/cms.js maps them as before) ---------- */

/** Feed sessions → the rows mapSessions reads, with the session's real date and instants. */
export function feedSessionRows(sessions = []) {
  return list(sessions).map((s) => ({
    _id: s.cmsId || s.id, sessionId: s.id, day: s.day, time: s.time, endTime: s.endTime, title: s.title, type: s.type, format: s.format,
    featured: s.featured, isBreak: s.isBreak, pillar: s.pillar || undefined, sector: s.sector || undefined, stage: s.stage || "",
    description: s.description, speakers: list(s.speakers), moderator: s.moderator || undefined, polls: s.polls, qa: s.qa,
    date: s.date || null, startMs: s.startsAt ? Date.parse(s.startsAt) || 0 : 0, endMs: s.endsAt ? Date.parse(s.endsAt) || 0 : 0,
  }));
}

/** The fallback's Sanity sessions → the same rows: the 2026 dates, Toronto time. */
export function fallbackSessionRows(rows = []) {
  return list(rows).map((c) => {
    const date = FALLBACK_DAYS.find((d) => d.day === c?.day)?.date || null;
    return {
      ...c, date,
      startMs: date ? zonedMs(date, c.time, FALLBACK_EVENT.timezone) || 0 : 0,
      endMs: date ? zonedMs(date, c.endTime, FALLBACK_EVENT.timezone) || 0 : 0,
    };
  });
}

/** Feed speakers → the rows mapSpeakers reads (`photoUrl`: the server's face crop). */
export const feedSpeakerRows = (speakers = []) => list(speakers).map((s) => ({
  _id: s.id, name: s.name, title: s.title, company: s.company, bio: s.bio, linkedin: s.linkedin, speakerType: s.speakerType,
  techPillar: s.techPillar, sector: s.sector, featured: s.featured, imageUrl: s.imageUrl, photoUrl: s.photoUrl,
}));

/** Feed partners → the rows mapPartners reads. */
export const feedPartnerRows = (partners = []) => list(partners).map((p) => ({
  _id: p.id, name: p.name, category: p.category, order: p.order, website: p.website, displayName: p.displayName,
  logoScale: p.logoScale, logo: p.logo, matrixGroup: p.matrixGroup, description: p.description,
}));
