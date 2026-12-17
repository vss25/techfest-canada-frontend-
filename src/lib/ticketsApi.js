import { PUBLIC_API } from "../hooks/useSiteSettings";

/* =========================================================
   Phase 4: the public ticketing calls (Phase 2/§9 backend).
   - GET  /api/tickets/types?eventKey=…   the event's ticket types
     (BACKEND FOLLOW-UP: this public list endpoint is the one
     read the §9 backend does not expose yet — quote + checkout
     are live. Until it ships, the tickets block treats a failed
     list call as "not on sale yet" and shows Announced Soon.)
   - POST /api/tickets/quote              live price breakdown
   - POST /api/orders/multi-checkout      multi-attendee order
   All money is integer cents, computed on the server only.
========================================================= */

const base = () => String(PUBLIC_API).replace(/\/+$/, "");

async function json(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/** The event's ticket types, or null when the list endpoint isn't available yet. */
export async function fetchTicketTypes(eventKey) {
  try {
    const res = await fetch(`${base()}/tickets/types?eventKey=${encodeURIComponent(eventKey)}`);
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const list = Array.isArray(data) ? data : data?.types || data?.ticketTypes || null;
    if (!Array.isArray(list)) return null;
    return list
      .filter((t) => t && t.active !== false)
      .map((t) => ({
        id: String(t._id || t.id || ""),
        name: t.name || "Ticket",
        // A multi-event pass (Nov 22 2026) says which events it gets you into, in the ticket's own line.
        description: t.pass && t.covers?.length
          ? [t.description, `Includes ${t.covers.map((c) => c.name).join(" + ")}`].filter(Boolean).join(" · ")
          : t.description || "",
        pass: !!t.pass,
        covers: t.pass ? (t.covers || []).map((c) => c.eventKey) : [],
        priceCents: Number(t.priceCents ?? t.price ?? 0),
        currency: t.currency || "CAD",
        inclusions: Array.isArray(t.inclusions) ? t.inclusions : [],
        exclusions: Array.isArray(t.exclusions) ? t.exclusions : [],
        capacity: t.capacity ?? null,
        // The early-bird line (Dec 6 2026): the price after, the last day on sale, whether places are limited.
        priceAfterCents: Number.isFinite(Number(t.priceAfterCents)) && t.priceAfterCents !== null ? Number(t.priceAfterCents) : null,
        salesEnd: t.salesEnd || null,
        limited: !!t.limited,
      }))
      .filter((t) => t.id);
  } catch {
    return null;
  }
}

/** Live quote for one ticket type. Returns { announced:false } while pricing is unannounced. */
export async function quoteTickets({ eventKey, ticketTypeId, quantity, promoCode }) {
  const res = await fetch(`${base()}/tickets/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventKey, ticketTypeId, quantity, ...(promoCode ? { promoCode } : {}) }),
  });
  return json(res);
}

/** One booker, N named attendees. Resolves { url } (Stripe) or { orderId } ($0 order). */
export async function multiCheckout({ eventKey, booker, items, attendees, promoCode, cartId }) {
  const res = await fetch(`${base()}/orders/multi-checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // cartId (Dec 16 2026, lib/cartSaver.js): the saved cart this order comes from, so paying takes it off the
    // team's abandoned-carts list.
    body: JSON.stringify({ eventKey, booker, items, attendees, ...(promoCode ? { promoCode } : {}), ...(cartId ? { cartId } : {}) }),
  });
  return json(res);
}

export const money = (cents, currency = "CAD") =>
  new Intl.NumberFormat("en-CA", { style: "currency", currency }).format((Number(cents) || 0) / 100);

/** The ticket panel's way of writing a price: "$698", or "$558.40" when there are cents. */
export const panelMoney = (cents) => {
  const c = Math.round(Number(cents) || 0);
  return c % 100 === 0 ? `$${(c / 100).toLocaleString("en-CA")}` : `$${(c / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
