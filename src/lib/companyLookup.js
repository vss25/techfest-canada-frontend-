/* =========================================================
   A company that is not in an event's "Who's invited" list (Dec 22 2026, the owner: "Ensure that a new
   company that isn't in the list is pulled through an API along with the sectors that they may be
   operating in").

   The lookup is Wikidata's public API: free, no key, no account, answers a browser directly. It gives the
   company's name, a one-line description and its industries; pillarsOf() turns those words into the
   site's five technology pillars with plain keyword rules (no AI model). Only the company name leaves the
   browser, and only to Wikidata; the job title never does.

   Wikidata does not know every company (small private firms are often missing): a miss returns [] and the
   page carries on as before. Pure helpers are tested in companyLookup.test.mjs.
========================================================= */
import { fold } from "./orgSuggest.js";

const API = "https://www.wikidata.org/w/api.php";
/* Items with an industry (P452), or that are a business, enterprise, public company, company or
   multinational (P31). Keeps people, places and golf tournaments of the same name out. */
const KINDS = "haswbstatement:P452|P31=Q4830453|P31=Q6881511|P31=Q891723|P31=Q783794|P31=Q161726";
export const MAX_FOUND = 4;

const url = (p) => `${API}?${new URLSearchParams({ ...p, format: "json", origin: "*" }).toString()}`;
/* Search operators a visitor could type by accident are taken out: the search is for a name only. */
export const cleanName = (name) => String(name || "").replace(/["\\|:*~]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
export const searchUrl = (name, limit = MAX_FOUND) => url({ action: "query", list: "search", srsearch: `${cleanName(name)} ${KINDS}`, srlimit: String(limit), srprop: "" });
export const entitiesUrl = (ids, props) => url({ action: "wbgetentities", ids: ids.join("|"), props, languages: "en|fr" });

/* Words in a company's description and industries → pillar. English and French. A STARTER set of rules by
   Claude: the sales team can correct them here. */
const RULES = [
  ["cybersecurity", /\b(cyber\w*|security|firewall|antivirus|encryption|identity management|s[ée]curit[ée])\b/i],
  ["quantum", /\b(quantum|quantique)\b/i],
  ["robotics", /\b(robot\w*|automation|automati\w+|drones?|machinery|machine tools?|industrial control|3d printing|additive manufacturing|avionics?|aerospace|a[ée]rospatial\w*|a[ée]ronauti\w+)\b/i],
  ["climate", /\b(energy|[ée]nergie|electric\w*|[ée]lectri\w+|renewable\w*|solar|wind power|hydrogen\w*|batter(y|ies)|clean ?tech\w*|carbon|environment\w*|water|waste|recycling|sustainab\w+|nuclear|power|utilit(y|ies))\b/i],
  ["ai", /\b(artificial intelligence|intelligence artificielle|machine learning|software|logiciels?|data|analytics|cloud|information technology|computing|computer (industry|hardware|software)|informatique|semiconductors?|internet|saas)\b/i],
];
export function pillarsOf(texts) {
  const all = (texts || []).filter(Boolean).join(" · ");
  return RULES.filter(([, re]) => re.test(all)).map(([p]) => p);
}

const ids = (entity, prop) => ((entity && entity.claims && entity.claims[prop]) || [])
  .map((s) => s && s.mainsnak && s.mainsnak.datavalue && s.mainsnak.datavalue.value && s.mainsnak.datavalue.value.id).filter(Boolean);
const text = (bag, lang) => (bag && ((bag[lang] && bag[lang].value) || (bag.en && bag.en.value))) || "";

/* The industries named by a set of entities, to ask their labels for. */
export function industryIds(entities) {
  const out = [];
  Object.values(entities || {}).forEach((e) => ids(e, "P452").forEach((i) => { if (!out.includes(i)) out.push(i); }));
  return out.slice(0, 40);
}

/* API answers → [{ id, name, about, sectors: [label], pillars: [pillar] }], in the search's order.
   The pillars are always read from the English words; name, about and sectors are shown in `lang`. */
export function readCompanies(order, entities, labels, lang = "en") {
  return (order || []).map((id) => {
    const e = (entities || {})[id];
    if (!e || e.missing !== undefined) return null;
    const name = text(e.labels, lang);
    if (!name) return null;
    const ind = ids(e, "P452").map((i) => (labels || {})[i]).filter(Boolean);
    const en = [text(e.descriptions, "en"), ...ind.map((l) => text(l.labels, "en"))];
    return {
      id, name, about: text(e.descriptions, lang),
      sectors: ind.map((l) => text(l.labels, lang)).filter(Boolean).slice(0, 4),
      pillars: pillarsOf(en),
    };
  }).filter(Boolean);
}

const seen = new Map();
async function ask(fetcher, link, signal) {
  const r = await fetcher(link, { signal });
  if (!r.ok) throw new Error(`lookup ${r.status}`);
  return r.json();
}

/* Look a company up. → [{ id, name, about, sectors, pillars }] (best match first), or [] when it is not
   found, the name is too short, or the service does not answer. Never throws. */
export async function lookupCompany(name, { fetcher = globalThis.fetch, lang = "en", signal } = {}) {
  const q = cleanName(name);
  if (q.length < 2 || !fetcher) return [];
  const key = `${lang}:${fold(q)}`;
  if (seen.has(key)) return seen.get(key);
  try {
    const found = await ask(fetcher, searchUrl(q), signal);
    const order = (((found || {}).query || {}).search || []).map((x) => x.title).filter((t) => /^Q\d+$/.test(t));
    if (!order.length) { seen.set(key, []); return []; }
    const { entities } = await ask(fetcher, entitiesUrl(order, "labels|descriptions|claims"), signal);
    const ind = industryIds(entities);
    const labels = ind.length ? (await ask(fetcher, entitiesUrl(ind, "labels"), signal)).entities : {};
    const out = readCompanies(order, entities, labels, lang);
    seen.set(key, out);
    return out;
  } catch {
    return [];   // offline, blocked or rate-limited: the page works without it
  }
}
