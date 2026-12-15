// Whose limit is it: my pass (view only / no pass) or the other person's switches? (Dec 10 2026, the owner: "fix it")
// Run: node --test src/app/lib/passLimits.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  contactCause, hasPass, otherLimitText, ownLimits, ownPassCopy, passAccessOf, passReachOf, refusalMessage, refusedByPass,
  NO_PASS_TEXT,
} from "./passLimits.js";

const FULL = { sendMessages: true, sendRequests: true, shareContact: true };
const VIEW = { sendMessages: false, sendRequests: false, shareContact: false };
const ticket = [{ ticketId: "a1b2c3d4e5f6", type: "connect" }];
const viewer = (rights, extra = {}, user = { tickets: ticket }) => ownLimits({ signedIn: true, me: { id: "me", rights, ...extra }, user });

test("missing fields default: no passAccess, reach is all, nothing held back", () => {
  assert.equal(passAccessOf(undefined), null);
  assert.equal(passAccessOf({}), null);
  assert.equal(passAccessOf({ passAccess: "something new" }), null);
  assert.equal(passAccessOf({ passAccess: "view" }), "view");
  assert.equal(passAccessOf({ passAccess: "full" }), "full");
  assert.equal(passReachOf(undefined), "all");
  assert.equal(passReachOf({}), "all");
  assert.equal(passReachOf({ passReach: "event" }), "event");
  // An older server: no rights, no passAccess, no passReach.
  const own = ownLimits({ signedIn: true, me: { id: "me" }, user: { tickets: ticket } });
  assert.deepEqual(own, { messages: false, requests: false, share: false, any: false, noPass: false, access: null, reach: "all" });
  // Nothing loaded yet.
  assert.equal(ownLimits().any, false);
  assert.equal(ownLimits({ signedIn: true }).any, false);
});

test("a full pass is allowed; a view-only pass is held back by its own rights", () => {
  assert.equal(viewer(FULL, { passAccess: "full" }).any, false);
  const own = viewer(VIEW, { passAccess: "view" });
  assert.deepEqual([own.messages, own.requests, own.share, own.any, own.noPass, own.access], [true, true, true, true, false, "view"]);
  // The rights decide, as the buttons do (lib/auth.js can): "view" without a false right holds nothing back.
  assert.equal(viewer(FULL, { passAccess: "view" }).any, false);
  // One right off only.
  const msgOnly = viewer({ ...FULL, sendMessages: false });
  assert.deepEqual([msgOnly.messages, msgOnly.requests, msgOnly.share], [true, false, false]);
});

test("guests are never 'own pass' limited: they keep Get a pass to …", () => {
  const own = ownLimits({ signedIn: false, me: { rights: VIEW, passAccess: "view" }, user: null });
  assert.equal(own.any, false);
  assert.equal(ownPassCopy(own), null);
});

test("no pass: only when /auth/me answered with no tickets", () => {
  assert.equal(hasPass(null), null);
  assert.equal(hasPass({}), null);
  assert.equal(hasPass({ tickets: [] }), false);
  assert.equal(hasPass({ tickets: ticket }), true);
  assert.equal(viewer(VIEW, { passAccess: "view" }, { tickets: [] }).noPass, true);
  assert.equal(viewer(VIEW, { passAccess: null }, { tickets: [] }).noPass, true);
  assert.equal(viewer(VIEW, {}, null).noPass, false); // not known → the pass wording, never "you have no pass"
  assert.equal(viewer(FULL, {}, { tickets: [] }).noPass, false); // staff and others with full rights: nothing to say
});

test("cause per action: own pass, the other person, or allowed", () => {
  const full = viewer(FULL), view = viewer(VIEW);
  assert.deepEqual(contactCause({ own: full, canMsg: true, canReq: true }), { message: "ok", request: "ok" });
  assert.deepEqual(contactCause({ own: full, canMsg: false, canReq: true }), { message: "other", request: "ok" });
  assert.deepEqual(contactCause({ own: full, canMsg: false, canReq: false }), { message: "other", request: "other" });
  assert.deepEqual(contactCause({ own: view, canMsg: false, canReq: false }), { message: "own", request: "own" });
  // Already connected (the request side is fine) on a view-only pass: only messaging is mine.
  assert.deepEqual(contactCause({ own: view, canMsg: false, canReq: true }), { message: "own", request: "ok" });
  // My pass can't message; they don't take requests.
  const msgOnly = viewer({ ...FULL, sendMessages: false });
  assert.deepEqual(contactCause({ own: msgOnly, canMsg: false, canReq: false }), { message: "own", request: "other" });
  assert.deepEqual(contactCause({ own: undefined, canMsg: false, canReq: false }), { message: "other", request: "other" });
});

