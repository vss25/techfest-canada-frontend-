/* Sales › Prospects (Dec 29 2026, asks Dec 30 2026): small shared helpers for the page and the Today overview. */
export const STAGE_TONE = {
  requested: "warn", draft: "neutral", sent: "purple", discussing: "pink", verbal: "orange", agreement: "orange",
  won: "good", lost: "bad", not_pursuing: "neutral", duplicate: "neutral", not_ask: "neutral",
};
export const FOLLOW_UP_TONE = { overdue: "bad", today: "pink", soon: "warn", later: "neutral", none: "neutral", snoozed: "neutral", closed: "neutral" };
export const FOLLOW_UP_LABEL = { overdue: "Overdue", today: "Today", soon: "This week", later: "Later", none: "No date", snoozed: "Snoozed", closed: "Closed" };
/** Where a nudge showed. */
export const CHANNEL_LABEL = { my_work: "My work", today: "Today", email: "Email" };
/** "Deck: Partner deck" · "Proposal" — what was asked for, in a few words. */
export const askLine = (a) => `${a.askTypeLabel || "Proposal"}${a.title ? `: ${a.title}` : ""}`;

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
/** The Today overview line: "3 prospect follow-ups: 2 overdue, 1 due today". */
export function dueLine(counts = {}) {
  const parts = [];
  if (counts.overdue) parts.push(`${counts.overdue} overdue`);
  if (counts.today) parts.push(`${counts.today} due today`);
  if (!parts.length) return "";
  const n = (counts.overdue || 0) + (counts.today || 0);
  return `${n} prospect follow-up${n === 1 ? "" : "s"}: ${parts.join(", ")}`;
}
