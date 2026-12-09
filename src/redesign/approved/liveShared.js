import { PUBLIC_API } from "../../hooks/useSiteSettings";
import { NATIONAL_SEGMENT, parseEventPath } from "../../lib/events";

/* Shared by the live desktop (LiveSite.jsx) and phone (LivePhone.jsx) versions of the
   approved design: addresses for each screen, reading a form's fields, backend calls. */

export const API = String(PUBLIC_API).replace(/\/+$/, "");

export const CITY_EVENT = {
  van: { city: "vancouver", year: 2027, type: "briefing" },
  mtl: { city: "montreal", year: 2027, type: "briefing" },
  cgy: { city: "calgary", year: 2027, type: "briefing" },
  tob: { city: "toronto", year: 2027, type: "briefing" },
  ott: { city: "ottawa", year: 2027, type: "briefing" },
  tor: { city: "toronto", year: 2027, type: "main-event" },
};
// The record's type is "main-event"; its address is /flagship-event (src/lib/events.js).
export const cityPath = (id) => { const c = CITY_EVENT[id] || CITY_EVENT.van; return `/${c.city}/${c.year}/${c.type === "main-event" ? NATIONAL_SEGMENT : c.type}`; };
export const cityOfPath = (p) => Object.keys(CITY_EVENT).find((id) => {
  const c = CITY_EVENT[id];
  return p && p.city === c.city && p.year === c.year && p.type === c.type;
}) || null;

export const PAGE_PATH = {
  exhibitors: "/exhibitors", venue: "/venue", faqs: "/faqs", exhibit: "/exhibit", partner: "/sponsor", speak: "/speak",
  media: "/media", volunteer: "/volunteer", about: "/about", news: "/news", contact: "/contact", app: "/app",
};
/* The pages that belong to an event (the owner, Nov 27 2026, of everything under More: "same applies"): each is
   at the event's address plus its own word, e.g. /vancouver/2027/briefing/venue. About, News, Contact and the
   app are the site's own and keep their short addresses. */
export const EVENT_PAGES = ["exhibitors", "venue", "faqs", "exhibit", "partner", "speak", "media", "volunteer"];
export const eventPagePath = (city, page) => `${cityPath(city)}${PAGE_PATH[page]}`;
export const SCREEN_PATH = { home: "/", speakers: "/speakers", partners: "/partners", awards: "/awards", past: "/highlights/2026" };
// Which backend form each page's form goes to (POST /api/forms/:form).
export const PAGE_FORM = { exhibit: "exhibit", partner: "sponsor", speak: "speaker", volunteer: "volunteer", media: "inquiry", contact: "inquiry" };

/** The design's screen for an address, or null when the address isn't one of its screens. */
export function routeFor(pathname) {
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  const screen = Object.keys(SCREEN_PATH).find((k) => SCREEN_PATH[k] === path);
  if (screen) return { screen, city: screen === "speakers" ? "van" : undefined };
  if (path === "/toronto/2026/main-event" || path === `/toronto/2026/${NATIONAL_SEGMENT}`) return { screen: "past" };
  // An event's gallery page (Dec 6 2026): drawn in the design's Agenda-page slot (it's that kind of page).
  if (path === "/highlights/2026/gallery") return { screen: "agenda", gallery: true, past: true };
  // A speaker's page (the new look, Nov 25 2026): /speakers/<name-slug>.
  const spk = path.match(/^\/speakers\/([^/]+)$/);
  if (spk) return { screen: "speaker", city: "van", slug: decodeURIComponent(spk[1]) };
  const page = Object.keys(PAGE_PATH).find((k) => PAGE_PATH[k] === path);
  if (page) return { screen: "page", page, faq: 0 };
  const ev = parseEventPath(path);
  const city = cityOfPath(ev);
  if (!city) return null;
  const evPage = ev.sub && EVENT_PAGES.find((k) => PAGE_PATH[k] === `/${ev.sub}`);
  if (evPage) return { screen: "page", page: evPage, city, faq: 0 };
  // An event's whole speakers or partners list (the owner, Nov 27 2026: "Keep partners and speakers page at the
  // event level and only open and show the CTA when there are enough"): the event's page with that list in full.
  if (ev.sub === "speakers" || ev.sub === "partners") return { screen: "event", city, sec: "", full: ev.sub };
  // …/agenda is the Agenda page (the new look, Nov 25 2026; it used to scroll the event page to its agenda).
  if (ev.sub === "agenda") return { screen: "agenda", city };
  if (ev.sub === "gallery") return { screen: "agenda", city, gallery: true };
  return { screen: "event", city, sec: "", drawer: ev.sub === "tickets" };
}

export const monthYear = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
/** "February 3, 2027": an event's exact date once it's fixed (the card and "When" show this, not just the month). */
export const fullDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
/** "November 9–10, 2027" for a two-day event (Nov 30 2026: the Flagship showed only its first day); "November 30 –
    December 1, 2027" across months; the plain date when there's no later end date. Dates are "YYYY-MM-DD". */
