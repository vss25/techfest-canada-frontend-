/* A city combo's "the Power Pass" opens the Flagship Event's tickets (Dec 6 2026, the owner: "hyperlink to the
   power pass of the main event when displaying the power pass detail in the city briefing combo pass").
   splitPowerPass(text) → [before, "the Power Pass", after] when a multi-event pass's line names it, else null.
   The pieces stay separate text so the French dictionary can translate each one. */
// The Flagship Event's address with /tickets opens its ticket panel (drawer on a computer, sheet on a phone), where
// the Power Pass is listed (src/redesign/approved/liveShared.js routeFor). The phone page has no pass cards to scroll to.
export const POWER_PASS_PATH = "/toronto/2027/flagship-event/tickets";

export function splitPowerPass(text) {
  const s = String(text || "");
  const m = /\bthe Power Pass\b/.exec(s);
  if (!m) return null;
  return [s.slice(0, m.index), m[0], s.slice(m.index + m[0].length)];
}
