/* =========================================================
   "I work at … as a …, plan my day" (Dec 22 2026, the owner, after the team meeting: a
   generalised itinerary, no meetups or meetings yet).

   No AI model (the owner, Dec 22 2026: "Build both, no AI"): a rules-based matcher that runs
   in the visitor's browser and costs nothing. A job title and a company name are read for
   plain words, each word points at one or more of the five tech pillars and at kinds of
   session, and an event's published sessions are scored against that. What they typed never
   leaves the page.

   ROLE_FAMILIES and COMPANY_HINTS are a STARTER mapping written by Claude. The team's key
   audience list (designations and organisations, Baldeep) replaces them when it arrives:
   this is the one place to change.

   Pure: no React, no network. Tests: itinerary.test.mjs.
========================================================= */

export const PILLARS = ["ai", "climate", "cybersecurity", "quantum", "robotics"];

/* The pillars as the site names them (src/data/approvedAgendas.js PILLAR_WORDS). */
export const PILLAR_LABEL = {
  ai: "Artificial Intelligence", quantum: "Quantum Computing", cybersecurity: "Cybersecurity & Digital Trust",
  robotics: "Robotics & Automation", climate: "Sustainability & CleanTech",
};

/* Job-title words → what that kind of role usually comes for. pillars and formats are weights; words is a
   pattern looked for in a session's title. Order matters only for which family is named first. */
export const ROLE_FAMILIES = [
  { key: "security", test: /\b(ciso|cso|security|cyber\w*|risk|privacy|compliance|fraud|audit\w*|trust)\b/i,
    pillars: { cybersecurity: 3, ai: 1, quantum: 1 } },
  { key: "technology", test: /\b(cio|cto|cdo|it|ict|technolog\w*|engineer\w*|architect\w*|developer|software|data|digital|cloud|infrastructure|product|machine learning|ai)\b/i,
    pillars: { ai: 3, cybersecurity: 2, quantum: 1, robotics: 1 } },
  { key: "operations", test: /\b(coo|operations?|supply|logistics|manufactur\w*|plant|procurement|purchas\w*|facilit\w*|production|fleet|construction|projects?|automation)\b/i,
    pillars: { robotics: 3, climate: 2, ai: 1 }, words: /labour|projects?|build|running|broke/i },
  { key: "energy", test: /\b(energy|sustainab\w*|climate|esg|environment\w*|utilit\w*|cleantech|carbon|net[\s-]?zero|hydrogen|power|grid|resources?)\b/i,
    pillars: { climate: 3, ai: 1, robotics: 1 }, words: /power|megawatt|corridor|tidewater|subsid/i },
  { key: "finance", test: /\b(cfo|financ\w*|invest\w*|venture|vc|capital|bank\w*|treasur\w*|funds?|economist|analyst|portfolio|lending|credit)\b/i,
    pillars: { climate: 2, ai: 1 }, words: /money|deal|cost|subsid|pays|sells|mandate/i },
  { key: "policy", test: /\b(policy|government|minist\w*|public|regulat\w*|municipal|mayor|councill?or|deput\w*|commissioner|trade|economic development|diplomat\w*|consul\w*)\b/i,
    pillars: { climate: 2, cybersecurity: 1, quantum: 1 }, words: /mandate|subsid|certif\w*|decade/i },
  { key: "research", test: /\b(research\w*|scientist|professor|phd|r&d|innovation|quantum|lab|laboratory|academic|student|faculty)\b/i,
    pillars: { quantum: 3, ai: 2 } },
  { key: "growth", test: /\b(sales|business development|bd|marketing|partnerships?|account|growth|commercial|revenue|customer|alliances?)\b/i,
    pillars: {}, formats: { networking: 2, dialogue: 2 }, words: /deal|sells|buying/i },
  { key: "leadership", test: /\b(ceo|founder|co-?founder|president|owner|managing director|chief|chair\w*|board|principal|general manager|executive|partner)\b/i,
    pillars: {}, formats: { keynote: 2, opening: 1, closing: 2, panel: 1, fireside: 1 } },
];

/* Company-name words → the same families, at half weight (a name says less than a title). */
export const COMPANY_HINTS = [
  { key: "finance", test: /\b(bank|banque|credit union|caisse|capital|financial|ventures?|invest\w*|insurance|assurance|fund)\b/i },
  { key: "energy", test: /\b(hydro|energy|énergie|power|utilit\w*|solar|wind|oil|gas|pipeline|nuclear|hydrogen|cleantech|carbon|mining)\b/i },
  { key: "research", test: /\b(universit\w*|college|institute|institut|polytechni\w*|lab|laboratory|research)\b/i },
  { key: "policy", test: /\b(city of|ville de|government|gouvernement|ministry|ministère|province|agency|agence|municipal\w*|council|canada)\b/i },
  { key: "security", test: /\b(security|sécurité|cyber\w*|defen[cs]e)\b/i },
  { key: "operations", test: /\b(robot\w*|automation|manufactur\w*|logistics|freight|rail|port|aerospace|aviation|construction|industrial)\b/i },
  { key: "technology", test: /\b(ai|data|software|cloud|tech\w*|digital|systems|labs|telecom\w*|semiconductor\w*)\b/i },
];

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 120);

/** What a role and a company point at. focus = pillar keys the visitor ticked themselves (they count most).
    → { role, company, families, pillars: { key: weight }, formats: { format: weight }, words: [RegExp], matched } */
