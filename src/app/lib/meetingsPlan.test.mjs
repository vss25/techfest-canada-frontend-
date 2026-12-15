// Meetings (Dec 10 2026): the pure decisions of the Meetings screens. Run: node --test src/app/lib/meetingsPlan.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { acceptChoices, clashWith, isLive, loadFailure, lockView, requestOptions, toggleSlot, waitingCount, whenLine } from "./meetingsPlan.js";

test("a server from before meetings (404) means keep today's behaviour; other failures are errors", () => {
  assert.equal(loadFailure({ status: 404 }), "missing");
  assert.equal(loadFailure({ status: 500 }), "error");
  assert.equal(loadFailure({ status: 0 }), "error");
  assert.equal(isLive({ status: "missing", data: null }), false);
  assert.equal(isLive({ status: "ready", data: { events: [] } }), false);
  assert.equal(isLive({ status: "ready", data: { events: [{ eventKey: "x" }] } }), true);
  assert.equal(isLive(undefined), false);
});

test("picking times: on and off, in order, never more than the server allows", () => {
  let p = toggleSlot([], "2027-10-25T15:00:00.000Z", 3);
  p = toggleSlot(p, "2027-10-25T14:00:00.000Z", 3);
  assert.deepEqual(p, ["2027-10-25T14:00:00.000Z", "2027-10-25T15:00:00.000Z"]);
  p = toggleSlot(p, "2027-10-25T16:00:00.000Z", 3);
  assert.equal(toggleSlot(p, "2027-10-25T17:00:00.000Z", 3).length, 3);
  assert.deepEqual(toggleSlot(p, "2027-10-25T15:00:00.000Z", 3), ["2027-10-25T14:00:00.000Z", "2027-10-25T16:00:00.000Z"]);
  assert.deepEqual(toggleSlot(["a"], "b", 1), ["a"]);
});

test("what I can accept: proposed times still ahead, or the other person's new time on a confirmed meeting", () => {
  const pending = { status: "pending", actions: ["accept", "decline", "propose"], proposed: [{ id: "1", past: true }, { id: "2", past: false }] };
  assert.deepEqual(acceptChoices(pending).map((s) => s.id), ["2"]);
  assert.deepEqual(acceptChoices({ ...pending, actions: ["cancel"] }), []);
  const change = { status: "confirmed", actions: ["accept", "decline", "cancel", "reschedule"], change: { byMe: false, slots: [{ id: "9" }] } };
  assert.deepEqual(acceptChoices(change).map((s) => s.id), ["9"]);
  assert.deepEqual(acceptChoices({ ...change, change: { byMe: true, slots: [{ id: "9" }] } }), []);
  assert.deepEqual(acceptChoices(null), []);
});

test("the line of times, the waiting count and the server's lock", () => {
  assert.equal(whenLine({ slot: { label: "Mon, Oct 25, 2:00 PM" } }), "Mon, Oct 25, 2:00 PM");
  assert.equal(whenLine({ proposed: [{ label: "A" }, { label: "B" }, { label: "C" }] }), "A, B or C");
  assert.equal(whenLine({ proposed: [{ label: "A" }] }), "A");
  assert.equal(whenLine({}), "");
  assert.equal(waitingCount({ incoming: [1, 2] }), 2);
  assert.equal(waitingCount(null), 0);
  assert.equal(lockView(null), null);
  assert.deepEqual(lockView({ code: "no_pass", message: "A pass unlocks meetings.", cta: { label: "Get a pass", url: "/tickets" } }),
    { code: "no_pass", message: "A pass unlocks meetings.", cta: { label: "Get a pass", url: "/tickets" } });
  assert.equal(lockView({ code: "them_off", message: "Not taking requests.", cta: null }).cta, null);
});

test("a saved session that overlaps a time is the clash; touching ends are not", () => {
  const slot = { start: "2027-10-25T14:00:00.000Z", end: "2027-10-25T14:20:00.000Z" };
  const at = (s) => Date.parse(`2027-10-25T${s}:00.000Z`);
  assert.equal(clashWith(slot, [{ title: "Keynote", start: at("14:10"), end: at("15:00") }]).title, "Keynote");
  assert.equal(clashWith(slot, [{ title: "Before", start: at("13:00"), end: at("14:00") }]), null);
  assert.equal(clashWith(slot, [{ title: "After", start: at("14:20"), end: at("15:00") }]), null);
  assert.equal(clashWith({}, [{ title: "x", start: 1, end: 2 }]), null);
});

test("the events I can ask someone at", () => {
  assert.deepEqual(requestOptions({ options: [{ eventKey: "a", canRequest: false }, { eventKey: "b", canRequest: true }] }).map((o) => o.eventKey), ["b"]);
  assert.deepEqual(requestOptions({}), []);
});
