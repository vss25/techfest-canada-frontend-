/* =========================================================
   Saving the ticket cart as the buyer fills it in (Dec 16 2026)
   ---------------------------------------------------------
   The owner: "I want the abandoned cart session saved especially
   when someone adds their email or contact details", so the sales
   team can follow up with people who started buying and stopped.

   The ticket panel (LiveSite.jsx / LivePhone.jsx, and the older
   TicketsBlock.jsx) hands its current answers to a saver, which
   posts them to POST /api/orders/cart (backend
   routes/abandonedCarts.js): after a pause in typing, at once when
   a field loses focus, and with navigator.sendBeacon when the page
   is hidden or closed. The server keeps one row per cart id and
   drops it from the team's list once the order is paid. Prices are
   never sent: the server reads them from the ticket types. No card
   details exist on our pages (Stripe's page takes the card).

   This file is the pure part (tested in cartSave.test.mjs:
   node --test src/lib/cartSave.test.mjs). The browser wiring is
   cartSaver.js.
========================================================= */

export const CART_KEY = "ttfc_cart_id";
export const SAVE_DELAY_MS = 1500;

const s = (v) => String(v ?? "").trim();

/** A new cart id: "c_" + 32 hex characters. `random(n)` returns n random bytes. */
export function newCartId(random) {
  const bytes = random(16);
  return `c_${Array.from(bytes, (b) => (b & 255).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The panel's answers → the save request's body (without the cart id), or null when there is nothing to save yet.
 *   types: the event's ticket types [{ id }], q: how many of each (same order),
 *   draft: AttendeeForm's { forMe, buyer: {first,last,email}, people: [{first,last,email,company,title}] } or null,
 *   coupon: the code typed, step: 1 (picking tickets) | 2 (who's coming), source: { src_visit?, src_first? }.
 */
export function cartBody({ eventKey, types = [], q = [], draft = null, coupon = "", step = 1, source = {} } = {}) {
  if (!eventKey) return null;
  const items = [];
  const perTicket = [];
  types.forEach((t, i) => {
    const quantity = Math.max(0, Math.floor(Number(q[i]) || 0));
    if (!t?.id || !quantity) return;
    items.push({ ticketTypeId: t.id, quantity });
    for (let k = 0; k < quantity; k++) perTicket.push(t.id);
  });
  const people = Array.isArray(draft?.people) ? draft.people : [];
  const attendees = people.slice(0, perTicket.length || people.length).map((p, i) => ({
    firstName: s(p?.first), lastName: s(p?.last), email: s(p?.email), company: s(p?.company), title: s(p?.title),
    ...(perTicket[i] ? { ticketTypeId: perTicket[i] } : {}),
  })).filter((a) => a.firstName || a.lastName || a.email || a.company || a.title);
  const me = draft ? (draft.forMe === false ? draft.buyer : people[0]) : null;
  const booker = {
    name: [s(me?.first), s(me?.last)].filter(Boolean).join(" "),
    email: s(me?.email),
    company: s(me?.company),
  };
  if (!items.length && !attendees.length && !booker.name && !booker.email) return null;
  return {
    eventKey, items, attendees, booker,
    ...(s(coupon) ? { promoCode: s(coupon) } : {}),
    step: Number(step) >= 2 ? "details" : "tickets",
    ...(source?.src_visit ? { src_visit: source.src_visit } : {}),
    ...(source?.src_first ? { src_first: source.src_first } : {}),
    _hp: "",
  };
}

/**
 * The saver. deps:
 *   send(body, { beacon }) → Promise<{ done? } | void>   posts one save (beacon: the page is going away)
 *   getId() / resetId()                                   the cart id kept by the browser
 *   delay, setTimer, clearTimer, clock                    for tests
 * update(body)        save after a pause (the same answers are never sent twice)
 * update(body, true)  save now (a field lost focus)
 * flush({ beacon })   send what is waiting (the page is hidden / the buyer pressed Pay)
 *
 * One save at a time (Dec 17 2026): a buyer moving quickly from field to field used to start a save per field, the
 * saves overlapped, and when an older one reached the server last the cart kept only the first field. Now a save
 * waits for the one before it to finish, and only the newest answers wait (each save carries every answer, so the
 * ones in between aren't needed). The save when the page goes away can't wait, so every save also carries `seq`,
 * a number that only goes up: the server ignores a save older than the one it has.
 */
export function makeCartSaver({ send, getId, resetId, delay = SAVE_DELAY_MS, setTimer = setTimeout, clearTimer = clearTimeout, clock = Date.now }) {
  let pending = null;   // the body waiting to go
  let sentSig = "";     // what the server already has (or is being sent)
  let timer = null;
  let flying = null;    // the save on its way, if any
  let lastSeq = 0;
  let run = 0;          // changes on reset(), so a save from before it settles quietly

  const nextSeq = () => { lastSeq = Math.max(Math.floor(Number(clock()) || 0), lastSeq + 1); return lastSeq; };

  const go = (opts = {}) => {
    if (timer) { clearTimer(timer); timer = null; }
    if (!pending) return null;
    // Wait for the save on its way; what is pending goes the moment it settles. A closing page can't wait.
    if (flying && !opts.beacon) return flying;
    const body = pending;
    pending = null;
    const sig = JSON.stringify(body);
    if (sig === sentSig) return null;
    sentSig = sig;
    let out;
    try { out = send({ cartId: getId(), ...body, seq: nextSeq() }, { beacon: !!opts.beacon }); } catch { sentSig = ""; return null; }
    const mine = run;
    const p = Promise.resolve(out).then((r) => {
      // This cart already bought: the next save starts a new one.
      if (mine === run && r && r.done) { resetId(); sentSig = ""; }
      return r;
    }).catch(() => { if (mine === run && sentSig === sig) sentSig = ""; return null; })
      .then((r) => {
        if (flying === p) flying = null;
        if (mine === run && pending && !timer && !flying) go();
        return r;
      });
    if (!opts.beacon) flying = p;
    return p;
  };

  return {
    update(body, now = false) {
      if (!body) return;
      if (JSON.stringify(body) === sentSig && !pending) return;
      pending = body;
      if (now) { go(); return; }
      if (timer) clearTimer(timer);
      timer = setTimer(() => { timer = null; go(); }, delay);
    },
    flush(opts) { return go(opts); },
    /** After a finished order: the next cart is a new one. */
    reset() { if (timer) { clearTimer(timer); timer = null; } pending = null; sentSig = ""; flying = null; run += 1; resetId(); },
  };
}
