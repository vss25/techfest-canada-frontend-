/* node --test src/lib/roi.test.mjs: the return calculator's arithmetic (the visitor's numbers, nothing sent). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { KINDS, LINE, ROI_DEFAULTS, calcRoi, count, dollars, startingPass, tidyInput, times, toNumber } from "./roi.js";

test("the defaults add up by hand", () => {
  // 2 people, $349 passes: 698 + 900 flights + 560 hotel + 180 meals = 2,338.
  const r = calcRoi({ ...ROI_DEFAULTS, passPrice: 349 });
  assert.deepEqual(r.lines.map((l) => [l.key, l.amount]), [["passes", 698], ["flights", 900], ["hotel", 560], ["meals", 180]]);
  assert.equal(r.cost, 2338);
  assert.equal(r.conversations, 16);
  assert.ok(Math.abs(r.opportunities - 3.2) < 1e-9);
  assert.ok(Math.abs(r.pipeline - 160000) < 1e-6);
  assert.ok(Math.abs(r.wins - 0.64) < 1e-9);
  assert.ok(Math.abs(r.revenue - 32000) < 1e-6);
  assert.ok(Math.abs(r.ratio - 32000 / 2338) < 1e-9);
  assert.ok(Math.abs(r.net - 29662) < 1e-6);
  assert.equal(r.breakEvenDeals, 1);
  assert.ok(Math.abs(r.costPerConversation - 146.125) < 1e-9);
});

test("exhibiting and sponsoring add the package; attending never does", () => {
  assert.deepEqual(KINDS, ["attend", "exhibit", "sponsor"]);
  const base = { ...ROI_DEFAULTS, passPrice: 0, packagePrice: 12000 };
  assert.equal(calcRoi({ ...base, kind: "attend" }).lines.some((l) => l.key === "package"), false);
  const ex = calcRoi({ ...base, kind: "exhibit" });
  assert.equal(ex.lines.find((l) => l.key === "package").amount, 12000);
  assert.equal(ex.lines.find((l) => l.key === "package").label, LINE.package);
  assert.equal(ex.cost, calcRoi({ ...base, kind: "attend" }).cost + 12000);
  assert.equal(ex.breakEvenDeals, 1);
  assert.equal(calcRoi({ ...base, kind: "sponsor", dealValue: 5000 }).breakEvenDeals, Math.ceil(ex.cost / 5000));
});

test("no cost, no deal value or no conversations: no made-up ratio", () => {
  const free = calcRoi({ people: 1, passPrice: 0, flights: 0, hotelNight: 0, mealsDay: 0 });
  assert.equal(free.cost, 0);
  assert.equal(free.ratio, null);
  assert.equal(calcRoi({ dealValue: 0 }).breakEvenDeals, null);
  assert.equal(calcRoi({ meetings: 0 }).costPerConversation, null);
  assert.equal(calcRoi({ meetings: 0 }).revenue, 0);
});

test("typed values: commas, dollar signs, nonsense and out-of-range numbers", () => {
  assert.equal(toNumber("dealValue", "1,200,000"), 1200000);
  assert.equal(toNumber("dealValue", "$50 000"), 50000);
  assert.equal(toNumber("meetingToOpp", "25%"), 25);
  assert.equal(toNumber("meetingToOpp", 250), 100);
  assert.equal(toNumber("flights", -5), 0);
  assert.equal(toNumber("people", "abc"), ROI_DEFAULTS.people);
  assert.equal(toNumber("people", ""), 1);     // an emptied box is the smallest allowed, not NaN
  assert.equal(toNumber("flights", ""), 0);
  assert.equal(toNumber("people", 2.6), 3);
  assert.equal(tidyInput({ kind: "nonsense" }).kind, "attend");
  assert.deepEqual(tidyInput(), tidyInput(ROI_DEFAULTS));
  const r = calcRoi({ people: "abc", dealValue: NaN, oppToWin: "x" });
  Object.entries(r).forEach(([k, v]) => { if (typeof v === "number") assert.ok(Number.isFinite(v), k); });
});

test("how numbers are written", () => {
  assert.equal(dollars(2338), "$2,338");
  assert.equal(dollars(1234.56), "$1,235");
  assert.equal(dollars("x"), "$0");
  assert.equal(times(13.69), "14×");
  assert.equal(times(3.24), "3.2×");
  assert.equal(times(null), "");
  assert.equal(count(3.2), "3.2");
  assert.equal(count(0.64), "0.6");
  assert.equal(count(16), "16");
});

test("the starting pass price is the cheapest real ticket on sale", () => {
  assert.equal(startingPass([{ name: "Connect Pass", priceCents: 34900 }, { name: "Influence Pass", priceCents: 49900 }, { name: "Power Pass", priceCents: 99900 }]), 349);
  assert.equal(startingPass([{ name: "Guest", priceCents: 0 }]), 0);
  assert.equal(startingPass(null), 0);
});
