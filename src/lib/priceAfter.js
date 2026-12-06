/* The early-bird line under a ticket's price (Dec 6 2026, the owner chose this over a struck-out $999: no one has
   paid $999 yet, so a "was" price would mislead). Admin › Tickets & prices › "Price after the early bird" sets it;
   the date is the ticket's own last day on sale (a whole Toronto day, stored as that day at 00:00 UTC).
   → "Early bird price. Goes to $999 after Sept 30, 2027, or sooner if early-bird places run out." or "". */
const MONTHS = ["Jan.", "Feb.", "March", "April", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];

const money = (cents) => {
  const n = Math.round(Number(cents) || 0) / 100;
  return "$" + (Number.isInteger(n) ? n.toLocaleString("en-CA") : n.toFixed(2));
};

/** "Sept 30, 2027" for a stored day (UTC midnight); "" for none. */
export function saleDay(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return `${MONTHS[d.getUTCMonth()].replace(/\.$/, "")} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function priceAfterLine({ cents, after, ends, limited } = {}) {
  const a = Number(after);
  if (!Number.isFinite(a) || a <= (Number(cents) || 0)) return "";
  const day = saleDay(ends);
  const when = day ? `after ${day}` : "when it ends";
  return `Early bird price. Goes to ${money(a)} ${when}${limited ? ", or sooner if early-bird places run out" : ""}.`;
}
