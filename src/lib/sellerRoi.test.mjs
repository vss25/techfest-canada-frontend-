import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GOALS, SELLER_DEFAULTS, WAY_IDS, calcSeller, conversations, recommend, tidy } from "./sellerRoi.js";

test("tidy reads typed numbers, strips signs and caps the absurd", () => {
  const v = tidy({ people: "3", booked: "4.4", dealValue: "$75,000", toOpp: "250", toWin: "-5", budget: "" });
  assert.deepEqual(v, { people: 3, booked: 4, dealValue: 75000, toOpp: 100, toWin: 5, budget: 0 });
  assert.equal(tidy({ people: "abc" }).people, 0);
});

test("each bigger way reaches at least as many buyers, never more than the room holds", () => {
  const v = tidy(SELLER_DEFAULTS);
  const c = WAY_IDS.map((w) => conversations(w, v, 0.6));
  for (let i = 1; i < c.length; i += 1) assert.ok(c[i] > c[i - 1]);
  assert.ok(conversations("host", tidy({ ...SELLER_DEFAULTS, people: 20, booked: 15 }), 1) <= 61);
  assert.ok(conversations("host", v, 0.9) > conversations("host", v, 0.3));
  assert.equal(conversations("seat", v, 0.9), conversations("seat", v, 0.3));
});

test("the visitor's own numbers turn conversations into pipeline and revenue", () => {
  const r = calcSeller({ people: 1, booked: 2, dealValue: 100000, toOpp: 50, toWin: 50, budget: "" }, "seat");
  assert.ok(Math.abs(r.conversations - 9.7) < 0.01);
  assert.ok(Math.abs(r.opportunities - 4.85) < 0.01);
  assert.ok(Math.abs(r.pipeline - 485000) < 1);
  assert.ok(Math.abs(r.revenue - 242500) < 1);
  assert.equal(r.ratio, null);
  assert.equal(r.breakEven, null);
});

test("a return multiple appears only when the visitor gives their own budget", () => {
  const r = calcSeller({ ...SELLER_DEFAULTS, budget: "8000" }, "pillar");
  assert.ok(r.ratio > 0);
  assert.equal(r.breakEven, 8000 / 50000);
  assert.equal(r.ways.length, 4);
  assert.equal(r.ways[3].share, 1);
  assert.ok(r.ways[0].share < 1);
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

test("no package price is in the framework's code", () => {
  for (const f of ["sellerRoi.js", "prospects.js"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.ok(!/3[,.]?500|5[,.]?000\b|10[,.]?000\b/.test(src.replace(/100000000/g, "")), f);
  }
});