export function dateRange(start, end) {
  const s = String(start || "").slice(0, 10), e = String(end || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e) || e <= s) return fullDate(s);
  const a = new Date(`${s}T12:00:00`), b = new Date(`${e}T12:00:00`);
  const month = (d) => d.toLocaleDateString("en-US", { month: "long" });
  if (a.getFullYear() !== b.getFullYear()) return `${fullDate(s)} – ${fullDate(e)}`;
  if (a.getMonth() === b.getMonth()) return `${month(a)} ${a.getDate()}–${b.getDate()}, ${a.getFullYear()}`;
  return `${month(a)} ${a.getDate()} – ${month(b)} ${b.getDate()}, ${a.getFullYear()}`;
}

/* The countdown on an event page (Nov 2026: the board's "90 days 08 hours" was fixed sample text).
   Counts to 9:00 AM local time on the first day, in the event city's time zone. */
const CITY_TZ = { van: "America/Vancouver", cgy: "America/Edmonton" };
function tzOffsetMinutes(tz, t) {
  const o = {};
  new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(t)).forEach((x) => { o[x.type] = x.value; });
  return (Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute) - t) / 60000;
}
/** When the countdown ends, in ms since 1970 (9:00 AM in the event city on its first day); 0 without a date. */
export function countdownTarget(startDate, cityId) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startDate || ""));
  if (!m) return 0;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], 9, 0);
  return guess - tzOffsetMinutes(CITY_TZ[cityId] || "America/Toronto", guess) * 60000;
}
/** { hasCountdown, cdDays, cdHours, cdMins } for a "YYYY-MM-DD" start date; hasCountdown false once it has started. */
export function countdownTo(startDate, cityId, now = Date.now()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startDate || ""));
  if (!m) return { hasCountdown: false };
  const tz = CITY_TZ[cityId] || "America/Toronto";
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], 9, 0);
  const ms = guess - tzOffsetMinutes(tz, guess) * 60000 - now;
  if (!(ms > 0)) return { hasCountdown: false };
  const mins = Math.floor(ms / 60000);
  const pad = (n) => String(n).padStart(2, "0");
  return { hasCountdown: true, cdDays: String(Math.floor(mins / 1440)), cdHours: pad(Math.floor((mins % 1440) / 60)), cdMins: pad(mins % 60) };
}

export const monthShort = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { month: "short" });

// Read what a visitor typed: every field in the block that holds the clicked button,
// keyed by its label (or placeholder / type).
export function fieldsNear(target) {
  let el = target && target.closest ? target : null;
  while (el && el.parentElement && !(el.querySelectorAll("input, textarea, select").length)) el = el.parentElement;
  const out = {};
  if (!el) return out;
  el.querySelectorAll("input, textarea, select").forEach((f) => {
    if (f.type === "checkbox" || f.type === "radio" || f.type === "hidden") return;
    const label = f.closest("label");
    const text = label ? Array.from(label.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ") : "";
    let key = (text || f.placeholder || f.getAttribute("aria-label") || f.type || "field").trim().toLowerCase();
    if (f.type === "email" || /e-?mail/.test(key)) key = out.email ? key : "email";
    else if (f.tagName === "TEXTAREA") key = out.message ? key : "message";
    if (out[key] === undefined) out[key] = f.value.trim();
  });
  return out;
}
export const pick = (f, ...keys) => { for (const k of Object.keys(f)) if (keys.some((x) => k.includes(x)) && f[k]) return f[k]; return ""; };
export const splitName = (name) => { const p = String(name || "").trim().split(/\s+/); return { firstName: p[0] || "", lastName: p.slice(1).join(" ") }; };

export async function post(path, body) {
  const res = await fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || "Something went wrong. Please try again.");
  return data;
}

/** The backend form call for any of the design's forms (POST /api/forms/:form). */
export function sendForm(name, f, extra) {
  const page = typeof window !== "undefined" ? window.location.pathname : "";
  return post(`/forms/${name}`, {
    name: f.name || [f["first name"], f["last name"]].filter(Boolean).join(" ") || pick(f, "name"),
    email: f.email, company: pick(f, "company", "organisation", "organization"), jobTitle: pick(f, "title", "role"),
    phone: pick(f, "phone"), message: f.message || "", page, fields: { ...f, ...(extra || {}) }, _hp: "",
  });
}

/* One page per event (Nov 27 2026, the owner: "agenda, speakers, partners, should be specific to the event and
   there will be URL appended to that section"). Scrolls to the event page's section named in the address
   (/vancouver/2027/briefing#agenda). The section can arrive after the page does, so it looks for it for a few
   seconds, and settles once more after late content above it has loaded. */
