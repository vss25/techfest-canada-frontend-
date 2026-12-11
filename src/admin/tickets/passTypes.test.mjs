// Passes as one of an event's ticket types (passTypes.js): which event, the app access and reach labels, the
// picker's list, and what Give a pass sends. Run: node --test src/admin/tickets/passTypes.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  OLD_EVENT, accessLabel, accessOf, accessSummary, eventPassBody, eventPassTypes, isEmailNotReady, isEventPassKey,
  previewKnowsEventPass, reachLabel, reachOf, typeChange, typeOptionLabel, typeOptions,
} from "./passTypes.js";

test("TTFC 2026 keeps its tiers; any other chosen event uses its ticket types", () => {
  assert.equal(isEventPassKey(OLD_EVENT), false);
  assert.equal(isEventPassKey(""), false);
  assert.equal(isEventPassKey(undefined), false);
  assert.equal(isEventPassKey("vancouver-2027-briefing"), true);
});

test("access and reach: missing fields (an older server) read as full and this event", () => {
  assert.deepEqual([accessOf({}), reachOf({})], ["full", "event"]);
  assert.deepEqual([accessOf({ appAccess: "view" }), reachOf({ appReach: "all" })], ["view", "all"]);
  assert.equal(reachOf({ appReach: "everything" }), "event");
  assert.equal(accessLabel({ appAccess: "view" }), "View attendees only");
  assert.equal(accessLabel(null), "Full");
  assert.equal(reachLabel({ appReach: "all" }), "People at every event");
  assert.equal(reachLabel({}), "People at this event");
  assert.equal(reachLabel({ appAccess: "view", appReach: "all" }), ""); // view only can't start messages
});

test("what staff read in the picker", () => {
  assert.equal(typeOptionLabel({ name: "Apex", appReach: "all" }), "Apex · Full · every event");
  assert.equal(typeOptionLabel({ name: "Delegate" }), "Delegate · Full · this event");
  assert.equal(typeOptionLabel({ name: "Visitor", appAccess: "view", appReach: "all" }), "Visitor · View attendees only");
  assert.equal(accessSummary({ appReach: "all" }), "App access: Full. They can message people at every event.");
  assert.equal(accessSummary({}), "App access: Full. They can message people at this event.");
  assert.equal(accessSummary({ appAccess: "view" }), "App access: View attendees only. They can't start messages.");
  assert.equal(accessSummary(null), "");
  for (const s of [typeOptionLabel({ name: "A" }), accessSummary({})]) assert.doesNotMatch(s, /[—–]/);
});

test("the picker lists the event's active types by name", () => {
  const list = [
    { slug: "tech", name: "technology delegate" }, { slug: "old", name: "Old", active: false },
    { name: "No slug" }, { slug: "buy", name: "Buy-side delegate", active: true }, null,
  ];
  assert.deepEqual(eventPassTypes(list).map((t) => t.slug), ["buy", "tech"]);
  assert.deepEqual(eventPassTypes(undefined), []);
  // A pass keeps its own type in the list even when that type is hidden or gone.
  assert.deepEqual(typeOptions(list, "old").map((t) => t.slug), ["buy", "old", "tech"]);
  assert.deepEqual(typeOptions(list, "pass-all", "All access").map((t) => [t.slug, t.name]).at(0), ["pass-all", "All access"]);
  assert.deepEqual(typeOptions(list).map((t) => t.slug), ["buy", "tech"]);
});

test("what is sent: the event and the type's slug instead of a tier; an edit only what changed", () => {
  assert.deepEqual(eventPassBody("vancouver-2027-briefing", "buy"), { eventKey: "vancouver-2027-briefing", ticketType: "buy" });
  const row = { eventPass: true, ticketType: "buy", eventKey: "vancouver-2027-briefing" };
  assert.deepEqual(typeChange(row, "vancouver-2027-briefing", "buy"), {});
  assert.deepEqual(typeChange(row, "vancouver-2027-briefing", "tech"), { ticketType: "tech" });
  assert.deepEqual(typeChange({ eventPass: false, ticketType: "" }, "vancouver-2027-briefing", "tech"), { eventKey: "vancouver-2027-briefing", ticketType: "tech" });
  assert.deepEqual(typeChange(row, "vancouver-2027-briefing", ""), {});
});

test("telling the new server from the old, and its refusal to send", () => {
  assert.equal(previewKnowsEventPass({ warning: "This pass is for another event." }), true);
  assert.equal(previewKnowsEventPass({ subject: "Your Influence Pass" }), false);
  assert.equal(previewKnowsEventPass(null), false);
  assert.equal(isEmailNotReady({ status: 409, code: "event_email_not_ready" }), true);
  assert.equal(isEmailNotReady({ status: 409, code: "" }), false);
  assert.equal(isEmailNotReady(null), false);
});
