/* =========================================================
   What a technology company could take home from a City Briefing (Dec 22 2026, the owner: "primarily
   targeted towards seller to buy roundtable seat or sponsorship. Use the sponsorship/roundtable data to
   build a framework. But don't show these numbers to the visitor").

   The framework: a way of taking part (prospects.js WAYS) puts a company in front of a number of buyers; the
   visitor's own numbers (what a customer is worth, how often a conversation becomes one) turn that into
   pipeline and revenue. ROOM and REACH are the framework's inside: they are read from the brochures (size of
   the room, roundtables under the Chatham House Rule, the share of buyers at a table). They are STARTER
   figures by Claude for the sales team to correct, and the page never prints them, only what they lead to.

   No package price is in this file or anywhere in the site's code. The visitor sets their own budget
   (BUDGET, from the owner's minimum up). Pure; tests: sellerRoi.test.mjs.
========================================================= */

/* Inside the framework, never printed. */
const ROOM = { delegates: 110, buyerShare: 0.55, tableSeats: 15 };

/* The budget the visitor sets (Dec 22 2026, the owner: "minimum budget at 3500, and the number of meetings
   scale as the budget increases"). Beyond the roundtable and the meetings a team books, a budget puts a
   company in front of a share of the room's other buyers: REACH.min of them at the smallest budget, rising
   to REACH.max at the largest, quickly at first and then more slowly. No package price is in this file:
   the budget is the visitor's own number, and the page never says what a budget buys. */
export const BUDGET = { min: 3500, max: 15000, step: 500 };
const REACH = { min: 0.1, max: 0.4 };
export function reachOf(budget) {
  const b = Math.max(BUDGET.min, Math.min(BUDGET.max, Number(budget) || 0));
  return REACH.min + (REACH.max - REACH.min) * Math.sqrt((b - BUDGET.min) / (BUDGET.max - BUDGET.min));
}

export const WAY_IDS = ["seat", "pillar", "reception", "host"];
export const GOALS = [
  { id: "customers", label: "Win new customers", ways: { seat: 2, pillar: 1 } },
  { id: "lead", label: "Be the name the room hears in our field", ways: { pillar: 3 } },
  { id: "relationships", label: "Build relationships with senior people", ways: { reception: 2, seat: 1 } },
  { id: "room", label: "Be in front of the whole room", ways: { host: 3, reception: 1 } },
];

export const SELLER_DEFAULTS = { people: 2, booked: 4, dealValue: 50000, toOpp: 20, toWin: 20, budget: BUDGET.min };
const LIMIT = { people: 20, booked: 15, dealValue: 100000000, toOpp: 100, toWin: 100, budget: 100000000 };

export function tidy(input = {}) {
  const out = {};
  for (const k of Object.keys(SELLER_DEFAULTS)) {
    const raw = input[k];
    const n = Number(String(raw === undefined || raw === null ? "" : raw).replace(/[^0-9.]/g, ""));
    out[k] = Number.isFinite(n) && n > 0 ? Math.min(n, LIMIT[k]) : 0;
  }
  out.people = Math.round(out.people); out.booked = Math.round(out.booked);
  out.budget = Math.max(BUDGET.min, Math.min(BUDGET.max, out.budget));
  return out;
}

/* The way that best serves the goals ticked: the most votes, the lighter one on a tie; a seat when none is ticked. */
export function recommend(goalIds) {
  const votes = { seat: 0, pillar: 0, reception: 0, host: 0 };
  for (const g of GOALS) if ((goalIds || []).includes(g.id)) for (const [w, n] of Object.entries(g.ways)) votes[w] += n;
  return WAY_IDS.reduce((best, w) => (votes[w] > votes[best] ? w : best), "seat");
}

/* The buyer conversations a day brings, in the three parts the page explains:
     table    the buyers at the company's roundtable
     booked   the one-to-one meetings its people book in the event app
     reached  the other buyers its budget puts it in front of, of those who buy what it sells
   fit = the share of the room that buys what this company sells (0..1, prospects.js). Never more than the
   buyers the room holds. */
export function conversations(v, fit = 0.6) {
  const buyers = ROOM.delegates * ROOM.buyerShare;
  const table = (ROOM.tableSeats - 1) * ROOM.buyerShare;
  const share = Math.max(0, Math.min(1, fit));
  const booked = Math.min(buyers - table, Math.max(1, v.people) * v.booked);
  const reached = Math.min(buyers - table - booked, (buyers - table) * reachOf(v.budget) * share);
  return { table, booked, reached, total: table + booked + reached };
}

/* → { table, booked, reached, conversations, opportunities, customers, pipeline, revenue, budget, ratio } */
export function calcSeller(input, fit = 0.6) {
  const v = tidy(input);
  const c = conversations(v, fit);
  const opportunities = c.total * (v.toOpp / 100);
  const customers = opportunities * (v.toWin / 100);
  const revenue = customers * v.dealValue;
  return {
    table: c.table, booked: c.booked, reached: c.reached, conversations: c.total,
    opportunities, customers, pipeline: opportunities * v.dealValue, revenue,
    budget: v.budget, ratio: revenue / v.budget,
  };
}
