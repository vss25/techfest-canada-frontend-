/* The season timeline under each page's hero (the "new look", Nov 25 2026, approved by the owner):
   Toronto 2026 (done), then the six 2027 events in date order. The first one that hasn't ended is "next"
   (pink, the only pink on the rail); earlier ones are "done" (grey). Pure and unit-tested (seasonRail.test.mjs). */

export const SEASON_IDS = ["van", "mtl", "cgy", "tob", "ott", "tor"];

// Three stops are in Toronto (Nov 26 2026, the owner: "redundancy"): each says what it is, not just the city.
const NAMES = { van: "Vancouver", mtl: "Montreal", cgy: "Calgary", tob: "Toronto Briefing", ott: "Ottawa", tor: "Flagship" };
// The design's months, used until an event record has a start date.
const FALLBACK = { van: "2027-03", mtl: "2027-04", cgy: "2027-06", tob: "2027-06", ott: "2027-09", tor: "2027-10" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const ymd = (d) => String(d || "").slice(0, 10);
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "April 2027 · One day" (the event's status note in Admin › Event pages) → "2027-04"; "" when it doesn't start with a month. */
export function noteMonth(note) {
  const m = /^([A-Z][a-z]+) (\d{4})/.exec(String(note || "").trim());
  const i = m ? LONG.indexOf(m[1]) : -1;
  return i < 0 ? "" : `${m[2]}-${String(i + 1).padStart(2, "0")}`;
}
const label = (d, withDay) => {
  const [y, m, day] = ymd(d).split("-");
  const mon = MONTHS[Number(m) - 1] || "";
  return withDay && day ? `${mon} ${Number(day)}` : `${mon} ${y}`;
};
/** A fixed date in full (Dec 22 2026, the owner: "the dates here should be updated too"): "Apr 14", and for more
    than one day "Oct 21–22" (or "Jun 30 – Jul 1" across months). Without a fixed day, the month: "Jun 2027". */
const when = (start, end, exact) => {
  if (!exact) return label(start, false);
  const a = label(start, true);
  if (!end || end.length !== 10 || end <= start) return a;
  return start.slice(0, 7) === end.slice(0, 7) ? `${a}–${Number(end.slice(8))}` : `${a} – ${label(end, true)}`;
};

/** byCity = { van: event, … } (startDate / endDate "YYYY-MM-DD"); today = "YYYY-MM-DD".
    → [{ id, name, when, state: "done" | "next" | "" }], Toronto 2026 ("past") first. */
export function seasonStops(byCity, today) {
  const t = ymd(today);
  const stops = SEASON_IDS.map((id) => {
    const ev = (byCity || {})[id] || {};
    const start = ymd(ev.startDate) || noteMonth(ev.statusNote) || FALLBACK[id];
    const end = ymd(ev.endDate) || ymd(ev.startDate);
    const exact = ymd(ev.startDate).length === 10;
    return { id, name: NAMES[id], start, end, exact, done: !!(end && end.length === 10 && end < t), main: id === "tor" };
  });
  let nextSet = false;
  const out = [{ id: "past", name: "Toronto 2026", when: "Recap", state: "done" }];
  for (const s of stops) {
    let state = s.done ? "done" : "";
    if (!state && !nextSet) { state = "next"; nextSet = true; }
    const date = when(s.start, s.end, s.exact);
    out.push({ id: s.id, name: s.name, when: state === "next" ? `${date} · Next` : (s.main ? "Toronto · " : "") + date, state });
  }
  return out;
}