let secTimer = null;
let secLater = [];
let secUnhook = null;
/* The visitor's own scrolling always wins (Nov 30 2026, the owner: "there is a scroll bug that I notice
   sometimes"): the follow-up scrolls used to fire up to 3.6 s later even after the visitor had started
   scrolling, pulling them back to the section. Any wheel, touch, key or click now cancels what's left. */
function stopSection() {
  clearInterval(secTimer);
  secLater.forEach(clearTimeout);
  secLater = [];
  if (secUnhook) secUnhook();
}
const USER_MOVES = ["wheel", "touchstart", "keydown", "pointerdown"];
export function scrollToSection(name) {
  if (typeof document === "undefined" || !/^[a-z]+$/.test(String(name || ""))) return;
  stopSection();
  const mine = () => stopSection();
  USER_MOVES.forEach((t) => window.addEventListener(t, mine, { capture: true, passive: true }));
  secUnhook = () => { USER_MOVES.forEach((t) => window.removeEventListener(t, mine, { capture: true })); secUnhook = null; };
  let tries = 0;
  const find = () => document.getElementById(`ev-${name}`) || document.getElementById(`m-${name}`);
  secTimer = setInterval(() => {
    const el = find();
    tries += 1;
    if (!el && tries < 40) return;
    clearInterval(secTimer);
    if (!el) { stopSection(); return; }
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    // Twice more, only if the section has moved: content above it (a hundred speaker photos, say) can still be
    // arriving. Skipped once the visitor scrolls (see above).
    const settle = () => { const again = find(); if (again && Math.abs(again.getBoundingClientRect().top) > 120) again.scrollIntoView({ behavior: "smooth", block: "start" }); };
    secLater = [900, 2200].map((ms) => setTimeout(settle, ms));
    secLater.push(setTimeout(() => { settle(); stopSection(); }, 3600));
  }, 150);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Dec 2 2026, the owner on the event pages' floor plan ("where is this coming from? We haven't uploaded",
   then "Hide it"): the board's floor plan is a mock-up (sample booked / on-hold booths, a made-up layout), and
   no real plan exists yet. Every button or link that opens it is hidden after each render; the board's note
   "The floor plan is published closer to the event." stays, since it isn't a button. Remove this once a real
   plan is uploaded. */
/* The post-show report card (Dec 6 2026, the owner): its line reads "2026 Post Show Report Now Available" and the
   pink "Toronto 2026 post-show report" above it goes. The card is on the board, so its text is changed here (only a
   text node's value and that one span's display: React keeps working). English and the French site's words. */
const REPORT_OLD = /^(See who was in the room in Toronto, and what they did next\.|Découvrez qui était présent à Toronto, et ce qui a suivi\.)$/;
const REPORT_TAG = /^(Toronto 2026 post-show report|Rapport post-événement de Toronto 2026)$/i;
const REPORT_FR = "Le rapport post-événement 2026 est disponible";
export const REPORT_LINE = "2026 Post Show Report Now Available";
export function fixReportCard(root) {
  if (!root || typeof document === "undefined") return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = (n.nodeValue || "").trim();
    if (!REPORT_OLD.test(t) && t !== REPORT_LINE && t !== REPORT_FR) continue;
    if (REPORT_OLD.test(t)) n.nodeValue = REPORT_LINE;   // the French site's dictionary then puts it in French
    // The card's thumbnail: the report's own cover (public/report-2026-cover.jpg, newLook.css) instead of "TTFC 2026 REPORT".
    const thumb = n.parentElement && n.parentElement.parentElement && n.parentElement.parentElement.previousElementSibling;
    if (thumb && !thumb.hasAttribute("data-report-thumb") && /2026/.test(thumb.textContent || "")) thumb.setAttribute("data-report-thumb", "");
    const tag = n.parentElement && n.parentElement.previousElementSibling;
    if (tag && REPORT_TAG.test((tag.textContent || "").trim()) && tag.style.display !== "none") tag.style.display = "none";
  }
}

const FLOOR_NOTE = /^(The floor plan is published closer to the event\.|Le plan des lieux sera publié à l'approche de l'événement\.)$/;
export function hideFloorPlan(root) {
  if (!root || typeof document === "undefined") return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!/floor plan|plan du salon|plan d'étage|plan du site/i.test(n.nodeValue || "")) continue;  // English, and the French site's words
    const el = n.parentElement && n.parentElement.closest("button, a");
    // Dec 9 2026 (the owner: "remove it completely until we find the floor plan"): the empty box that only says the
    // plan comes later goes too, on every event (the board's own note, English or French; a real plan is an image).
    if (!el && FLOOR_NOTE.test((n.nodeValue || "").trim())) {
      const box = n.parentElement && n.parentElement.parentElement;
      if (box && !box.querySelector("img") && box.style.display !== "none") box.style.display = "none";
      continue;
    }
    // A real floor plan staff linked in Admin › Event pages › Exhibit section (Dec 6 2026) stays.
    if (el && el.hasAttribute("data-floor-own")) continue;
    if (el && el.style.display !== "none") el.style.display = "none";
  }
}
