import { test } from "node:test";
import assert from "node:assert/strict";
import { priceAfterLine, saleDay } from "./priceAfter.js";

test("the early-bird line", () => {
  assert.equal(saleDay("2027-09-30T00:00:00.000Z"), "Sept 30, 2027");
  assert.equal(priceAfterLine({ cents: 69900, after: 99900, ends: "2027-09-30T00:00:00.000Z", limited: true }),
    "Early bird price. Goes to $999 after Sept 30, 2027, or sooner if early-bird places run out.");
  assert.equal(priceAfterLine({ cents: 69900, after: 99900 }), "Early bird price. Goes to $999 when it ends.");
  assert.equal(priceAfterLine({ cents: 69900, after: null }), "");
  assert.equal(priceAfterLine({ cents: 99900, after: 69900 }), "", "only when higher");
});
