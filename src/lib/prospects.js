/* =========================================================
   Who a technology company would meet at a City Briefing (Dec 22 2026, the owner: "Use the relevant
   audiences/prospects based on the brochure. This feature is primarily targeted towards seller to buy
   roundtable seat or sponsorship.").

   Everything here comes from the two brochures (The City Briefing - Vancouver, - Montréal): the audience
   groups and organisations ("Who's invited", already on the site: src/data/invited*.js), the job functions
   ("Who's in attendance, by job function") and what each tech pillar is for. FITS (which audience group buys
   which pillar) is a STARTER reading of those pages by Claude: the sales team should correct it here.

   No package price lives in this file or anywhere in the site's code: the ways to take part are named,
   never priced (the owner: "don't show these numbers to the visitor"). Pure; tests: prospects.test.mjs.
========================================================= */
import { VANCOUVER_2027_INVITED, INVITED_NOTE } from "../data/invitedVancouver2027.js";
import { MONTREAL_2027_INVITED, MONTREAL_INVITED_NOTE } from "../data/invitedMontreal2027.js";
import { fold } from "./orgSuggest.js";

const A = "ai", Q = "quantum", R = "robotics", C = "cybersecurity", K = "climate";

/* Audience group (the brochure's own title) → the pillars it is in the room to hear about. */
export const FITS = {
  van: {
    "Data Centres": [A, C, K, Q], "Utilities": [A, C, K, Q], "LNG, Gas & Midstream": [C, K, R, A],
    "Mining & Critical Minerals": [R, A, K], "Pulp, Paper & Forestry": [K, R, A], "Cement, Lime & Smelting": [K, R],
    "Logistics": [A, R, C, Q], "Public & Institutional": [C, K, A], "Real Estate": [K, A],
  },
  mtl: {
    "Primes & OEMs": [A, R, C, Q, K], "Systems & Avionics": [C, A, Q], "Airports & Operators": [A, C, K, R],
    "Structures & Precision Machining": [R, A], "Composites, Coatings & Treatment": [R, K, A],
    "MRO & Aftermarket": [R, A, C], "Industrial & Metals Base": [R, K, A],
  },
};

/* The brochure's "by job function" lists, sorted by the pillar that most often brings that person to a table. */
export const FUNCTIONS = {
  van: {
    [A]: ["Director, Asset Management", "GM / VP Operations, Site", "Energy Manager", "Director / VP Engineering"],
    [Q]: ["Director / VP Engineering", "CISO and OT Security Lead", "VP Corporate Development"],
    [R]: ["Plant / Mill / Smelter Manager", "Director, Major Projects", "Chief Engineer, Marine", "GM / VP Operations, Site"],
    [C]: ["CISO and OT Security Lead", "Manager, Electrical Systems", "Director, Asset Management"],
    [K]: ["Chief Sustainability Officer", "VP Energy Transition", "Manager, Carbon Management", "Energy Manager"],
  },
  mtl: {
    [A]: ["Chief Transformation Officer", "Director, Continuous Improvement", "VP Engineering", "Chief Quality Officer"],
    [Q]: ["VP Engineering", "CISO and OT Security Lead", "Chief Transformation Officer"],
    [R]: ["Manager, Automation and Industry 4.0", "Director, Manufacturing Engineering", "Plant Manager", "Director, NDT and Metrology"],
    [C]: ["CISO and OT Security Lead", "Chief Procurement Officer", "Director, Certification and Airworthiness"],
    [K]: ["VP Industrialisation", "Plant Manager", "Director, Strategic Sourcing"],
  },
};

/* The technology group's category titles → pillar. */
const TECH_PILLAR = { "Artificial Intelligence": A, "Quantum Computing": Q, "Robotics": R, "Cybersecurity": C, "CleanTech": K };

const LISTS = {
  van: { groups: VANCOUVER_2027_INVITED, note: INVITED_NOTE },
  mtl: { groups: MONTREAL_2027_INVITED, note: MONTREAL_INVITED_NOTE },
};

export const hasAudience = (city) => !!LISTS[city];
export const audienceNote = (city) => (LISTS[city] ? LISTS[city].note : "");

/* Where a typed company sits in an event's list: { side: "buyer" | "seller" | "other", group, pillar } or null. */
export function placeOf(company, city) {
  const q = fold(company);
  const list = LISTS[city];
  if (!q || !list) return null;
  for (const g of list.groups) for (const c of g.cats) for (const o of c.orgs) {
    if (fold(o.name) !== q) continue;
    if (FITS[city][c.title] && g === list.groups[0]) return { side: "buyer", group: c.title, pillar: "" };
    if (TECH_PILLAR[c.title]) return { side: "seller", group: c.title, pillar: TECH_PILLAR[c.title] };
    return { side: "other", group: c.title, pillar: "" };
  }
  return null;
}

