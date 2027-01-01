/* =========================================================
   StartupStory: the value lists of the build contract
   (docs/CONTRACT.md §2–§4) with their labels, and small pure
   helpers the screens share. Unit-tested (ssFormat.test.mjs).
========================================================= */

export const SS_SITE = "https://startupstory.ca";

const list = (pairs) => pairs.map(([value, label]) => ({ value, label }));
export const labelIn = (items, value) => items.find((x) => x.value === value)?.label || value || "";

export const STARTUP_STAGES = list([["pre-seed", "Pre-seed"], ["seed", "Seed"], ["series-a", "Series A"], ["series-b", "Series B"], ["growth", "Growth"], ["public", "Public"], ["bootstrapped", "Bootstrapped"]]);
export const STARTUP_STATUSES = list([["draft", "Draft"], ["published", "Published"], ["hidden", "Hidden"]]);
export const STARTUP_SOURCES = list([["manual", "Added here"], ["submission", "Get featured form"], ["import", "CSV import"], ["claim", "Claimed"]]);
export const PROVINCES = list([["AB", "Alberta"], ["BC", "British Columbia"], ["MB", "Manitoba"], ["NB", "New Brunswick"], ["NL", "Newfoundland and Labrador"], ["NS", "Nova Scotia"], ["NT", "Northwest Territories"], ["NU", "Nunavut"], ["ON", "Ontario"], ["PE", "Prince Edward Island"], ["QC", "Quebec"], ["SK", "Saskatchewan"], ["YT", "Yukon"]]);
export const ROUND_STATUSES = list([["draft", "Draft"], ["published", "Published"]]);
export const CURRENCIES = list([["CAD", "CAD"], ["USD", "USD"]]);
export const INTERVIEW_STATUSES = list([["uploaded", "Audio uploaded"], ["transcribing", "Transcribing…"], ["transcribed", "Transcribed"], ["drafting", "Drafting…"], ["drafted", "Drafted"], ["failed", "Failed"]]);
export const SUBMISSION_STATUSES = list([["new", "New"], ["shortlisted", "Shortlisted"], ["declined", "Declined"], ["spam", "Spam"]]);
export const LEAD_STAGES = list([["new", "New"], ["contacted", "Contacted"], ["proposal", "Proposal"], ["won", "Won"], ["nurture", "Nurture"], ["lost", "Lost"]]);
export const PLACEMENT_STATUSES = list([["scheduled", "Scheduled"], ["awaiting-payment", "Awaiting payment"], ["live", "Live"], ["ended", "Ended"], ["cancelled", "Cancelled"]]);
export const APPLIES_TO = list([["story", "A story"], ["startup", "A startup profile"], ["hub", "A 5x5 hub"], ["homepage", "The home page"], ["newsletter", "The Daily Story newsletter"], ["city", "An ecosystem (city) page"]]);
export const PRICE_UNITS = list([["month", "per month"], ["year", "per year"], ["quarter", "per quarter"], ["send", "per send"], ["once", "once"]]);
export const HUB_MODULES = list([["stories", "Stories"], ["startups", "Startups"], ["cta", "Get featured call to action"], ["event", "TTFC event"], ["neighbours", "Neighbouring cells"]]);
export const FR_STATUSES = list([["none", "No French yet (English shown with a notice)"], ["auto", "Machine translation, not reviewed"], ["reviewed", "Reviewed French"]]);
/* The Stories list's tabs. The contract's GET /stories takes ?status=; these are the newsroom's stages. */
/* The stages GET /console/ss/stories?status= knows: draft (saved in the panel), staged (on the staging site), published. */
export const STORY_TABS = list([["draft", "Drafts"], ["staged", "On staging"], ["published", "Published"], ["all", "All"]]);

/* The 5x5 as seeded on the server (the same lists as TTFC's Catalyst Awards). Only used when the server's
   GET /public/taxonomy/5x5 can't be reached, so the pickers still work; the server's labels win. */
