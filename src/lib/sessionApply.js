/* Apply to a roundtable or a case study (Dec 18 2026). The backend decides for real (services/sessionApply.js:
   the session is read from the website's source by its id); this only says where the Apply button shows.
   Keep the two rules in step with the backend's takesApplications() and eventOver(). */

const APPLY_TYPE_RE = /round\s*-?\s*tables?|case\s*-?\s*stud(y|ies)/i;
const NOT_APPLY_TITLE_RE = /report\s*-?\s*back/i;

/** True for a session people apply to join: its type says roundtable or case study (not the "Report Back"). */
export function takesApplications(type, title = "") {
  return APPLY_TYPE_RE.test(String(type || "")) && !NOT_APPLY_TITLE_RE.test(String(title || ""));
}

/** True once the event's last known day is over (two days' grace, like the backend). No date = not over. */
export function eventOver(startDate, endDate, now = Date.now()) {
  const t = Date.parse(`${String(endDate || startDate || "").slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) && now > t + 2 * 86400000;
}

/* "Also interested in": keys the backend knows (APPLY_INTERESTS) and the words on the chips. */
export const APPLY_INTERESTS = [
  { key: "delegation", label: "Bringing a delegation" },
  { key: "sponsorship", label: "Sponsorship" },
  { key: "exhibiting", label: "Exhibiting" },
  { key: "speaking", label: "Speaking" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Everything wrong with the form, in the form's order, as [{ field, error }]. Same rules as the backend. */
export function applyProblems(f) {
  const out = [];
  if (!String(f.name || "").trim()) out.push({ field: "name", error: "Enter your name." });
  if (!EMAIL_RE.test(String(f.email || "").trim())) out.push({ field: "email", error: "Enter a valid email address." });
  if (!String(f.message || "").trim()) out.push({ field: "message", error: "Tell us in a sentence or two why you are a fit." });
  const li = String(f.linkedin || "").trim();
  if (li && !/^(https?:\/\/)?([a-z0-9-]+\.)*linkedin\.com\/.+/i.test(li)) out.push({ field: "linkedin", error: "Enter your LinkedIn profile link, or leave it empty." });
  if (!f.consent) out.push({ field: "consent", error: "Please tick the box so we can contact you about your application." });
  return out;
}

/** The first thing wrong with the form, as { field, error }, or null. */
export const applyProblem = (f) => applyProblems(f)[0] || null;

/** What POST /api/forms/session gets. s = the agenda row, apply = { eventId, eventName }. */
export function applyPayload(f, s, apply = {}) {
  return {
    name: String(f.name || "").trim(), email: String(f.email || "").trim(), phone: String(f.phone || "").trim(),
    message: String(f.message || "").trim(), linkedin: String(f.linkedin || "").trim(),
    interests: APPLY_INTERESTS.map((i) => i.key).filter((k) => (f.interests || []).includes(k)),
    consent: f.consent === true,
    sessionId: s.id || "", eventId: apply.eventId || "",
    // Used by the backend only when it can't find the session itself (a staged agenda on the staging site).
    sessionTitle: s.title || "", sessionType: s.kind || "", sessionTime: s.range || s.time || "", eventName: apply.eventName || "",
  };
}
