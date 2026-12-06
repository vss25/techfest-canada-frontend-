import { test } from "node:test";
import assert from "node:assert/strict";
import { splitPowerPass } from "./powerPassLink.js";

test("the combo's Power Pass line splits around the link", () => {
  assert.deepEqual(splitPowerPass("The Flagship Event, November 2027: the Power Pass, with both days"),
    ["The Flagship Event, November 2027: ", "the Power Pass", ", with both days"]);
  assert.equal(splitPowerPass("Breakfast and lunch on both days"), null);
  assert.equal(splitPowerPass("Early Bird Power Pass"), null, "a name, not the phrase");
});