export const DEFAULT_TAXONOMY = Object.freeze({
  pillars: [
    { key: "ai", label: "Artificial Intelligence", labelFr: "Intelligence artificielle" },
    { key: "quantum", label: "Quantum Computing", labelFr: "Informatique quantique" },
    { key: "robotics", label: "Robotics", labelFr: "Robotique" },
    { key: "cleantech", label: "CleanTech & Sustainability", labelFr: "Technologies propres et durabilité" },
    { key: "cyber", label: "Cybersecurity", labelFr: "Cybersécurité" },
  ],
  sectors: [
    { key: "health", label: "Healthcare & Life Sciences", labelFr: "Santé et sciences de la vie" },
    { key: "manufacturing", label: "Manufacturing, Supply Chain & Infrastructure", labelFr: "Fabrication, chaîne d'approvisionnement et infrastructures" },
    { key: "defence", label: "Defence, National Security & Public Safety", labelFr: "Défense, sécurité nationale et sécurité publique" },
    { key: "energy", label: "Energy & Utilities", labelFr: "Énergie et services publics" },
    { key: "finance", label: "Banking, Financial Services & Insurance", labelFr: "Banques, services financiers et assurances" },
  ],
});

/** { pillars, sectors } from the server's answer, falling back to the seeded lists for a missing or empty half. */
export function taxonomyOf(data) {
  const ok = (a) => Array.isArray(a) && a.length && a.every((x) => x && x.key);
  return { pillars: ok(data?.pillars) ? data.pillars : DEFAULT_TAXONOMY.pillars, sectors: ok(data?.sectors) ? data.sectors : DEFAULT_TAXONOMY.sectors };
}

export const cellIdOf = (pillar, sector) => (pillar && sector ? `${pillar}-${sector}` : "");
/** "ai-health" → { pillar: "ai", sector: "health" } against the taxonomy (keys may contain dashes); null if unknown. */
export function parseCellId(cellId, tax = DEFAULT_TAXONOMY) {
  for (const p of tax.pillars) {
    if (!String(cellId || "").startsWith(`${p.key}-`)) continue;
    const s = tax.sectors.find((x) => `${p.key}-${x.key}` === cellId);
    if (s) return { pillar: p.key, sector: s.key };
  }
  return null;
}
export const keyLabel = (items, key) => items.find((x) => x.key === key)?.label || key || "";

/** "$1.2M", "$450K", "$900" in Canadian dollars (or the given currency). "" for nothing. */
export function money(n, currency = "CAD") {
  const v = Number(n);
  if (n === null || n === undefined || n === "" || !Number.isFinite(v)) return "";
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  const pre = currency === "USD" ? "US$" : "$";
  const short = a >= 1e9 ? `${+(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `${+(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `${+(a / 1e3).toFixed(0)}K` : a.toLocaleString("en-CA");
  return `${sign}${pre}${short}`;
}

export const shortDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : "";
};
export const shortDateTime = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
};

