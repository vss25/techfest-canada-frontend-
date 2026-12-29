/* Sales › Proposals (Dec 29 2026): small shared helpers for the page and the Today overview. */
export const STAGE_TONE = { draft: "neutral", sent: "purple", discussing: "pink", verbal: "orange", agreement: "orange", on_hold: "neutral", won: "good", lost: "bad" };
export const FOLLOW_UP_TONE = { overdue: "bad", today: "pink", soon: "warn", later: "neutral", none: "neutral", closed: "neutral" };
export const FOLLOW_UP_LABEL = { overdue: "Overdue", today: "Today", soon: "This week", later: "Later", none: "No date", closed: "Closed" };

export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const prettyDay = (d) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "");
export function sinceLabel(days) {
  if (days == null) return "";
  if (days <= 0) return days === 0 ? "today" : "";
  if (days === 1) return "yesterday";
  return days < 14 ? `${days} days ago` : `${Math.round(days / 7)} weeks ago`;
}
/** The Today overview line: "3 proposal follow-ups overdue, 1 due today". */
export function dueLine(counts = {}) {
  const parts = [];
  if (counts.overdue) parts.push(`${counts.overdue} overdue`);
  if (counts.today) parts.push(`${counts.today} due today`);
  if (!parts.length) return "";
  const n = (counts.overdue || 0) + (counts.today || 0);
  return `${n} proposal follow-up${n === 1 ? "" : "s"}: ${parts.join(", ")}`;
}
