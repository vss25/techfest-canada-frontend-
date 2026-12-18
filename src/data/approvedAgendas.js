/* The agendas written into the approved website design (board 12), by city.
   Admin › Agenda can copy one into the CMS as saved changes for that event, so staff
   edit them there instead of the design's sample text. Times are 24-hour. */

import { takesApplications } from "../lib/sessionApply.js";

export const APPROVED_AGENDAS = {
  vancouver: [
    { type: "Keynote", format: "keynote", time: "09:00", endTime: "09:30", title: "Opening: Five Pillars, One Sector, Canada Builds in BC",
      description: "The thesis for the day: how AI, quantum, cyber, robotics and cleantech meet the build-out of BC’s energy corridor." },
    { type: "Panel", format: "panel", time: "09:30", endTime: "10:15", title: "Building the Corridor: Power, Pipelines & Tidewater",
      description: "Transmission, LNG and port operators on what the North Coast corridor needs from technology suppliers, and when." },
    { type: "Panel", format: "panel", time: "10:15", endTime: "11:00", title: "AI in Production, Not Pilots, and the 400 MW Fight for Power",
      description: "Enterprise AI already running in operations, and the data-centre load question BC’s grid has to answer." },
    { type: "Fireside chat", format: "fireside", time: "11:20", endTime: "12:00", title: "Decarbonising the Hard Stuff",
      description: "One industrial decarbonisation project with real numbers: cost, timeline and what the technology delivered." },
    { type: "Panel", format: "panel", time: "12:50", endTime: "13:30", title: "Securing What Runs the Province: OT Cyber & Digital Trust",
      description: "Operational-technology security for utilities and mines, from audit findings to the fixes that work." },
    { type: "Demo sprint", format: "provocation", time: "13:35", endTime: "14:05", title: "Robots You Can Buy on Monday",
      description: "Three live robotics demos judged by a buyer: what is ready to deploy on a site today." },
    { type: "Fireside chat", format: "fireside", time: "14:05", endTime: "14:45", title: "Quantum: Two Clusters, One Country",
      description: "Ontario and BC quantum leaders on the realistic horizon and post-quantum readiness for critical infrastructure." },
    { type: "Closing panel", format: "closing", time: "14:55", endTime: "15:40", title: "What Gets Built, Funded & Permitted Next",
      description: "Project owners, investors and permitting leads put their 2027 commitments on the record." },
  ],
};

/** The approved agenda for an event record, by its city ("Vancouver" → vancouver), or null. */
export function approvedAgendaFor(ev) {
  const city = String(ev?.city || "").toLowerCase().trim();
  return APPROVED_AGENDAS[city] || null;
}

/** "13:35" → "1:35" (the approved design writes times without AM / PM). */
export function shortTime(t) {
  if (!t || typeof t !== "string" || !t.includes(":")) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}`;
}

/** "08:30", "09:15" → "8:30 – 9:15 AM"; across noon "11:30 AM – 12:15 PM"; no end → "8:30 AM". */
export function timeRange(a, b) {
  const part = (t) => {
    if (!t || typeof t !== "string" || !/^\d{1,2}:\d{2}/.test(t)) return null;
    const [h, m] = t.split(":").map(Number);
    return { t: `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}`, ap: h < 12 ? "AM" : "PM" };
  };
  const x = part(a), y = part(b);
  if (!x) return "";
  if (!y) return `${x.t} ${x.ap}`;
  return x.ap === y.ap ? `${x.t} – ${y.t} ${y.ap}` : `${x.t} ${x.ap} – ${y.t} ${y.ap}`;
}

const FORMAT_WORDS = {
  keynote: "Keynote", panel: "Panel", fireside: "Fireside chat", opening: "Opening", closing: "Closing panel",
  networking: "Networking", break: "Break", briefing: "Boardroom briefing", provocation: "Provocation",
  dialogue: "Leadership dialogue", awards: "Awards", Performance: "Performance",
};

/** CMS sessions → the approved design's agenda rows { kind, time, title, desc, who, more }. */
/* The session's tech pillar, as the home page's 5 × 5 names it (Website review, Nov 30 2026: a pillar chip next to
   the session's kind, so the six roundtables at one time can be told apart). A pillar staff typed in shows as typed. */
const PILLAR_WORDS = {
  ai: "Artificial Intelligence", quantum: "Quantum Computing", cybersecurity: "Cybersecurity & Digital Trust",
  robotics: "Robotics & Automation", climate: "Sustainability & CleanTech",
};
export function pillarWord(key) {
  const k = String(key || "").trim();
  return PILLAR_WORDS[k.toLowerCase()] || (k && !/^[a-z-]+$/.test(k) ? k : "");
}

export function toDesignSessions(sessions = [], eventId = "") {
  return [...sessions]
    .filter((s) => s && s.title && s.time)
    .sort((a, b) => (Number(a.day) || 1) - (Number(b.day) || 1) || String(a.time).localeCompare(String(b.time)))
    .map((s) => {
      const people = (s.speakers || []).map((p) => p?.name).filter(Boolean);
      const mod = s.moderator?.name;
      const multiDay = sessions.some((x) => Number(x.day) > 1);
      return {
        // The Apply button (Dec 18 2026): the session's id and the page's event, on roundtables and case studies.
        id: s._id || "", eventId, canApply: !!s._id && !s.isBreak && takesApplications(s.type, s.title),
        kind: s.type || FORMAT_WORDS[s.format] || "Session",
        pillar: s.isBreak ? "" : pillarWord(s.pillar),
        time: (multiDay ? `Day ${Number(s.day) || 1} · ` : "") + shortTime(s.time),
        // The agenda table (Dec 2 2026, the designer's agenda.jpg): "8:30 – 9:15 AM", the day, the highlight.
        range: timeRange(s.time, s.endTime), day: multiDay ? Number(s.day) || 1 : 0,
        format: s.format || "", featured: !!s.featured, isBreak: !!s.isBreak,
        title: s.title,
        desc: s.description || "",
        image: s.image || null, mediaUrl: s.mediaUrl || "",   // the card's picture and GIF / video (Admin › Agenda)
        who: s.isBreak ? "" : [mod && `Moderator: ${mod}`, people.length ? people.join(", ") : ""].filter(Boolean).join(" · ") || "Speakers to be announced",
        more: "",
      };
    });
}

/** What the agenda shows before an event has any sessions. */
export const AGENDA_SOON = [{
  kind: "Coming soon", time: "", title: "The agenda is announced soon",
  desc: "Sessions and times are published here as they are confirmed. Join the list to hear first.", who: "", more: "",
}];
