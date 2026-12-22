/* =========================================================
   "Work out your return" (Dec 22 2026, the owner, after the team meeting: an ROI calculator
   for attending, exhibiting or sponsoring).

   The visitor's own numbers in, an itemised cost and an estimate out. Nothing is sent
   anywhere: it is arithmetic in the browser.

   ROI_DEFAULTS are PLACEHOLDERS written by Claude, not the team's figures. Every one of them
   is shown on the page and can be changed there. The team's "perceived value" framework
   (revenue goal, pipeline goal) replaces them when it arrives: this is the one place to change.

   Pure: no React, no network. Tests: roi.test.mjs.
========================================================= */

export const KINDS = ["attend", "exhibit", "sponsor"];

export const ROI_DEFAULTS = {
  kind: "attend",
  people: 2,
  passPrice: 0,        // per person; filled from the event's real ticket types when they are on sale
  packagePrice: 0,     // the booth or the sponsorship package (exhibit / sponsor)
  flights: 450,        // per person, return
  hotelNight: 280,     // per person, per night
  nights: 1,
  mealsDay: 90,        // per person, per day: meals and getting around
  days: 1,
  meetings: 8,         // useful conversations per person
  dealValue: 50000,    // what one new customer is worth in its first year
  meetingToOpp: 20,    // % of conversations that become a real opportunity
  oppToWin: 20,        // % of opportunities that are won
};

/* The most a field accepts: a slip of the finger must not produce a page of nonsense. */
const LIMITS = {
  people: [1, 200], passPrice: [0, 100000], packagePrice: [0, 5000000], flights: [0, 20000], hotelNight: [0, 5000],
  nights: [0, 30], mealsDay: [0, 2000], days: [1, 30], meetings: [0, 200], dealValue: [0, 100000000],
  meetingToOpp: [0, 100], oppToWin: [0, 100],
};
const WHOLE = new Set(["people", "nights", "days", "meetings"]);

/** A typed value → a usable number: "1,200" and "$1 200" are 1200; nonsense is the default; out of range is clamped. */
export function toNumber(key, value) {
  const fallback = ROI_DEFAULTS[key];
  const [lo, hi] = LIMITS[key] || [0, Number.MAX_SAFE_INTEGER];
  if (value === "" || value === null || value === undefined) return Math.min(hi, Math.max(lo, 0));
  const n = typeof value === "number" ? value : Number(String(value).replace(/[\s,$%\u00a0\u202f]/g, ""));
  if (!Number.isFinite(n)) return fallback;
  const c = Math.min(hi, Math.max(lo, n));
  return WHOLE.has(key) ? Math.round(c) : c;
}

/** Any input → every field present and sane. */
export function tidyInput(input = {}) {
  const out = { kind: KINDS.includes(input.kind) ? input.kind : ROI_DEFAULTS.kind };
  Object.keys(LIMITS).forEach((k) => { out[k] = toNumber(k, input[k] === undefined ? ROI_DEFAULTS[k] : input[k]); });
  return out;
}

/* The cost lines' names. Fixed, so each has its French in src/i18n/fr.json. */
export const LINE = {
  passes: "Passes", package: "Booth or sponsorship package", flights: "Flights", hotel: "Hotel", meals: "Meals and local travel",
};

/** The whole sum.
    → { lines: [{ key, label, amount }], cost, conversations, opportunities, pipeline, wins, revenue,
        ratio (revenue ÷ cost, null when there is no cost), net, breakEvenDeals (null when a deal is worth nothing),
        costPerConversation (null when there are none) } */
export function calcRoi(input) {
  const i = tidyInput(input);
  const lines = [
    { key: "passes", label: LINE.passes, amount: i.people * i.passPrice },
    ...(i.kind === "attend" ? [] : [{ key: "package", label: LINE.package, amount: i.packagePrice }]),
    { key: "flights", label: LINE.flights, amount: i.people * i.flights },
    { key: "hotel", label: LINE.hotel, amount: i.people * i.hotelNight * i.nights },
    { key: "meals", label: LINE.meals, amount: i.people * i.mealsDay * i.days },
  ];
  const cost = lines.reduce((sum, l) => sum + l.amount, 0);
  const conversations = i.people * i.meetings;
  const opportunities = conversations * (i.meetingToOpp / 100);
  const pipeline = opportunities * i.dealValue;
  const wins = opportunities * (i.oppToWin / 100);
  const revenue = wins * i.dealValue;
  return {
    input: i, lines, cost, conversations, opportunities, pipeline, wins, revenue,
    ratio: cost > 0 ? revenue / cost : null,
    net: revenue - cost,
    breakEvenDeals: i.dealValue > 0 ? Math.ceil(cost / i.dealValue) : null,
    costPerConversation: conversations > 0 ? cost / conversations : null,
  };
}

/** "$12,500": whole dollars, the way the site writes prices (the French rules turn it into "12 500 $"). */
export const dollars = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-CA");
/** "3.2×"; one decimal under 10, none above. */
export const times = (n) => (n === null || !Number.isFinite(n) ? "" : `${n >= 10 ? Math.round(n) : Math.round(n * 10) / 10}×`);
/** A count that may be a fraction: "1.6", "12". */
export const count = (n) => String(n >= 10 || Number.isInteger(n) ? Math.round(n) : Math.round(n * 10) / 10);

/** The cheapest pass on sale for an event, in dollars (0 when none): the calculator's starting pass price.
    types = fetchTicketTypes()'s list ({ name, priceCents }). */
export function startingPass(types) {
  const prices = (types || []).map((t) => Number(t && t.priceCents)).filter((c) => Number.isFinite(c) && c > 0);
  return prices.length ? Math.min(...prices) / 100 : 0;
}
