/* =========================================================
   Passes as one of an event's ticket types (Dec 10 2026).
   The owner, about what a staff-issued or complimentary pass may do in the app: "This should depend on the
   type of pass issued and not on staff issued or comp pass."; for sponsor staff: "we will pick from one of
   the pass type"; and on messaging people at other events: "depends on the type of pass. apex folks can do that".
   So Give a pass and the quick free pass pick one of the chosen event's ticket types (Admin › Tickets & prices),
   and each ticket type says who its holders can message (`appReach`: "event" or "all").
   TTFC 2026 keeps its own four passes. A server from before this neither stores nor answers `appReach`
   (missing = "event") and can't make a pass for another event.
   Pure helpers, tested in passTypes.test.mjs.
========================================================= */

export const OLD_EVENT = "ttfc-2026-main";

/** Is the chosen event one whose passes are its own ticket types (anything but TTFC 2026)? */
export const isEventPassKey = (eventKey) => !!eventKey && eventKey !== OLD_EVENT;

export const ACCESS_OPTIONS = [
  { value: "full", label: "Full: message, connect and share contact details", short: "Full" },
  { value: "view", label: "View attendees only", short: "View attendees only" },
];
export const REACH_OPTIONS = [
  { value: "event", label: "People at this event", short: "this event" },
  { value: "all", label: "People at every event", short: "every event" },
];

/** A ticket type's app access: "view", else "full" (missing = full). */
export const accessOf = (t) => (t?.appAccess === "view" ? "view" : "full");
/** Who a ticket type's holders can message: "all", else "event" (missing, or an older server = event). */
export const reachOf = (t) => (t?.appReach === "all" ? "all" : "event");

/** "Full" / "View attendees only". */
export const accessLabel = (t) => ACCESS_OPTIONS.find((o) => o.value === accessOf(t)).short;
/** "People at this event" / "People at every event"; "" for a view-only type (it can't start messages). */
export const reachLabel = (t) => (accessOf(t) === "view" ? "" : REACH_OPTIONS.find((o) => o.value === reachOf(t)).label);

/** One line for staff about what a pass of this type allows in the app. */
export function accessSummary(t) {
  if (!t) return "";
  return accessOf(t) === "view"
    ? "App access: View attendees only. They can't start messages."
    : `App access: Full. They can message ${reachOf(t) === "all" ? "people at every event" : "people at this event"}.`;
}

/** A picker option's text: "Delegate · Full · every event" / "Visitor · View attendees only". */
export function typeOptionLabel(t) {
  const name = String(t?.name || t?.slug || "").trim();
  return accessOf(t) === "view" ? `${name} · View attendees only` : `${name} · Full · ${REACH_OPTIONS.find((o) => o.value === reachOf(t)).short}`;
}

/** The event's ticket types a pass can be: on sale (active), with a slug, by name. `keep` = a slug to keep even when hidden (the pass's current type). */
export function eventPassTypes(list, keep = "") {
  return (Array.isArray(list) ? list : [])
    .filter((t) => t && t.slug && (t.active !== false || t.slug === keep))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "en", { sensitivity: "base" }));
}

/** The picker's options for a pass: the event's types, plus the pass's own type when it isn't one of them any more. */
export function typeOptions(types, current = "", currentName = "") {
  const list = eventPassTypes(types, current);
  if (current && !list.some((t) => t.slug === current)) return [{ slug: current, name: currentName || current, unknown: true }, ...list];
  return list;
}

/** What a create sends in place of `tier` for an event's pass. */
export const eventPassBody = (eventKey, slug) => ({ eventKey, ticketType: slug });

/** What an edit sends about the type: nothing when it didn't change, else the new type (with the event when the pass had none). */
export function typeChange(row, eventKey, slug) {
  if (!slug || (row?.eventPass && row.ticketType === slug)) return {};
  return row?.eventPass ? { ticketType: slug } : { eventKey, ticketType: slug };
}

/** Does the server's preview answer say it knows event passes? (It adds `warning`; an older server previews a 2026 pass.) */
export const previewKnowsEventPass = (preview) => !!String(preview?.warning || "").trim();

/** The server's "this email can't be sent for an event's pass yet" refusal (409 event_email_not_ready). */
export const isEmailNotReady = (err) => err?.code === "event_email_not_ready";
