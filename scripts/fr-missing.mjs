#!/usr/bin/env node
/* Which website text from the CMS has no French yet (Dec 6 2026, the owner: "My staff doesn't speak French").
   The website shows French from src/i18n/fr.json (English → French, exact text). Text staff add or edit in the
   admin (agenda sessions, event pages, FAQs, each event's tickets) isn't in it until it's translated; this lists
   what's missing.

   node scripts/fr-missing.mjs                 the published content (Sanity's public API)
   node scripts/fr-missing.mjs docs.json       documents saved from Sanity yourself (e.g. with drafts: a JSON array
                                               of session / event / faq documents, raw)
   → prints a JSON object { "English text": "" } of what's missing, ready to be filled in and merged into fr.json
     with: node scripts/fr-merge.mjs filled.json */
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { frRules } from "../src/i18n/lang.js";

const PROJECT = "021qtoci", DATASET = "production";
const QUERY = `*[_type in ["session", "event", "faq"]]`;
const squash = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

const API = "https://techfest-canada-backend.onrender.com/api";

async function load(file) {
  if (file) return JSON.parse(fs.readFileSync(file, "utf8"));
  const url = `https://${PROJECT}.apicdn.sanity.io/v2024-01-01/data/query/${DATASET}?query=${encodeURIComponent(QUERY)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Sanity answered ${r.status}`);
  const docs = (await r.json()).result || [];
  return [...docs, ...(await ticketDocs(docs))];
}

/* Each event's tickets on sale (Admin › Tickets, the public list the ticket panel reads), as "ticket" documents
   (Dec 6 2026: their names, descriptions and included / not included lines are shown to French visitors too). */
async function ticketDocs(docs) {
  const keys = [...new Set(docs.filter((d) => d._type === "event" && d.eventKey && d.eventKey.current).map((d) => d.eventKey.current))];
  const out = [];
  for (const k of keys) {
    try {
      const r = await fetch(`${API}/tickets/types?eventKey=${encodeURIComponent(k)}`);
      if (!r.ok) continue;
      for (const t of (await r.json()).types || []) out.push({ _type: "ticket", ...t });
    } catch { /* that event's tickets are checked next time */ }
  }
  return out;
}

/** Every piece of text a document shows on the website. Long text also by paragraph, as some pages split it. */
export function textsOf(doc) {
  const out = [];
  const add = (v) => {
    if (typeof v !== "string") return;
    const whole = squash(v);
    if (whole) out.push(whole);
    const parts = String(v).split(/\n\s*\n/).map(squash).filter(Boolean);
    if (parts.length > 1) out.push(...parts);
  };
  if (doc._type === "session") ["title", "description", "type"].forEach((k) => add(doc[k]));
  if (doc._type === "faq") ["question", "answer"].forEach((k) => add(doc[k]));
  if (doc._type === "ticket") { add(doc.name); add(doc.description); (doc.inclusions || []).forEach(add); (doc.exclusions || []).forEach(add); }
  // Events without a name, city or year are empty Studio shells the website never shows (src/lib/events.js).
  if (doc._type === "event" && doc.name && doc.city && doc.year) {
    ["tagline", "theme", "formatLine", "audience", "description", "whyEyebrow", "whyHeading", "whyBody", "statusNote",
      "notifyHeading", "invitedNote", "standInSpeakersHeading", "standInSpeakersText", "standInPartnersHeading", "standInPartnersText",
      "exhibitHeading", "exhibitText", "exhibitLink1Label", "exhibitLink2Label", "exhibitFloorNote", "exhibitFloorLinkLabel"].forEach((k) => add(doc[k]));
    (doc.knownSoFar || []).forEach((f) => { add(f?.label); add(f?.value); });
    (doc.comingNext || []).forEach((f) => { add(f?.label); add(f?.when); });
    (doc.invited || []).forEach((g) => { add(g?.title); (g?.cats || []).forEach((c) => add(c?.title)); });
  }
  return out;
}

/** Worth translating: words, not a name-like single token, a link or a number; and the rules don't already. */
const worth = (s) => /[A-Za-z]{2}/.test(s) && !/^(https?:\/\/|www\.)/i.test(s) && !/^\S+@\S+$/.test(s) && frRules(s) === s;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dict = JSON.parse(fs.readFileSync(new URL("../src/i18n/fr.json", import.meta.url), "utf8"));
  const docs = await load(process.argv[2]);
  const missing = {};
  for (const d of docs) for (const t of textsOf(d)) if (!(t in dict) && worth(t)) missing[t] = "";
  process.stdout.write(JSON.stringify(missing, null, 1) + "\n");
  process.stderr.write(`${Object.keys(missing).length} texts without French (from ${docs.length} documents)\n`);
}
