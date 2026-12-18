import { PUBLIC_API } from "../hooks/useSiteSettings";
import { checkoutSource } from "./purchaseSource";
import { CART_KEY, cartBody, makeCartSaver, newCartId } from "./cartSave";

/* The browser side of cartSave.js (Dec 16 2026): where the cart id lives (this tab's sessionStorage: a random id,
   not a person, gone when the tab closes), how a save is posted, and the save when the page is hidden or closed.
   Nothing here may ever get in a buyer's way: every failure is swallowed. */

let memoryId = "";
const store = () => { try { return window.sessionStorage; } catch { return null; } };
const random = (n) => {
  const a = new Uint8Array(n);
  try { window.crypto.getRandomValues(a); } catch { for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); }
  return a;
};

export function cartId() {
  try {
    const have = store()?.getItem(CART_KEY) || memoryId;
    if (/^[A-Za-z0-9_-]{16,64}$/.test(have || "")) return have;
  } catch { /* storage blocked */ }
  memoryId = newCartId(random);
  try { store()?.setItem(CART_KEY, memoryId); } catch { /* storage blocked */ }
  return memoryId;
}
function resetId() {
  memoryId = "";
  try { store()?.removeItem(CART_KEY); } catch { /* storage blocked */ }
}

const url = () => `${String(PUBLIC_API).replace(/\/+$/, "")}/orders/cart`;

async function send(body, { beacon }) {
  const json = JSON.stringify(body);
  if (beacon) {
    // text/plain: no CORS preflight, so it still leaves while the page is closing (the server reads it as JSON).
    try { if (navigator.sendBeacon && navigator.sendBeacon(url(), new Blob([json], { type: "text/plain;charset=UTF-8" }))) return null; } catch { /* fall through */ }
  }
  const res = await fetch(url(), { method: "POST", headers: { "Content-Type": "application/json" }, body: json, keepalive: true });
  return res.json().catch(() => null);
}

let saver = null;
let last = null; // () => the panel's current answers, for the save when the page goes away
function get() {
  if (saver) return saver;
  saver = makeCartSaver({ send, getId: cartId, resetId });
  const bye = () => { try { if (last) saver.update(last()); saver.flush({ beacon: true }); } catch { /* never in the way */ } };
  try {
    window.addEventListener("pagehide", bye);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") bye(); });
  } catch { /* no window */ }
  return saver;
}

/**
 * The ticket panel calls this whenever its answers change. `read()` returns cartBody's input
 * ({ eventKey, types, q, draft, coupon, step }) or null; `now` = save at once (a field lost focus).
 */
export function saveCart(read, now = false) {
  try {
    const body = () => { const v = read(); return v ? cartBody({ ...v, source: checkoutSource() }) : null; };
    last = body;
    get().update(body(), now);
  } catch { /* never in the way */ }
}

/** Before the checkout request: send what is waiting, and give the order this cart's id. */
export function cartIdForCheckout() {
  try { if (last) get().update(last(), true); else get().flush(); } catch { /* never in the way */ }
  try { return cartId(); } catch { return undefined; }
}

/** The order finished on our page (a $0 order): the next cart is a new one. */
export function cartDone() {
  try { last = null; get().reset(); } catch { /* never in the way */ }
}
