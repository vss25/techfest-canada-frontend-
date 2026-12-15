import { API, SANITY_QUERY_URL, TOPIC_COMPANIES } from "./config";
import { clock12 } from "./time";
import { createStore, local } from "./store";
import { isSponsor, bySponsorOrder } from "../../data/sponsors";
import { sanitySized, TILE } from "./imageCdn";
import { bearerToken, isDemoApi } from "./api";
import {
  FALLBACK_DAYS, FALLBACK_EVENT, FALLBACK_EVENT_KEY, FALLBACK_QUERIES, cleanFeedDetail, cleanFeedList, eventDayAt, eventWindow,
  fallbackSessionRows, feedPartnerRows, feedSessionRows, feedSpeakerRows, pickEventKey, sessionDayLabel,
} from "./eventFeed.js";

/* =========================================================
   Agenda, speakers and partners of ONE event, from the server's
   event feed (Dec 10 2026, lib/eventFeed.js: GET /api/app/events
   and /api/app/events/:eventKey, the website's own sources). The
   app opens on the feed's defaultEventKey and the person can
   switch event (setEvent, components/EventSwitcher.jsx). The last
   good copy of the event list and of each event opened is kept in
   localStorage, so the Schedule works offline.

   Until Dec 10 2026 this file asked Sanity for every session,
   speaker and partner with no event filter, which mixed Toronto
   2026, Vancouver and Montreal in one schedule. If the feed can't
   be read and no copy is saved, it still reads Sanity directly,
   but only the 2026 Toronto event (FALLBACK_QUERIES).
========================================================= */

const KEYS = {
  chosen: "ttfc.event.chosen",           // the event the person picked (unset = follow the server's default)
  list: "ttfc.feed.events",              // { events, defaultEventKey }
  detail: (k) => `ttfc.feed.event.${k}`, // one event's feed
  fallback: { sessions: "ttfc.cms2026.sessions", speakers: "ttfc.cms2026.speakers", partners: "ttfc.cms2026.partners" },
};
// The copies saved before Dec 10 2026 hold every event's sessions together: never read again.
for (const k of ["ttfc.cms.sessions", "ttfc.cms.speakers", "ttfc.cms.partners"]) local.set(k, null);

// ---------- Session types ----------

export const SESSION_TYPES = {
  keynote: { label: "Keynote", icon: "mic" },
  panel: { label: "Panel", icon: "users" },
  fireside: { label: "Fireside", icon: "flame" },
  briefing: { label: "Boardroom Briefing", icon: "briefcase" },
  provocation: { label: "Provocation", icon: "zap" },
  dialogue: { label: "Leadership Dialogue", icon: "messages" },
  workshop: { label: "Workshop", icon: "hammer" },
  ceremony: { label: "Ceremony", icon: "trophy" },
  break: { label: "Networking Break", icon: "coffee" },
};

function typeFor(c) {
  if (c.isBreak) return "break";
  const f = String(c.format || "").toLowerCase();
  if (f === "keynote") return "keynote";
  if (f === "fireside") return "fireside";
  if (f === "panel") return "panel";
  if (f === "briefing") return "briefing";
  if (f === "provocation") return "provocation";
  if (f === "dialogue") return "dialogue";
  if (f === "break" || f === "networking") return "break";
  return "ceremony";
}

const PILLAR_LABEL = { ai: "Artificial Intelligence", quantum: "Quantum", cybersecurity: "Cybersecurity & Digital Trust", robotics: "Robotics", climate: "Clean Tech" };
const SECTOR_LABEL = { fintech: "Financial Services", healthcare: "Healthcare", energy: "Energy", manufacturing: "Manufacturing", public: "Public Sector", startups: "Startups" };
const PILLAR_TOPIC = { ai: "Artificial Intelligence", quantum: "Quantum Computing", cybersecurity: "Cybersecurity", robotics: "Robotics & Automation", climate: "Sustainability & CleanTech" };
const SECTOR_TOPIC = {
  fintech: "Banking, Financial Services & Insurance", healthcare: "Healthcare & Lifesciences", energy: "Energy & Utilities",
  manufacturing: "Supply Chain, Manufacturing & Infrastructure", public: "Defence & Public Safety", startups: "Startups & Capital",
};

