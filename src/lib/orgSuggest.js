/* Company suggestions for "I work at …" (Dec 22 2026, owner: "Add suggestions").
   The names are the site's own published "Who's invited" lists (src/data/invited*.js, from the prospectuses), so
   nothing new is made public. They are only suggestions: any other company can still be typed.
   To be replaced by the team's consolidated audience list when it arrives. Pure functions; tested in orgSuggest.test.mjs. */
import { VANCOUVER_2027_INVITED } from "../data/invitedVancouver2027.js";
import { MONTREAL_2027_INVITED } from "../data/invitedMontreal2027.js";

export const MAX_SUGGESTIONS = 8;

/* Every organisation name in an invited list, once each, A to Z. */
export function orgNames(groups) {
  const seen = new Map();
  for (const g of groups || []) for (const c of g.cats || []) for (const o of c.orgs || []) {
    const name = String((o && o.name) || "").trim();
    if (name && !seen.has(fold(name))) seen.set(fold(name), name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}

/* Lower case, accents off: "aeroports" finds "Aéroports de Montréal". */
export function fold(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

const BY_CITY = { van: orgNames(VANCOUVER_2027_INVITED), mtl: orgNames(MONTREAL_2027_INVITED) };
const EVERY = orgNames([...VANCOUVER_2027_INVITED, ...MONTREAL_2027_INVITED]);

/* The names offered for an event: its own list; with no event (the home page), every list.
   An event with no published list (Calgary today) offers none. */
export function namesFor(city) {
  if (!city) return EVERY;
  return BY_CITY[city] || [];
}

/* Up to MAX_SUGGESTIONS names for what has been typed: names that start with it first, then names where a
   later word starts with it, then names that contain it. Nothing typed, nothing offered; an exact match offers
   nothing more (the box is already filled in). */
export function suggest(names, typed, max = MAX_SUGGESTIONS) {
  const q = fold(typed);
  if (!q) return [];
  const starts = [], word = [], inside = [];
  for (const n of names || []) {
    const f = fold(n);
    if (f === q) return [];
    if (f.startsWith(q)) starts.push(n);
    else if (f.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) word.push(n);
    else if (q.length > 1 && f.includes(q)) inside.push(n);
  }
  return [...starts, ...word, ...inside].slice(0, max);
}