const pad = (n) => String(n).padStart(2, "0");
/** An ISO time → the value of an <input type="datetime-local"> in this browser's time zone. */
export function toLocalInput(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** The value of a datetime-local (or date) input → ISO, or "" when empty or not a time. */
export function fromLocalInput(v) {
  if (!v) return "";
  const d = new Date(/T/.test(v) ? v : `${v}T00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}
/** An ISO time → "YYYY-MM-DD" for a date input (local), or "". */
export const toDateInput = (iso) => toLocalInput(iso).slice(0, 10);

/** 75 → "1:15", 3725 → "1:02:05". */
export function clock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** A page address from a title: small letters, numbers and dashes; accents dropped. */
export function slugify(text, max = 96) {
  return String(text || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/g, "");
}

/** A placement type's label with the sponsor's name in it ("Presented by {sponsor}"). */
export const fillSponsor = (label, sponsor) => String(label || "").replace(/\{sponsor\}/g, sponsor || "the sponsor").trim();

/** A get-featured submission's answers as [{ key, label, value }], whether the server sends a list or an object. */
const SUBMISSION_LABELS = {
  company: "Company", website: "Website", founderName: "Founder", email: "Email", city: "City", province: "Province", stage: "Stage",
  pillar: "Pillar", sector: "Sector", prompt1: "Prompt 1", prompt2: "Prompt 2", prompt3: "Prompt 3", prompt4: "Prompt 4", prompt5: "Prompt 5",
  consent: "Consent to be contacted", locale: "Language",
};
/** The console's flat submission row (GET /console/ss/submissions: company, founderName, …, prompts: [5]) as answers. */
function flatAnswers(sub) {
  const out = {};
  for (const k of ["company", "website", "founderName", "email", "city", "province", "stage", "pillar", "sector", "locale"]) {
    if (sub?.[k] !== undefined && sub[k] !== null && sub[k] !== "") out[k] = sub[k];
  }
  (Array.isArray(sub?.prompts) ? sub.prompts : []).forEach((t, i) => { if (t) out[`prompt${i + 1}`] = t; });
  return out;
}
export function submissionFields(sub) {
  const raw = sub?.fields ?? sub?.data ?? flatAnswers(sub);
  const rows = Array.isArray(raw)
    ? raw.map((f) => ({ key: String(f?.key ?? f?.name ?? ""), label: f?.label || SUBMISSION_LABELS[f?.key] || f?.key || "", value: f?.value }))
    : Object.entries(raw || {}).map(([key, value]) => ({ key, label: SUBMISSION_LABELS[key] || key, value }));
  const order = Object.keys(SUBMISSION_LABELS);
  const at = (k) => (order.indexOf(k) < 0 ? order.length : order.indexOf(k));
  return rows.filter((r) => r.key).sort((a, b) => at(a.key) - at(b.key));
}
/** One answer of a submission by key ("" when missing). */
export const submissionValue = (sub, key) => {
  const r = submissionFields(sub).find((f) => f.key === key);
  return r ? r.value : "";
};
export const showValue = (v) => (v === true ? "Yes" : v === false ? "No" : Array.isArray(v) ? v.join(", ") : v === null || v === undefined ? "" : String(v));

/** Leads in kanban columns: { new: [...], contacted: [...], … }; a lead with no or an unknown stage goes in "new". */
export function leadsByStage(leads) {
  const cols = Object.fromEntries(LEAD_STAGES.map((s) => [s.value, []]));
  for (const l of leads || []) (cols[l?.ssStage] || cols.new).push(l);
  return cols;
}

/**
 * Split a text into pieces for highlighting the quotes a quote check found (or didn't):
 * [{ text, quote: null | { found, start } }]. The text's own quotes are matched in order, by their words
 * (curly or straight quotation marks, any spacing). Pure; the check itself is the server's.
 */
export function quotePieces(text, quotes = []) {
  const src = String(text || "");
  const norm = (s) => String(s || "").replace(/[“”«»"]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  const pieces = [];
  const re = /[“"«]([^”"»]{3,}?)[”"»]/g;
  let last = 0;
  let m;
  while ((m = re.exec(src))) {
    const q = (quotes || []).find((x) => norm(x?.quote) === norm(m[1]));
    if (!q) continue;
    if (m.index > last) pieces.push({ text: src.slice(last, m.index), quote: null });
    pieces.push({ text: m[0], quote: { found: !!q.found, start: q.start ?? null } });
    last = m.index + m[0].length;
  }
  if (last < src.length) pieces.push({ text: src.slice(last), quote: null });
  return pieces;
}

/** Lines "Label | https://…" ⇄ [{ label, href }]. */
/* Menu and footer links as text, one per line: "Words | /href" or, with the French label, "Words | /href | Mots".
   → [{ label, href, labelFr? }] (the site's navLink: label, labelFr, href). */
export const linesToLinks = (text) => String(text || "").split("\n").map((l) => l.trim()).filter(Boolean)
  .map((l) => {
    const [label = "", href = "", labelFr = ""] = l.split("|").map((x) => x.trim());
    return { label, href, ...(labelFr ? { labelFr } : {}) };
  }).filter((x) => x.label || x.href);
export const linksToLines = (links) => (Array.isArray(links) ? links : [])
  .map((x) => [x?.label || "", x?.href || x?.url || "", ...(x?.labelFr ? [x.labelFr] : [])].join(" | ")).join("\n");
