import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dueLine, sinceLabel } from "./proposalsShared.js";

test("days, since labels and the Today line", () => {
  assert.equal(addDays("2026-12-29", 7), "2027-01-05");
  assert.equal(sinceLabel(0), "today");
  assert.equal(sinceLabel(1), "yesterday");
  assert.equal(sinceLabel(5), "5 days ago");
  assert.equal(sinceLabel(28), "4 weeks ago");
  assert.equal(dueLine({}), "");
  assert.equal(dueLine({ overdue: 2, today: 1 }), "3 proposal follow-ups: 2 overdue, 1 due today");
  assert.equal(dueLine({ today: 1 }), "1 proposal follow-up: 1 due today");
});