export function profileOf(company, role, focus = []) {
  const out = { role: clean(role), company: clean(company), families: [], pillars: {}, formats: {}, words: [], matched: false };
  const add = (fam, scale) => {
    if (!out.families.includes(fam.key)) out.families.push(fam.key);
    Object.entries(fam.pillars || {}).forEach(([k, w]) => { out.pillars[k] = (out.pillars[k] || 0) + w * scale; });
    Object.entries(fam.formats || {}).forEach(([k, w]) => { out.formats[k] = (out.formats[k] || 0) + w * scale; });
    if (fam.words && scale === 1) out.words.push(fam.words);
  };
  ROLE_FAMILIES.forEach((fam) => { if (fam.test.test(out.role)) add(fam, 1); });
  COMPANY_HINTS.forEach((hint) => {
    if (!hint.test.test(out.company)) return;
    const fam = ROLE_FAMILIES.find((f) => f.key === hint.key);
    if (fam) add(fam, 0.5);
  });
  (focus || []).filter((k) => PILLARS.includes(k)).forEach((k) => { out.pillars[k] = (out.pillars[k] || 0) + 6; });
  out.focus = (focus || []).filter((k) => PILLARS.includes(k));
  out.matched = out.families.length > 0 || out.focus.length > 0;
  return out;
}

/* Why a session was picked. Fixed sentences, so each has its French in src/i18n/fr.json. */
export const REASON = {
  focus: "You chose this topic.",
  ai: "Close to your role: artificial intelligence.",
  climate: "Close to your role: sustainability and clean technology.",
  cybersecurity: "Close to your role: cybersecurity and digital trust.",
  quantum: "Close to your role: quantum computing.",
  robotics: "Close to your role: robotics and automation.",
  words: "The subject matches what your role works on.",
  networking: "Time to meet the people you came for.",
  dialogue: "A small table where you can speak, not just listen.",
  format: "A session people in your role usually come for.",
};

/** One session's score for a profile, and the reason that carried it. */
export function scoreSession(s, profile) {
  if (!s || s.isBreak) return { score: 0, reason: "" };
  const p = profile || {};
  const pillar = (p.pillars || {})[s.pillar] || 0;
  const format = (p.formats || {})[s.format] || 0;
  const words = (p.words || []).some((re) => re.test(String(s.title || ""))) ? 2 : 0;
  const score = pillar * 2 + format + words;
  if (!score) return { score: 0, reason: "" };
  const reason = pillar && (p.focus || []).includes(s.pillar) ? REASON.focus
    : pillar * 2 > format && pillar * 2 >= words ? REASON[s.pillar] || REASON.format
    : words >= format ? REASON.words
    : REASON[s.format] || REASON.format;
  return { score, reason };
}

const slotOf = (s) => `${Number(s.day) || 1}|${s.time || ""}`;
const byTime = (a, b) => (Number(a.day) || 1) - (Number(b.day) || 1) || String(a.time || "").localeCompare(String(b.time || ""));

export const MAX_PICKS = 5;

/** An event's sessions → one person's day.
    Where several sessions run at the same time and one fits the profile better, only that one is kept;
    when none stands out, all of them stay (the visitor chooses). The best few are marked as picks.
    → { sessions: [session + { pick, reason, fit (0..1 against the best session) }], picks, dropped, matched } */
export function buildItinerary(sessions, profile) {
  const list = (sessions || []).filter((s) => s && s.title && s.time).slice().sort(byTime);
  const scored = list.map((s) => ({ s, ...scoreSession(s, profile) }));
  const slots = new Map();
  scored.forEach((x) => { if (!x.s.isBreak) { const k = slotOf(x.s); slots.set(k, [...(slots.get(k) || []), x]); } });
  const drop = new Set();
  const chosen = new Set();   // the one kept out of several at the same time: always a pick (we chose it for them)
  slots.forEach((group) => {
    if (group.length < 2) return;
    const best = group.reduce((a, b) => (b.score > a.score ? b : a));
    if (best.score <= 0) return;
    chosen.add(best);
    group.forEach((x) => { if (x !== best) drop.add(x); });
  });
  const kept = scored.filter((x) => !drop.has(x));
  // A pick must be a real fit: at least 60% as strong as the best one (a bank's security lead is not sent to
  // every clean-technology panel because banks finance them).
  const best = kept.reduce((m, x) => Math.max(m, x.score), 0);
  const top = new Set(kept.filter((x) => x.score > 0 && (chosen.has(x) || x.score >= best * 0.6))
    .sort((a, b) => (chosen.has(b) ? 1 : 0) - (chosen.has(a) ? 1 : 0) || b.score - a.score).slice(0, MAX_PICKS));
  return {
    sessions: kept.map((x) => ({ ...x.s, pick: top.has(x), reason: top.has(x) ? x.reason : "", fit: best > 0 ? x.score / best : 0 })),
    picks: top.size,
    dropped: drop.size,
    matched: !!(profile && profile.matched) && top.size > 0,
  };
}

/* What the bar hands to the page: kept for this browser tab only (sessionStorage), never in the address. */
export const ITINERARY_KEY = "ttfc.itinerary.v1";
export function saveAsk(store, ask) {
  try { store.setItem(ITINERARY_KEY, JSON.stringify({ company: clean(ask.company), role: clean(ask.role), city: String(ask.city || "") })); } catch { /* storage off */ }
}
export function loadAsk(store) {
  try {
    const v = JSON.parse(store.getItem(ITINERARY_KEY) || "null");
    return v && typeof v === "object" ? { company: clean(v.company), role: clean(v.role), city: String(v.city || "") } : null;
  } catch { return null; }
}