test("own-pass wording and its button", () => {
  const view = viewer(VIEW, { passAccess: "view" });
  assert.deepEqual(ownPassCopy(view, { message: "own", request: "ok" }),
    { title: "Your pass is view only", text: "Your pass lets you see who's attending. Messaging comes with passes that have full app access.", cta: "See passes" });
  assert.equal(ownPassCopy(view, { message: "own", request: "own" }).text, "Your pass lets you see who's attending. Messaging and connecting come with passes that have full app access.");
  assert.equal(ownPassCopy(view, { message: "ok", request: "own" }).text, "Your pass lets you see who's attending. Connecting comes with passes that have full app access.");
  assert.equal(ownPassCopy(view).text, "Your pass lets you see who's attending. Messaging and connecting come with passes that have full app access.");
  const none = viewer(VIEW, {}, { tickets: [] });
  assert.deepEqual(ownPassCopy(none, { message: "own", request: "own" }), { title: "Get a pass to message and meet people", text: NO_PASS_TEXT, cta: "Get a pass" });
  assert.equal(NO_PASS_TEXT, "Get a pass to message and meet people.");
  // Not my pass → nothing from here.
  assert.equal(ownPassCopy(view, { message: "other", request: "other" }), null);
  assert.equal(ownPassCopy(viewer(FULL)), null);
  assert.equal(ownPassCopy(null), null);
  // No dashes as punctuation in what people read.
  for (const c of [ownPassCopy(view), ownPassCopy(none)]) assert.doesNotMatch(`${c.title} ${c.text} ${c.cta}`, /[–—]| - /);
});

test("the other person's switches keep the wording they had", () => {
  assert.equal(otherLimitText("Maya", { canMsg: false, canReq: false }), "Maya isn't taking messages or connection requests in the app. Catch them in person at the festival.");
  assert.equal(otherLimitText("Maya", { canMsg: false, canReq: true }), "Maya isn't taking messages in the app. Send a connection request instead.");
  assert.equal(otherLimitText("Maya", { canMsg: true, canReq: false }), "Maya isn't taking connection requests in the app.");
  assert.equal(otherLimitText("Maya", { canMsg: true, canReq: true }), null);
});

test("a refused call shows the server's sentence, not its code", () => {
  assert.equal(refusalMessage({ error: "Your pass can view attendees but can't send messages." }), "Your pass can view attendees but can't send messages.");
  assert.equal(refusalMessage({ error: "view_only", message: "Your pass can view attendees only." }), "Your pass can view attendees only.");
  assert.equal(refusalMessage({ error: "cross_event", message: "Your pass can message people at your event." }), "Your pass can message people at your event.");
  assert.equal(refusalMessage({ message: "Only a sentence." }), "Only a sentence.");
  assert.equal(refusalMessage({ error: "Forbidden" }), "Forbidden");
  assert.equal(refusalMessage({ error: "A sentence.", message: "Another." }), "A sentence.");
  assert.equal(refusalMessage({}), "");
  assert.equal(refusalMessage(null), "");
  assert.equal(refusalMessage({ error: { nested: true } }), "");
});

test("a 403 on send offers the passes only when my pass is limited", () => {
  assert.equal(refusedByPass(403, viewer(VIEW, { passAccess: "view" })), true);
  assert.equal(refusedByPass(403, viewer(FULL, { passAccess: "full", passReach: "event" })), true); // another event's attendee
  assert.equal(refusedByPass(403, viewer(FULL, { passAccess: "view" })), true); // rights were stale; the server said no
  assert.equal(refusedByPass(403, viewer(FULL, { passAccess: "full", passReach: "all" })), false); // they switched messages off
  assert.equal(refusedByPass(403, viewer(FULL)), false);
  assert.equal(refusedByPass(500, viewer(VIEW)), false);
  assert.equal(refusedByPass(0, viewer(VIEW)), false);
  assert.equal(refusedByPass(403, undefined), false);
});
