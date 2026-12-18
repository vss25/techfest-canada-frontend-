import { test } from "node:test";
import assert from "node:assert/strict";
import { takesApplications, eventOver, applyProblem, applyProblems, applyPayload, APPLY_INTERESTS } from "./sessionApply.js";

const OK = { name: "Priya Raman", email: "priya@example.com", message: "I run automation at a utility.", consent: true };

test("the Apply button shows on roundtables and case studies only", () => {
  for (const t of ["Roundtable", "Round table", "Executive Round-Table", "Case Study", "Case studies"]) assert.equal(takesApplications(t), true, t);
  for (const t of ["Panel Session", "Keynote", "Workshop", "", null, undefined]) assert.equal(takesApplications(t), false, String(t));
  assert.equal(takesApplications("Roundtable", "Roundtable Report Back"), false);
});

test("not once the event is over", () => {
  assert.equal(eventOver("2027-03-30", "", Date.parse("2027-03-31T20:00:00Z")), false);
  assert.equal(eventOver("2027-03-30", "", Date.parse("2027-04-02T00:00:00Z")), true);
  assert.equal(eventOver("2026-10-26", "2026-10-27", Date.parse("2026-12-18")), true);
  assert.equal(eventOver("", "", Date.parse("2030-01-01")), false);
});

test("the form's checks: name, email, why, an optional LinkedIn link, consent", () => {
  assert.equal(applyProblem(OK), null);
  assert.equal(applyProblem({ ...OK, name: " " }).field, "name");
  assert.equal(applyProblem({ ...OK, email: "priya@" }).field, "email");
  assert.equal(applyProblem({ ...OK, message: "" }).field, "message");
  assert.equal(applyProblem({ ...OK, consent: false }).field, "consent");
  assert.equal(applyProblem({ ...OK, linkedin: "example.com/me" }).field, "linkedin");
  for (const li of ["linkedin.com/in/priya", "https://www.linkedin.com/in/priya/", "ca.linkedin.com/in/priya"]) assert.equal(applyProblem({ ...OK, linkedin: li }), null, li);
  assert.equal(applyProblem({ ...OK, phone: "" }), null);
});

test("what is sent: the session's id, the page's event, known interests only", () => {
  const row = { id: "s1", title: "Structuring the Deal", kind: "Roundtable", range: "2:20 – 3:15 PM", time: "2:20" };
  const p = applyPayload({ ...OK, name: " Priya Raman ", interests: ["speaking", "x", "delegation"] }, row, { eventId: "ev-van", eventName: "Vancouver · March 30, 2027" });
  assert.deepEqual(p, {
    name: "Priya Raman", email: "priya@example.com", phone: "", message: "I run automation at a utility.", linkedin: "",
    interests: ["delegation", "speaking"], consent: true, sessionId: "s1", eventId: "ev-van",
    sessionTitle: "Structuring the Deal", sessionType: "Roundtable", sessionTime: "2:20 – 3:15 PM", eventName: "Vancouver · March 30, 2027",
  });
  assert.equal(APPLY_INTERESTS.length, 4);
});

test("every problem is listed, so the Apply button stays off until none is left", () => {
  assert.deepEqual(applyProblems({}).map((p) => p.field), ["name", "email", "message", "consent"]);
  assert.deepEqual(applyProblems({ ...OK, linkedin: "nope" }).map((p) => p.field), ["linkedin"]);
  assert.deepEqual(applyProblems({ ...OK, consent: false }).map((p) => p.field), ["consent"]);
  assert.deepEqual(applyProblems(OK), []);
  assert.deepEqual(applyProblems({ ...OK, phone: "", linkedin: "" }), []);
});
