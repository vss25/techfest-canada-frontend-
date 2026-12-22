import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BUDGET, FLAGSHIP_BUDGET, GOALS, SELLER_DEFAULTS, arrangedMeetings, budgetFor, calcSeller, conversations, reachOf, recommend, tidy } from "./sellerRoi.js";

test("tidy reads typed numbers, strips signs and caps the absurd", () => {
  const v = tidy({ people: "3", booked: "4.4", dealValue: "$75,000", toOpp: "250", toWin: "-5", budget: "" });
  assert.deepEqual(v, { people: 3, booked: 4, dealValue: 75000, toOpp: 100, toWin: 5, budget: 3500 });
  assert.equal(tidy({ people: "abc" }).people, 0);
});

test("the budget starts at the owner's minimum and stays inside its range", () => {
  assert.equal(BUDGET.min, 3500);
  assert.equal(SELLER_DEFAULTS.budget, 3500);
  assert.equal(tidy({ budget: "100" }).budget, 3500);
  assert.equal(tidy({ budget: "8000" }).budget, 8000);
  assert.equal(tidy({ budget: "9999999" }).budget, BUDGET.max);
});

test("a bigger budget reaches more buyers, never more than the room holds", () => {
  let last = 0;
  for (let b = BUDGET.min; b <= BUDGET.max; b += BUDGET.step) {
    const c = conversations(tidy({ ...SELLER_DEFAULTS, budget: b }), 0.6);
    assert.ok(c.total > last, String(b));
    last = c.total;
  }
  assert.ok(reachOf(BUDGET.min) > 0 && reachOf(BUDGET.max) <= 1 && reachOf(1) === reachOf(BUDGET.min));
  const full = conversations(tidy({ ...SELLER_DEFAULTS, people: 20, booked: 15, budget: BUDGET.max }), 1);
  assert.ok(full.total <= 60.5 + 1e-9 && full.reached >= 0);
  const v = tidy({ ...SELLER_DEFAULTS, budget: 9000 });
  assert.ok(conversations(v, 0.9).reached > conversations(v, 0.3).reached);
  assert.equal(conversations(v, 0.9).table, conversations(v, 0.3).table);
});

test("the parts add up, and the visitor's own numbers turn them into pipeline and revenue", () => {
  const r = calcSeller({ people: 1, booked: 2, dealValue: 100000, toOpp: 50, toWin: 50, budget: 3500 }, 0);
  assert.ok(Math.abs(r.table - 7.7) < 0.01);
  assert.equal(r.booked, 2);
  assert.equal(r.reached, 0);
  assert.ok(Math.abs(r.conversations - (r.table + r.booked + r.reached)) < 1e-9);
  assert.ok(Math.abs(r.pipeline - 485000) < 1);
  assert.ok(Math.abs(r.revenue - 242500) < 1);
  assert.ok(Math.abs(r.ratio - 242500 / 3500) < 0.01);
  const more = calcSeller({ ...SELLER_DEFAULTS, budget: 12000 }, 0.6);
  const less = calcSeller({ ...SELLER_DEFAULTS, budget: 4000 }, 0.6);
  assert.ok(more.conversations > less.conversations && more.revenue > less.revenue);
});

test("the recommended way follows the goals", () => {
  assert.equal(recommend([]), "seat");
  assert.equal(recommend(["customers"]), "seat");
  assert.equal(recommend(["lead"]), "pillar");
  assert.equal(recommend(["customers", "lead"]), "pillar");
  assert.equal(recommend(["relationships"]), "reception");
  assert.equal(recommend(["room"]), "host");
  assert.equal(GOALS.length, 4);
});

test("the Flagship's arranged meetings follow the sponsorship sheet", () => {
  assert.deepEqual([10000, 15000, 20000, 25000, 30000, 35000].map(arrangedMeetings), [1, 2, 4, 9, 9, 16]);
  assert.equal(arrangedMeetings(3500), 0);
  assert.equal(budgetFor("flagship"), FLAGSHIP_BUDGET);
  assert.equal(budgetFor("city"), BUDGET);
  assert.equal(tidy({ budget: 3500 }, "flagship").budget, 10000);
  const r = calcSeller({ people: 2, booked: 3, dealValue: 100000, toOpp: 50, toWin: 50, budget: 25000 }, 0.6, "flagship");
  assert.equal(r.arranged, 9);
  assert.equal(r.booked, 6);
  assert.equal(r.conversations, 15);
  assert.equal(r.table + r.reached, 0);
  assert.equal(r.pipeline, 750000);
  assert.equal(r.ratio, 375000 / 25000);
  assert.equal(calcSeller(SELLER_DEFAULTS, 0.6).kind, "city");
});

test("the site names no package and prints no price list", () => {
  for (const f of ["sellerRoi.js", "prospects.js"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!/Bronze|Silver|Gold|Platinum|Presenting|9,?999|4,?999/.test(src), f);
  }
});