function trackLabel(c) {
  const p = [PILLAR_LABEL[c.pillar], SECTOR_LABEL[c.sector]].filter(Boolean);
  if (p.length) return p.join(" · ");
  return typeFor(c) === "break" ? "Networking" : "Plenary";
}

// ---------- Names (iOS SpeakerMatching, website src/data/agenda.js) ----------

const ALIASES = {
  "vic fedelli": "vic fedeli", "geneievve decambra": "genevieve decambra", "dave hochhalte": "dave hochhalter",
  "aspuru guzik": "alan aspuru guzik", "prof aspuru guzik": "alan aspuru guzik", "mathew growdy growden": "mathew growden",
  "daniel wigdor": "daniel vigdor",
};
const TITLES = ["the honourable", "brigadier general", "brig gen", "major general", "professor", "prof", "doctor", "dr", "hon", "mr", "mrs", "ms", "miss", "sir", "general"];

export function normalizeName(raw) {
  let n = String(raw || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/\(.*?\)/g, " ").replace(/[’‘']/g, "").replace(/[^a-z\s-]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim();
  let changed = true;
  while (changed) {
    changed = false;
    for (const t of TITLES) {
      if (n === t) return "";
      if (n.startsWith(t + " ")) { n = n.slice(t.length + 1); changed = true; }
    }
  }
  return n.trim();
}

export function nameKeys(raw) {
  let n = normalizeName(raw);
  if (ALIASES[n]) n = normalizeName(ALIASES[n]);
  if (!n) return [];
  const parts = n.split(" ");
  const out = [n];
  if (parts.length >= 2) {
    const first = parts[0], last = parts[parts.length - 1];
    for (const k of [`${first} ${last}`, `${parts[0]} ${parts[1]}`, `${last} ${first[0]}`]) if (!out.includes(k)) out.push(k);
  }
  return out;
}

export const nameKey = (name) => normalizeName(name).replace(/[^a-z]/g, "");

// ---------- Speakers ----------

function photoURL(c) {
  if (!c.imageUrl) return "";
  let params = "w=400&h=400&fit=crop&auto=format";
  const crop = c.crop, d = c.dims;
  if (crop && d?.width && d?.height) {
    const W = d.width, H = d.height;
    const l = (crop.left || 0) * W, t = (crop.top || 0) * H;
    const w = W * (1 - (crop.left || 0) - (crop.right || 0)), h = H * (1 - (crop.top || 0) - (crop.bottom || 0));
    if (w > 1 && h > 1) params = `rect=${Math.round(l)},${Math.round(t)},${Math.round(w)},${Math.round(h)}&` + params;
  }
  if (c.hotspot?.x != null && c.hotspot?.y != null) params += `&crop=focalpoint&fp-x=${c.hotspot.x}&fp-y=${c.hotspot.y}`;
  else params += "&crop=entropy";
  return `${c.imageUrl}?${params}`;
}

const SPEAKER_PILLAR = { ai: "Artificial Intelligence", cybersecurity: "Cybersecurity", "cloud-data": "Artificial Intelligence", "emerging-tech": "Quantum Computing" };
const SPEAKER_SECTOR = {
  "healthcare-life-sci": "Healthcare & Lifesciences", "manufacturing-supply": "Supply Chain, Manufacturing & Infrastructure",
  government: "Defence & Public Safety", "financial-services": "Banking, Financial Services & Insurance", energy: "Energy & Utilities",
};

function mapSpeakers(raw, eventName = FALLBACK_EVENT.name) {
  const seen = new Set();
  return (raw || []).map((c) => {
    const name = String(c.name || "").trim();
    if (!name || seen.has(c._id)) return null;
    seen.add(c._id);
    const title = String(c.title || "").trim(), company = String(c.company || "").trim();
    const topics = [SPEAKER_PILLAR[c.techPillar], SPEAKER_SECTOR[c.sector]].filter(Boolean);
    return {
      id: c._id, name, title, company,
      bio: c.bio || [title, company].filter(Boolean).join(" at ") + `. Speaking at ${eventName}.`,
      // The feed sends the face crop ready-made (photoUrl); the fallback works it out here as before.
      linkedin: c.linkedin || "", photo: c.photoUrl || photoURL(c), topics,
      isKeynote: c.speakerType === "keynote" || c.featured === true,
    };
  }).filter(Boolean);
}

// ---------- Sessions ----------

/** `ctx`: { eventName, eventKey, days } of the event the rows belong to. Each row carries its own date and
    instants (startMs / endMs, lib/eventFeed.js): 0 while the event has no date yet. */
function mapSessions(raw, speakers, ctx = {}) {
  const eventName = ctx.eventName || FALLBACK_EVENT.name;
  // The 2026 agenda left the main stage's name off its sessions; other events show only what staff typed.
  const defaultStage = (ctx.eventKey || FALLBACK_EVENT_KEY) === FALLBACK_EVENT_KEY ? "Centre Stage · Harbour Ballroom" : "";
  const index = new Map();
  for (const s of speakers) for (const k of nameKeys(s.name)) if (!index.has(k)) index.set(k, s.id);
  const extras = new Map();
  const idFor = (p) => {
    const name = String(p?.name || "").trim();
    if (!name) return null;
    for (const k of nameKeys(name)) if (index.has(k)) return index.get(k);
    const id = "agenda-" + nameKey(name);
    if (!extras.has(id)) extras.set(id, { id, name, title: "", company: p.org || "", bio: `Speaking at ${eventName}.`, photo: "", topics: [], isKeynote: false, agendaOnly: true });
    return id;
  };
  const sessions = (raw || []).map((c) => {
    if (!c.day || !c.time || !c.endTime || !c.title) return null;
    const ids = (c.speakers || []).map(idFor).filter(Boolean);
    let desc = String(c.description || "").trim();
    const modName = String(c.moderator?.name || "").trim();
    if (modName) {
      const mid = idFor(c.moderator);
      if (mid && !ids.includes(mid)) ids.push(mid);
      if (!desc.includes(modName)) desc += (desc ? "\n\n" : "") + `Moderated by ${modName}.`;
    }
    const type = typeFor(c);
    if (!desc) desc = [c.type, trackLabel(c)].filter(Boolean).join(" · ");
    const startTime = clock12(c.time), endTime = clock12(c.endTime);
    return {
      id: c.sessionId || c._id, cmsId: c._id, title: c.title, description: desc, day: c.day,
      startTime, endTime, stage: c.stage || defaultStage, track: trackLabel(c),
      speakerIds: [...new Set(ids)], type, topics: [PILLAR_TOPIC[c.pillar], SECTOR_TOPIC[c.sector]].filter(Boolean),
      pollsMode: c.polls || "auto", qaMode: c.qa || "auto", hasModerator: !!modName,
      date: c.date || null, dayLabel: sessionDayLabel(c, ctx.days),
      start: Number(c.startMs) || 0, end: Number(c.endMs) || 0,
    };
  }).filter(Boolean);
  return { sessions, extras: [...extras.values()] };
}

// ---------- Partners ----------

const PARTNER_NAMES = {
  hackensack: "Hackensack Meridian Health", nejm: "NEJM Group", nyu: "NYU", dell: "Dell Technologies", amazon: "Amazon", broadcom: "Broadcom",
  cbc: "CBC/Radio-Canada", dhl: "DHL", helaba: "Helaba", hexaware: "Hexaware Technologies", ibm: "IBM", "intl seaways inc.": "International Seaways",
  christy: "The Christy Clark Show", jpmorgan: "JPMorgan Chase & Co.", kpmg: "KPMG", "lawrence harvey": "Lawrence Harvey", "mc'd": "McDonald's",
  pint: "Pinterest", tmobile: "T-Mobile", vm: "VMware", "wells fargo": "Wells Fargo", adp: "ADP", osif: "Office of the Superintendent of Financial Institutions",
  "public health agency of canada": "Public Health Agency of Canada", bdc: "BDC", "global affairs canada": "Global Affairs Canada",
  "canadian cybersecurity network": "Canadian Cybersecurity Network", "national association of corporate directors": "National Association of Corporate Directors",
  "ai collective": "The AI Collective", iris: "Iris Software", "rtm nexus": "RTM Nexus", "doc without border": "Doctors Without Borders",
  wef: "World Economic Forum", iapp: "IAPP", oqd: "Open Quantum Design", nvidia: "NVIDIA", "rockwell automation": "Rockwell Automation",
  xanadu: "Xanadu", kraken: "Kraken", "magna international": "Magna International", marsh: "Marsh", "1000 days out": "1000 Days Out",
  "fusion collective": "Fusion Collective", "worktango inc.": "WorkTango", branksome: "Branksome Hall", csa: "Canada Startup Association",
  foresight: "Foresight Canada", metafundwe: "MetaFundWe", schneider: "Schneider Electric", sparrow: "Sparrow BioAcoustics", terranova: "Terranova Aerospace & Defense",
};
const CATEGORY_LABEL = {
  corporateEnterprisePartners: "Corporate", startupEcosystemPartners: "Startups", governmentPartners: "Government",
  industryAssociates: "Associations", academicResearchInstitutions: "Academia & research", internationalTradeBodies: "International",
  partnersAndSupporters: "Partners",
};
export const partnerKey = (s) => (String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)[0] || "");
/** A partner category (GET /api/app/organisations `kind`: "governmentPartners") as the kind filters say it
    ("Government"); "other" is a supporter; "" (not a website partner) has no label. */
export const categoryLabelOf = (kind) => (!kind ? "" : CATEGORY_LABEL[kind] || (Object.values(CATEGORY_LABEL).includes(kind) ? kind : "Supporters"));

function mapPartners(raw) {
  return (raw || []).map((p) => {
    const name = p.name || "";
    const display = p.displayName || PARTNER_NAMES[name.toLowerCase()] || name.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    const topics = Object.entries(TOPIC_COMPANIES).filter(([, cs]) => cs.some((c) => c === display || partnerKey(c) === partnerKey(display))).map(([t]) => t);
    return {
      id: name + (p.category || ""), cmsId: p._id || "", name, displayName: display, category: p.category || "other",
      categoryLabel: CATEGORY_LABEL[p.category] || "Supporters", website: p.website || "",
      logo: p.logo ? sanitySized(p.logo, TILE.w, TILE.h) : "", scale: Math.min(2.5, Math.max(0.3, (Number(p.logoScale) || 100) / 100)), topics,
      order: typeof p.order === "number" ? p.order : null,
      description: typeof p.description === "string" ? p.description.trim() : "",
      isSponsor: !!p._id && isSponsor({ _id: p._id, matrixGroup: p.matrixGroup }),
    };
  });
}

// ---------- Sponsors ----------

/** The sponsors (Featured Partners row), in the admin panel's display order. */
export function sponsorsOf(state = cms.get()) {
  return state.partners.filter((p) => p.isSponsor).sort(bySponsorOrder);
}

/* Demo (/app?demo=1): fictional sample sponsors when the CMS has none yet, so the
   Sponsors section can be seen and reviewed. `?demo=1&sponsors=sample` shows them
   instead of the real ones (QA screenshots); `?sponsors=live` goes back. */
const SAMPLE_KEY = "ttfc.demo.sampleSponsors";
try {
  const q = new URLSearchParams(window.location.search).get("sponsors");
  if (q === "sample") local.set(SAMPLE_KEY, "1");
  if (q === "live") local.set(SAMPLE_KEY, null);
} catch { /* ignore */ }

export const SAMPLE_SPONSORS = [
  { id: "sample-northbridge", cmsId: "", name: "Northbridge Robotics", displayName: "Northbridge Robotics", category: "corporateEnterprisePartners",
    categoryLabel: "Corporate", website: "", logo: "", scale: 1, topics: [], order: 1, isSponsor: true, sample: true,
    description: "Sample featured partner (demo). Builds warehouse robots that work alongside people, from picking to palletising." },
  { id: "sample-lakeview", cmsId: "", name: "Lakeview Quantum", displayName: "Lakeview Quantum", category: "startupEcosystemPartners",
    categoryLabel: "Startups", website: "", logo: "", scale: 1, topics: [], order: 2, isSponsor: true, sample: true,
    description: "Sample featured partner (demo). Quantum-safe encryption for banks and hospitals, tested with Canadian partners." },
  { id: "sample-voltgrid", cmsId: "", name: "VoltGrid Energy", displayName: "VoltGrid Energy", category: "corporateEnterprisePartners",
    categoryLabel: "Corporate", website: "", logo: "", scale: 1, topics: [], order: 3, isSponsor: true, sample: true,
    description: "Sample featured partner (demo). Software that balances solar, storage and the grid for cities across Ontario." },
];

/** What the Sponsors section shows: the CMS sponsors; in demo mode the samples when there are none (or when asked). */
export function sponsorsShown(state = cms.get(), { demo = false } = {}) {
  const live = sponsorsOf(state);
  if (demo && (local.get(SAMPLE_KEY) === "1" || !live.length)) return SAMPLE_SPONSORS;
  return live;
}

// ---------- Store ----------

/** One event's state from its rows (the feed's, a saved copy's, or the fallback's). */
function stateFrom({ event, days, sessionRows, speakerRows, partnerRows, source }) {
  const speakers = mapSpeakers(speakerRows, event.name);
  const { sessions, extras } = mapSessions(sessionRows, speakers, { eventName: event.name, eventKey: event.eventKey, days });
  return { eventKey: event.eventKey, event, days, sessions, speakers, extras, partners: mapPartners(partnerRows), source };
}
const fromDetail = (d) => stateFrom({
  event: d.event, days: d.days, source: "feed",
  sessionRows: feedSessionRows(d.sessions), speakerRows: feedSpeakerRows(d.speakers), partnerRows: feedPartnerRows(d.partners),
});
const fromFallback = (rs, rk, rp) => stateFrom({
  event: FALLBACK_EVENT, days: FALLBACK_DAYS, source: "fallback",
  sessionRows: fallbackSessionRows(rs), speakerRows: rk, partnerRows: rp,
});
const savedList = () => cleanFeedList(local.json(KEYS.list, null));
const savedDetail = (key) => cleanFeedDetail(local.json(KEYS.detail(key), null));
const chosenKey = () => local.get(KEYS.chosen, "") || "";
/** An event with nothing loaded yet (just switched to, no saved copy). */
const emptyEvent = (event) => ({ eventKey: event.eventKey, event, days: [], sessions: [], speakers: [], extras: [], partners: [], source: "feed" });

function initial() {
  const list = savedList();
  const key = list ? pickEventKey({ ...list, chosen: chosenKey() }) : "";
  const detail = key ? savedDetail(key) : null;
  const base = detail ? fromDetail(detail)
    : list ? emptyEvent(list.events.find((e) => e.eventKey === key))
    : fromFallback(local.json(KEYS.fallback.sessions, []), local.json(KEYS.fallback.speakers, []), local.json(KEYS.fallback.partners, []));
  const movedAt = local.json("ttfc.agenda.movedAt", {});
  // QA: ?ttfc-moved=<session id,…> shows the "New time" badge on those sessions (like ?ttfc-now).
  try {
    const q = new URLSearchParams(window.location.search).get("ttfc-moved");
    if (q) for (const id of q.split(",")) movedAt[id.trim()] = Date.now();
  } catch { /* no window */ }
  return {
    ...base, events: list?.events || [], defaultEventKey: list?.defaultEventKey || "",
    loaded: base.sessions.length > 0 || !!detail, live: false, error: false, at: 0, movedAt, lastMoved: [], timesVersion: 0,
  };
}

export const cms = createStore(initial());

const MOVED_KEY = "ttfc.agenda.movedAt";
const slotKey = (x) => `${x.day} ${x.startTime}–${x.endTime}`;
const movedMap = () => cms.get().movedAt || local.json(MOVED_KEY, {});

/** Staff moved this session's time in the last 3 hours (the "New time" badge). */
export function recentlyMoved(id, at = Date.now(), state = cms.get()) {
  const t = (state.movedAt || {})[id];
  return !!t && at - t < 3 * 3600 * 1000;
}

/** Which sessions staff re-timed since the last copy we had of the SAME event (iOS SessionService.movedAt). */
function movedPatch(next) {
  const prev = cms.get();
  if (prev.eventKey !== next.eventKey) return {};
  const before = new Map(prev.sessions.map((x) => [x.id, slotKey(x)]));
  const moved = next.sessions.filter((x) => before.has(x.id) && before.get(x.id) !== slotKey(x)).map((x) => x.id);
  if (!moved.length) return {};
  const t = Date.now();
  const all = Object.fromEntries(Object.entries({ ...movedMap(), ...Object.fromEntries(moved.map((id) => [id, t])) }).filter(([, at]) => t - at < 24 * 3600 * 1000));
  local.setJSON(MOVED_KEY, all);
  return { movedAt: all, lastMoved: moved, timesVersion: (prev.timesVersion || 0) + 1 };
}

async function feedGet(path, { personal = false } = {}) {
  // The token only says whose default event to open on; demo mode never sends one.
  const token = personal && !isDemoApi() ? bearerToken() : "";
  const res = await fetch(`${API}/${path}`, { headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (!res.ok) throw new Error(`Feed ${res.status}`);
  return res.json();
}

async function query(q) {
  const res = await fetch(`${SANITY_QUERY_URL}?query=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`CMS ${res.status}`);
  const data = await res.json();
  return data.result || [];
}

/** The server's feed: the events, then the chosen (or default) event. Throws when either can't be read. */
async function loadFeed() {
  const list = cleanFeedList(await feedGet("app/events", { personal: true }));
  if (!list) throw new Error("Feed: no events");
  local.setJSON(KEYS.list, list);
  const key = pickEventKey({ ...list, chosen: chosenKey() });
  const detail = cleanFeedDetail(await feedGet(`app/events/${encodeURIComponent(key)}`));
  if (!detail) throw new Error("Feed: no event");
  local.setJSON(KEYS.detail(key), detail);
  return { list, key, detail };
}

/** Before the feed (and while it isn't deployed): Sanity directly, the 2026 Toronto event only. */
async function loadFallback() {
  const [rs, rk, rp] = await Promise.all([query(FALLBACK_QUERIES.sessions), query(FALLBACK_QUERIES.speakers), query(FALLBACK_QUERIES.partners).catch(() => null)]);
  const prev = cms.get().source === "fallback";
  const sessions = rs.length ? rs : prev ? local.json(KEYS.fallback.sessions, []) : [];
  const speakers = rk.length ? rk : prev ? local.json(KEYS.fallback.speakers, []) : [];
  const partners = rp && rp.length ? rp : local.json(KEYS.fallback.partners, []);
  if (rs.length) local.setJSON(KEYS.fallback.sessions, rs);
  if (rk.length) local.setJSON(KEYS.fallback.speakers, rk);
  if (rp && rp.length) local.setJSON(KEYS.fallback.partners, rp);
  return fromFallback(sessions, speakers, partners);
}

let inflight = null;
let generation = 0;   // goes up when the person switches event: an answer for the old event is dropped
/** Re-reads the feed. Keeps the saved copy if the network fails. */
export function refreshCMS({ force = false } = {}) {
  const s = cms.get();
  if (!force && s.live && Date.now() - s.at < 120000) return Promise.resolve();
  if (inflight) return inflight;
  const mine = generation;
  const run = (async () => {
    try {
      let next;
      try {
        const { list, detail } = await loadFeed();
        next = { ...fromDetail(detail), events: list.events, defaultEventKey: list.defaultEventKey };
      } catch {
        // A saved copy of the feed is on screen: keep it (offline, or a server hiccup). Never mix in the fallback.
        if (savedList()) throw new Error("feed unavailable");
        next = { ...(await loadFallback()), events: [], defaultEventKey: "" };
      }
      if (mine !== generation) return;
      cms.set({ ...next, ...movedPatch(next), live: true, error: false, at: Date.now(), loaded: true });
    } catch {
      if (mine === generation) cms.set({ error: true, loaded: true });
    } finally {
      if (inflight === run) inflight = null;
    }
  })();
  inflight = run;
  return inflight;
}

/** Switch the app to another event (one of state.events). Shows its saved copy at once, then re-reads it. */
export function setEvent(eventKey) {
  const s = cms.get();
  const event = (s.events || []).find((e) => e.eventKey === eventKey);
  if (!event || eventKey === s.eventKey) return Promise.resolve();
  // Choosing the server's default again = follow the default from now on (it moves on after each event).
  local.set(KEYS.chosen, eventKey === s.defaultEventKey ? null : eventKey);
  generation += 1;
  inflight = null;
  const saved = savedDetail(eventKey);
  cms.set({ ...(saved ? fromDetail(saved) : emptyEvent(event)), loaded: !!saved, live: false, error: false, at: 0, lastMoved: [] });
  return refreshCMS({ force: true });
}

/** The event's countdown target, end and "session on now" window (lib/eventFeed.js eventWindow), in ms or null. */
let timesFor = null, timesOf = null;
export function eventTimes(state = cms.get()) {
  if (timesFor !== state.sessions || timesOf?.event !== state.event) { timesFor = state.sessions; timesOf = { event: state.event, win: eventWindow(state.event, state.sessions) }; }
  return timesOf.win;
}

// ---------- Lookups ----------

export function speakerById(id, state = cms.get()) {
  if (!id) return null;
  const clean = String(id).replace(/^cms-/, "");
  return state.speakers.find((s) => s.id === clean) || state.extras.find((s) => s.id === clean) || null;
}

export function speakerByName(name, state = cms.get()) {
  const keys = nameKeys(name);
  if (!keys.length) return null;
  return state.speakers.find((s) => nameKeys(s.name).some((k) => keys.includes(k))) || null;
}

export const sessionById = (id, state = cms.get()) => state.sessions.find((s) => s.id === id || s.cmsId === id) || null;
export const sessionsForDay = (day, state = cms.get()) => state.sessions.filter((s) => s.day === day);
export const sessionsForSpeaker = (id, state = cms.get()) => state.sessions.filter((s) => s.speakerIds.includes(id));
export const isProgramme = (s) => s.type !== "break";
export const typeLabel = (s) => SESSION_TYPES[s.type]?.label || "Session";
/** "Mon, Oct 26": the session's own date at its event ("Day 2" while the event has no date). */
export const dayLabel = (s) => s.dayLabel || (s.day ? `Day ${s.day}` : "");
export const timeRange = (s) => `${s.startTime} – ${s.endTime}`;

/** The room, only when it isn't the main stage. */
export function roomOf(stage) {
  const s = String(stage || "").trim(), l = s.toLowerCase();
  if (!s || l.includes("centre stage") || l.includes("center stage") || l.includes("main stage") || l === "harbour ballroom") return null;
  return s;
}

// ---------- Live polls / Q&A ----------

const LIVE_PAD = 10 * 60 * 1000;
export const liveWindow = (s) => [s.start - LIVE_PAD, s.end + LIVE_PAD];
export const isLiveWindow = (s, at) => at >= s.start - LIVE_PAD && at <= s.end + LIVE_PAD;
export const minutesUntilLive = (s, at) => Math.ceil((s.start - LIVE_PAD - at) / 60000);

/** "auto" = on when the session has a moderator and isn't a keynote or a break. */
export function liveFeature(s, mode) {
  const m = String(mode || "auto").toLowerCase();
  if (m === "on") return true;
  if (m === "off") return false;
  return s.hasModerator && s.type !== "keynote" && s.type !== "break";
}
export const pollsOn = (s, flags) => flags.polls && liveFeature(s, s.pollsMode);
export const qaOn = (s, flags) => flags.qa && liveFeature(s, s.qaMode);
export const liveOn = (s, flags) => pollsOn(s, flags) || qaOn(s, flags);

/** Spot polls (bundled, like the apps: the server stores only the votes). */
export function pollsFor(s, state = cms.get()) {
  if (s.id === "d1-5") return [{ id: "d1-5-p1", question: "Where is your organisation on the AI journey?", options: ["Exploring", "Piloting", "In production", "Scaled across the business"] }];
  if (s.id === "d1-7") return [{ id: "d1-7-p1", question: "Biggest cyber risk to your sector in 2027?", options: ["State actors", "Ransomware", "Supply chain", "Insider / AI-enabled fraud"] }];
  switch (s.type) {
    case "keynote": case "fireside": case "dialogue":
      return [{ id: `${s.id}-p1`, question: "What's your #1 takeaway from this session?", options: ["New partner to talk to", "A pilot to start", "A risk to manage", "Still thinking"] }];
    case "panel": case "provocation": {
      const names = s.speakerIds.map((id) => speakerById(id, state)?.name.split(" ")[0]).filter(Boolean);
      return [{ id: `${s.id}-p1`, question: s.type === "provocation" ? "Do you agree with the provocation?" : "Which panelist's view do you most agree with?", options: [...names, "Undecided"] }];
    }
    case "workshop": case "briefing":
      return [{ id: `${s.id}-p1`, question: "How ready is your organisation to act on this?", options: ["This quarter", "This year", "Need budget first", "Just learning"] }];
    default:
      return [];
  }
}

// ---------- What's on ----------

const mainStageRank = (s) => (/centre|main/i.test(s.stage) ? 0 : 1);

/** Home hero (Oct 25–27): the one on now (main stage first), else the next to start. */
export function heroSession(at, state = cms.get()) {
  const programme = state.sessions.filter(isProgramme);
  const upcoming = programme.filter((s) => s.start > at).sort((a, b) => a.start - b.start || mainStageRank(a) - mainStageRank(b));
  const next = upcoming[0] || null;
  const on = programme.filter((s) => s.start <= at && s.end > at).sort((a, b) => mainStageRank(a) - mainStageRank(b) || a.start - b.start)[0];
  if (on) return { session: on, isOn: true, next };
  return next ? { session: next, isOn: false, next: null } : null;
}

/** Schedule highlight for a day: the live one, else (within an hour of doors) the next, else the day's first. */
export function highlightedSession(day, at, state = cms.get()) {
  const todays = state.sessions.filter((s) => s.day === day && isProgramme(s)).sort((a, b) => a.start - b.start);
  const live = todays.find((s) => s.start <= at && s.end > at);
  if (live) return live;
  const next = todays.find((s) => s.start > at);
  const doors = eventTimes(state).doors;
  if (next && doors != null && at >= doors - 3600000) return next;
  return todays[0] || null;
}

/** Home's Speakers tile: faces from the next sessions, topped up with keynotes. */
export function featuredSpeakers(at, limit = 3, state = cms.get()) {
  const seen = new Set(), picked = [];
  const upcoming = state.sessions.filter((s) => isProgramme(s) && s.start > at).sort((a, b) => a.start - b.start);
  for (const s of upcoming) {
    for (const id of s.speakerIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const sp = speakerById(id, state);
      if (sp?.photo) picked.push(sp);
      if (picked.length === limit) return picked;
    }
  }
  const fill = state.speakers.filter((s) => s.isKeynote && s.photo && !seen.has(s.id));
  const more = state.speakers.filter((s) => s.photo && !seen.has(s.id) && !s.isKeynote);
  return [...picked, ...fill, ...more].slice(0, limit);
}

/** The event's day number today (in the event's own city), else null. */
export function eventDay(at, state = cms.get()) {
  return eventDayAt(at, state.event, state.days);
}

/** "Vic Fedeli, Christy Clark +2" */
export function speakerLine(speakers) {
  const names = speakers.slice(0, 2).map((s) => s.name).join(", ");
  return speakers.length > 2 ? `${names} +${speakers.length - 2}` : names;
}
