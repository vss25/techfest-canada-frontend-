/* =========================================================
   Meetings (Dec 10 2026): the small decisions of the Meetings
   screens, pure so they can be tested (meetingsPlan.test.mjs).
   The owner: "I want to ensure most things are server side so
   I don't have to rely on app update to introduce something."
   So the server says who may ask, how many are left, which times
   exist, what each meeting allows (`actions`) and every sentence;
   this file only reads those answers.
========================================================= */

/** What a failed load of GET social/meetings means: "missing" = a server from before meetings (or the demo),
    so the app keeps doing what it did before; anything else is an ordinary error to retry. */
export const loadFailure = (err) => (err?.status === 404 ? "missing" : "error");

/** Meetings exist for this person to use: the server answered and at least one event has them switched on. */
export const isLive = (state) => state?.status === "ready" && Array.isArray(state.data?.events) && state.data.events.length > 0;

/** Tap a time: on / off, never more than the server's `max`. → the new list, in time order. */
export function toggleSlot(picked, id, max = 3) {
  if (picked.includes(id)) return picked.filter((x) => x !== id);
  if (picked.length >= max) return picked;
  return [...picked, id].sort();
}

/** The times I can say yes to: a new time the other person asked for on a confirmed meeting, else the proposed ones still ahead. */
export function acceptChoices(m) {
  if (!m?.actions?.includes("accept")) return [];
  if (m.status === "confirmed") return m.change && !m.change.byMe ? m.change.slots : [];
  return (m.proposed || []).filter((s) => !s.past);
}

/** The line of times under a name: the confirmed time, else what was proposed ("Mon 2:00 PM or Mon 3:00 PM"). */
export function whenLine(m) {
  if (m?.slot) return m.slot.label;
  const list = (m?.proposed || []).map((s) => s.label);
  return list.length > 1 ? `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}` : list[0] || "";
}

/** How many wait for my answer (the badge on the Meetings row). */
export const waitingCount = (data) => (data?.incoming || []).length;

/** A saved session that overlaps a meeting time, for the "clashes with" warning; null when none. `sessions`: [{ title, start, end }] in ms. */
export function clashWith(slot, sessions = []) {
  const a = Date.parse(slot?.start), b = Date.parse(slot?.end);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return sessions.find((x) => Number.isFinite(x?.start) && Number.isFinite(x?.end) && x.start < b && a < x.end) || null;
}

/** A server lock → what to show: its sentence and, when it has one, the button. Never invents wording. */
export function lockView(lock) {
  if (!lock?.message) return null;
  const cta = lock.cta?.label && lock.cta?.url ? { label: String(lock.cta.label), url: String(lock.cta.url) } : null;
  return { code: String(lock.code || ""), message: String(lock.message), cta };
}

/** The events of an access answer I could ask this person at (for the event chips), else the one answer itself. */
export function requestOptions(access) {
  const options = Array.isArray(access?.options) ? access.options : [];
  const open = options.filter((o) => o.canRequest);
  return open.length ? open : [];
}
