/* =========================================================
   The website in French (Nov 30 2026, the owner: "translate the entire website in French").

   The site's words live in its code (the approved boards) and in the CMS, so French is a layer on top: every text,
   placeholder, label and title on the page is looked up in a dictionary (src/i18n/fr.json, English → Canadian
   French) and swapped in place; dates, prices and other changing text follow rules (frRules below). The English
   stays the source, so nothing about how pages are built changes.

   - Choosing: the header's FR / EN button (SiteBars.jsx), remembered in this browser; ?lang=fr or ?lang=en in an
     address sets it too, so a French link can be shared. With no choice yet, visitors in Quebec get French.
   - Loading: the dictionary is its own file, fetched only when French is on (English visitors don't download it).
   - Scope: the public website (.ap-root and the page title). The staff panel (/admin) stays in English.
   - New wording that isn't in the dictionary (new or edited sessions, staff's new text) is translated automatically
     (Dec 6 2026, the owner: "My staff doesn't speak French"): the page asks the server (POST /api/translate), which
     translates each text once with Claude, saves it and serves the saved copy to everyone after. useFrench.js keeps
     the answers in this browser too. Until an answer arrives that text stays in English.
========================================================= */

const KEY = "ttfc.lang";

/** "fr" or "en" for this visit: ?lang= first (and remembered), then what this browser chose, then French in
    Quebec, else English. */
export function currentLang() {
  if (typeof window === "undefined") return "en";
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "fr" || q === "en") { localStorage.setItem(KEY, q); return q; }
    const saved = localStorage.getItem(KEY);
    if (saved === "fr" || saved === "en") return saved;
  } catch { /* storage blocked: the region below still applies */ }
  return inQuebec() ? "fr" : "en";
}

/* French by default in Quebec (Dec 3 2026, the owner: "load the website in French by default in Quebec region").
   Vercel knows the visitor's province from their connection and vercel.json hands it to the page as the short-lived
   cookie ttfc_geo (Canada only; no address or city, and nothing is stored on our side). A visitor in Quebec who
   hasn't picked a language gets French; the FR / EN button still switches, and that choice is remembered and wins. */
function inQuebec() {
  try { return /(?:^|; )ttfc_geo=QC(?:;|$)/.test(document.cookie); } catch { return false; }
}

/** Switch language and reload, keeping the page the visitor is on (minus any ?lang=). */
export function setLang(lang) {
  try { localStorage.setItem(KEY, lang === "fr" ? "fr" : "en"); } catch { /* storage blocked: the ?lang= below still works */ }
  const url = new URL(window.location.href);
  url.searchParams.set("lang", lang === "fr" ? "fr" : "en");
  window.location.replace(url.toString());
}

const MONTHS = { January: "janvier", February: "février", March: "mars", April: "avril", May: "mai", June: "juin", July: "juillet", August: "août", September: "septembre", October: "octobre", November: "novembre", December: "décembre" };
const MON = { Jan: "janv.", Feb: "févr.", Mar: "mars", Apr: "avr.", May: "mai", Jun: "juin", Jul: "juill.", Aug: "août", Sep: "sept.", Sept: "sept.", Oct: "oct.", Nov: "nov.", Dec: "déc." };
const DAYS = { Monday: "lundi", Tuesday: "mardi", Wednesday: "mercredi", Thursday: "jeudi", Friday: "vendredi", Saturday: "samedi", Sunday: "dimanche" };
const M_RE = Object.keys(MONTHS).join("|");
const MON_RE = Object.keys(MON).join("|");

const FR_MONTH = { Jan: "janvier", Feb: "février", March: "mars", April: "avril", May: "mai", June: "juin", July: "juillet", Aug: "août", Sept: "septembre", Oct: "octobre", Nov: "novembre", Dec: "décembre" };
const to24 = (h, p) => (Number(h) % 12) + (p === "PM" ? 12 : 0);
const hm = (h, m) => (m === "00" ? `${h} h` : `${h} h ${m}`);

