/* =========================================================
   What a technology company could take home from a City Briefing (Dec 22 2026, the owner: "primarily
   targeted towards seller to buy roundtable seat or sponsorship. Use the sponsorship/roundtable data to
   build a framework. But don't show these numbers to the visitor").

   The framework: a way of taking part (prospects.js WAYS) puts a company in front of a number of buyers; the
   visitor's own numbers (what a customer is worth, how often a conversation becomes one) turn that into
   pipeline and revenue. ROOM and REACH are the framework's inside: they are read from the brochures (size of
   the room, roundtables under the Chatham House Rule, the share of buyers at a table) and from what each
   package puts in front of the room. They are STARTER figures by Claude for the sales team to correct, and
   the page never prints them, only what they lead to.

   No package price is in this file or anywhere in the site's code. A visitor who wants a return multiple
   types their own budget. Pure; tests: sellerRoi.test.mjs.
========================================================= */

/* Inside the framework, never printed. */
const ROOM = { delegates: 110, buyerShare: 0.55, tableSeats: 15 };
/* Beyond the roundtable seat every way includes: the share of the room's other buyers a package brings to you. */
const REACH = { seat: 0, pillar: 0.1, reception: 0.22, host: 0.38 };

export const WAY_IDS = ["seat", "pillar", "reception", "host"];
export const GOALS = [
  { id: "customers", label: "Win new customers", ways: { seat: 2, pillar: 1 } },
  { id: "lead", label: "Be the name the room hears in our field", ways: { pillar: 3 } },
  { id: "relationships", label: "Build relationships with senior people", ways: { reception: 2, seat: 1 } },
  { id: "room", label: "Be in front of the whole room", ways: { host: 3, reception: 1 } },
];

export const SELLER_DEFAULTS = { people: 2, booked: 4, dealValue: 50000, toOpp: 20, toWin: 20, budget: "" };
const LIMIT = { people: 20, booked: 15, dealValue: 100000000, toOpp: 100, toWin: 100, budget: 100000000 };

export function tidy(input = {}) {
  const out = {};
  for (const k of Object.keys(SELLER_DEFAULTS)) {
    const raw = input[k];
    const n = Number(String(raw === undefined || raw === null ? "" : raw).replace(/[^0-9.]/g, ""));
    out[k] = Number.isFinite(n) && n > 0 ? Math.min(n, LIMIT[k]) : 0;
  }
  out.people = Math.round(out.people); out.booked = Math.round(out.booked);
  return out;
}

/* The way that best serves the goals ticked: the most votes, the lighter one on a tie; a seat when none is ticked. */
export function recommend(goalIds) {
  const votes = { seat: 0, pillar: 0, reception: 0, host: 0 };
  for (const g of GOALS) if ((goalIds || []).includes(g.id)) for (const [w, n] of Object.entries(g.ways)) votes[w] += n;
  return WAY_IDS.reduce((best, w) => (votes[w] > votes[best] ? w : best), "seat");
}

/* Buyer conversations one way brings. fit = the share of the room that buys what this company sells (0..1,
   prospects.js); booked = one-to-one meetings each person books in the app. */
export function conversations(way, v, fit = 0.6) {
  const buyers = ROOM.delegates * ROOM.buyerShare;
  const table = (ROOM.tableSeats - 1) * ROOM.buyerShare;
  const share = Math.max(0, Math.min(1, fit));
  const inbound = (buyers - table) * (REACH[way] || 0) * share;
  const booked = Math.max(1, v.people) * v.booked;
  return Math.min(buyers, table + inbound + booked);
}

/* → { way, conversations, opportunities, pipeline, customers, revenue, ratio, breakEven, ways: [{ id, pipeline, share }] } */
export function calcSeller(input, way = "seat", fit = 0.6) {
  const v = tidy(input);
  const one = (w) => {
    const c = conversations(w, v, fit);
    const opportunities = c * (v.toOpp / 100);
    const customers = opportunities * (v.toWin / 100);
    return { conversations: c, opportunities, customers, pipeline: opportunities * v.dealValue, revenue: customers * v.dealValue };
  };
  const all = WAY_IDS.map((id) => ({ id, ...one(id) }));
  const top = Math.max(...all.map((x) => x.pipeline), 1);
  const mine = all.find((x) => x.id === way) || all[0];
  return {
    way: mine.id, conversations: mine.conversations, opportunities: mine.opportunities, customers: mine.customers,
    pipeline: mine.pipeline, revenue: mine.revenue,
    // Only with the visitor's own budget: no package price is known here.
    ratio: v.budget > 0 ? mine.revenue / v.budget : null,
    breakEven: v.budget > 0 && v.dealValue > 0 ? v.budget / v.dealValue : null,
    ways: all.map((x) => ({ id: x.id, pipeline: x.pipeline, conversations: x.conversations, share: x.pipeline / top })),
  };
}