/* Job titles that sell: they come to meet buyers whatever their company is. */
const SELLS = /\b(sales|account|business development|bd|partnerships?|alliances?|growth|revenue|commercial|marketing|go[- ]to[- ]market|gtm|solutions?|pre[- ]?sales|customer success|founder|co[- ]?founder)\b/i;
export const sellingRole = (role) => SELLS.test(String(role || ""));

/* The audience groups a seller of these pillars would want at their table, best fit first.
   → { groups: [{ title, orgs, fit (pillars shared), share (0..1) }], total (groups in the room), people } */
export function prospectsFor(city, pillars) {
  const list = LISTS[city];
  const want = (pillars || []).filter((p) => [A, Q, R, C, K].includes(p));
  if (!list) return { groups: [], total: 0, people: [] };
  const buyers = list.groups[0].cats;
  const groups = buyers.map((c, i) => {
    const fits = FITS[city][c.title] || [];
    const fit = want.length ? want.filter((p) => fits.includes(p)) : fits.slice(0, 1);
    // An earlier place in a group's list is a stronger reason to be at the table.
    const rank = want.length ? want.reduce((n, p) => n + (fits.includes(p) ? fits.length - fits.indexOf(p) : 0), 0) : 1;
    return { title: c.title, orgs: c.orgs.map((o) => o.name), fit, rank, at: i };
  }).filter((g) => g.fit.length).sort((x, y) => y.rank - x.rank || x.at - y.at);
  const top = groups[0] ? groups[0].rank : 1;
  const people = [];
  for (const p of want.length ? want : [A, Q, R, C, K]) for (const f of (FUNCTIONS[city][p] || [])) if (!people.includes(f)) people.push(f);
  return { groups: groups.map(({ title, orgs, fit, rank }) => ({ title, orgs, fit, share: rank / top })), total: buyers.length, people: people.slice(0, 8) };
}

/* Potential meetings (Dec 22 2026, the owner: "show potential meeting prospects"): up to `n` organisations
   from the audience groups that fit, best group first, one from each in turn so the list is not all one
   sector. From the event's published list only; [] for an event without one. */
export function meetingProspects(city, pillars, n = 6) {
  const { groups } = prospectsFor(city, pillars);
  const out = [];
  for (let i = 0; out.length < n && groups.some((g) => g.orgs.length > i); i += 1) {
    for (const g of groups) {
      if (out.length >= n) break;
      if (g.orgs[i]) out.push({ name: g.orgs[i], group: g.title });
    }
  }
  return out;
}

/* The technology companies a buyer would want to meet for these pillars (all five when none is chosen). */
export function suppliersFor(city, pillars) {
  const list = LISTS[city];
  if (!list) return [];
  const want = (pillars || []).length ? pillars : [A, Q, R, C, K];
  const tech = list.groups.find((g) => g.cats.some((c) => TECH_PILLAR[c.title]));
  return (tech ? tech.cats : []).filter((c) => want.includes(TECH_PILLAR[c.title]))
    .map((c) => ({ title: c.title, pillar: TECH_PILLAR[c.title], orgs: c.orgs.map((o) => o.name) }));
}

/* The four ways a company can be in the room (both brochures, "Sponsorship" and "Ticket" pages). Named only. */
export const WAYS = [
  { id: "seat", name: "Roundtable seat", line: "A seat at the closed-door roundtable in your field, the private reception and one-to-one meetings booked in the event app." },
  { id: "pillar", name: "Pillar Partner", line: "Your name on one of the five technology pillars for the day: the room hears your field through you." },
  { id: "reception", name: "Reception Partner", line: "You host the private cocktail reception, where the day's conversations carry on." },
  { id: "host", name: "Host", line: "The lead partner of the whole briefing, in front of everyone in the room from the first session to the last." },
];

/* How well the room suits a seller, 0-100: the share of audience groups that buy what they sell, weighted by
   how central it is to each. A plain index, not a promise; the page labels it "match". */
export function matchScore(found) {
  if (!found || !found.total || !found.groups.length) return 0;
  const reach = found.groups.length / found.total;
  const depth = found.groups.reduce((n, g) => n + g.share, 0) / found.groups.length;
  return Math.round(62 + 36 * (0.6 * reach + 0.4 * depth));
}