/** Changing text the dictionary can't list: dates, ranges, prices, the countdown, "Day 1 · 10:00", counts. */
export function frRules(s) {
  let t = s;
  // The early-bird line under a ticket's price (Dec 6 2026, src/lib/priceAfter.js).
  t = t.replace(/^Early bird price\. Goes to \$([\d,]+(?:\.\d{2})?) (?:after ([A-Z][a-z]+) (\d{1,2}), (\d{4})|when it ends)(, or sooner if early-bird places run out)?\.$/,
    (_, n, m, d, y, soon) => `Prix lève-tôt. Passe à ${n.replace(/,/g, " ").replace(".", ",")} $ ${m ? `après le ${d === "1" ? "1er" : d} ${FR_MONTH[m] || m} ${y}` : "à la fin de l'offre"}${soon ? ", ou plus tôt si les places lève-tôt s'épuisent" : ""}.`);
  // "Vancouver City Briefing · Mar 30" (the header's tooltips): the event's name, whatever its date becomes
  // (Dec 3 2026, Vancouver moved to March 30 and the dictionary only knew "Mar 29").
  t = t.replace(/\b(?!The\b)([A-Z][A-Za-zÀ-ÿ.'-]+) City Briefing(?= ·)/g, (_, c) => { const n = c === "Montreal" ? "Montréal" : c; return `Briefing municipal ${/^[AEIOUH]/.test(n) ? "d'" : "de "}${n}`; });
  // "Tuesday–Wednesday, November 9–10, 2027" / "Tuesday, November 9, 2027"
  t = t.replace(new RegExp(`\\b(${Object.keys(DAYS).join("|")})(?:–(${Object.keys(DAYS).join("|")}))?, (${M_RE}) (\\d{1,2})(?:–(\\d{1,2}))?, (\\d{4})`, "g"),
    (_, d1, d2, m, a, b, y) => `${DAYS[d1]}${d2 ? ` et ${DAYS[d2]}` : ""} ${a}${b ? ` et ${b}` : ""} ${MONTHS[m]} ${y}`);
  // "November 9–10, 2027", "October 26–27, 2026", "February 24, 2027"
  t = t.replace(new RegExp(`\\b(${M_RE}) (\\d{1,2})(?:–(\\d{1,2}))?, (\\d{4})`, "g"), (_, m, a, b, y) => `${a}${b ? `–${b}` : ""} ${MONTHS[m]} ${y}`);
  // "November 30 – December 1, 2027"
  t = t.replace(new RegExp(`\\b(${M_RE}) (\\d{1,2}) – (${M_RE}) (\\d{1,2}), (\\d{4})`, "g"), (_, m1, a, m2, b, y) => `${a} ${MONTHS[m1]} – ${b} ${MONTHS[m2]} ${y}`);
  // "Oct 26–27, 2026", "Feb 24, 2027", "Feb 24 · Next"
  t = t.replace(new RegExp(`\\b(${MON_RE}) (\\d{1,2})(?:–(\\d{1,2}))?(, (\\d{4}))?\\b`, "g"), (_, m, a, b, __, y) => `${a}${b ? `–${b}` : ""} ${MON[m]}${y ? ` ${y}` : ""}`);
  // "April 2027", "Nov 2027"
  t = t.replace(new RegExp(`\\b(${M_RE}) (\\d{4})\\b`, "g"), (_, m, y) => `${MONTHS[m]} ${y}`);
  t = t.replace(new RegExp(`\\b(${MON_RE}) (\\d{4})\\b`, "g"), (_, m, y) => `${MON[m]} ${y}`);
  t = t.replace(/· Next\b/g, "· Prochain");
  // Prices: "$349" → "349 $", "From $349" → "À partir de 349 $"
  t = t.replace(/\bFrom \$([\d,.]+)/g, (_, n) => `À partir de ${n.replace(/,/g, " ")} $`);
  t = t.replace(/\$([\d][\d,]*(?:\.\d{2})?)/g, (_, n) => `${n.replace(/,/g, " ").replace(".", ",")} $`);
  // Agenda times in the Quebec style (Dec 6 2026): "8:30 – 9:00 AM" → "8 h 30 – 9 h", "11:50 AM – 12:30 PM" → "11 h 50 – 12 h 30".
  t = t.replace(/\b(\d{1,2}):(\d{2})(?:\s?(AM|PM))?\s?[–-]\s?(\d{1,2}):(\d{2})\s?(AM|PM)\b/g, (_, h1, m1, p1, h2, m2, p2) => {
    const end = to24(h2, p2);
    let start = to24(h1, p1 || p2);
    if (!p1 && start * 60 + Number(m1) > end * 60 + Number(m2)) start = to24(h1, "AM"); // "11:30 – 12:30 PM"
    return `${hm(start, m1)} – ${hm(end, m2)}`;
  });
  t = t.replace(/\b(\d{1,2}):(\d{2})\s?(AM|PM)\b/g, (_, h, m, p) => hm(to24(h, p), m));
  // The event gallery and brochure (Dec 6 2026): "14 photos and the highlights video from the day. Photos by X.",
  // "12 pages · PDF", the photo viewer's "· Photo: X".
  t = t.replace(/^(\d+) photos?( and the highlights video)? from the day\.(?: Photos by (.+)\.)?$/, (_, n, vid, by) =>
    `${n} photo${n === "1" ? "" : "s"}${vid ? " et la vidéo des faits saillants" : ""} de la journée.${by ? ` Photos : ${by}.` : ""}`);
  t = t.replace(/^(\d+) pages · PDF$/, (_, n) => `${n} pages · PDF`);
  t = t.replace(/ · Photo: /g, " · Photo : ");
  // Countdown and agenda times
  t = t.replace(/\b(\d+) days? (\d+) hours? to go\b/g, (_, d, h) => `Plus que ${d} jours et ${h} heures`);
  t = t.replace(/\b(\d+) days? to go\b/g, (_, d) => `Plus que ${d} jours`);
  t = t.replace(/\bDay (\d) · /g, (_, d) => `Jour ${d} · `);
  t = t.replace(/^Day (\d)$/g, (_, d) => `Jour ${d}`);
  t = t.replace(/\b(\d+) partners?\b/g, (_, n) => `${n} partenaire${n === "1" ? "" : "s"}`);
  t = t.replace(/\b(\d+) speakers?\b/g, (_, n) => `${n} conférencier${n === "1" ? "" : "s"}`);
  t = t.replace(/\b(\d+) sessions?\b/g, (_, n) => `${n} séance${n === "1" ? "" : "s"}`);
  t = t.replace(/\bvenue to be announced\b/g, "lieu à confirmer").replace(/\bvenue TBA\b/g, "lieu à confirmer");
  t = t.replace(/(\d) total\b/g, "$1 au total");
  // The ticket panel (Dec 3 2026): "2 tickets", "Ticket 2 · Connect Pass", "Ticket 2: add a first name, last name and email".
  t = t.replace(/\b(\d+) tickets?\b/g, (_, n) => `${n} billet${Number(n) > 1 ? "s" : ""}`);
  t = t.replace(/\bTicket (\d+): add a first name, last name and email\b/g, (_, n) => `Billet ${n} : ajoutez un prénom, un nom de famille et un courriel`);
  t = t.replace(/\bTicket (\d+) · /g, (_, n) => `Billet ${n} · `);
  // A line that began with a capital still does ("Tuesday, …" → "Mardi …").
  if (/^[A-Z]/.test(s) && /^[a-zà-ÿ]/.test(t)) t = t[0].toUpperCase() + t.slice(1);
  return t;
}
