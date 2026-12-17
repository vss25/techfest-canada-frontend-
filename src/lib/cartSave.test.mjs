/* node --test src/lib/cartSave.test.mjs: the ticket panel's answers → the abandoned-cart save. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cartBody, makeCartSaver, newCartId } from "./cartSave.js";

const types = [{ id: "aaa" }, { id: "bbb" }];
const person = (first = "", last = "", email = "", extra = {}) => ({ first, last, email, company: "", title: "", ...extra });

test("a cart id is c_ + 32 hex characters", () => {
  assert.equal(newCartId((n) => new Uint8Array(n).fill(171)), `c_${"ab".repeat(16)}`);
  assert.match(newCartId((n) => Array.from({ length: n }, (_, i) => i * 17)), /^c_[0-9a-f]{32}$/);
});

test("nothing picked and nothing typed: nothing to save", () => {
  assert.equal(cartBody({ eventKey: "ev", types, q: [0, 0] }), null);
  assert.equal(cartBody({ eventKey: "", types, q: [1, 0] }), null);
  assert.equal(cartBody({ eventKey: "ev", types, q: [0, 0], draft: { forMe: true, buyer: person(), people: [person()] } }), null);
});

test("tickets picked: the lines, never a price", () => {
  const b = cartBody({ eventKey: "ev", types: [{ id: "aaa", cents: 34900, name: "Delegate" }, { id: "bbb" }], q: [2, 0], step: 1 });
  assert.deepEqual(b.items, [{ ticketTypeId: "aaa", quantity: 2 }]);
  assert.equal(b.step, "tickets");
  assert.equal(JSON.stringify(b).includes("34900"), false);
  assert.equal(b._hp, "");
});

test("for me: ticket 1 is the booker, each attendee keeps their ticket type", () => {
  const draft = { forMe: true, buyer: person(), people: [person(" Ann ", "Lee", "ann@x.ca", { company: "Acme" }), person("Bo"), person()] };
  const b = cartBody({ eventKey: "ev", types, q: [2, 1], draft, coupon: " vip10 ", step: 2, source: { src_visit: "utm: linkedin", src_first: "same as this visit" } });
  assert.deepEqual(b.booker, { name: "Ann Lee", email: "ann@x.ca", company: "Acme" });
  assert.deepEqual(b.attendees, [
    { firstName: "Ann", lastName: "Lee", email: "ann@x.ca", company: "Acme", title: "", ticketTypeId: "aaa" },
    { firstName: "Bo", lastName: "", email: "", company: "", title: "", ticketTypeId: "aaa" },
  ]);
  assert.equal(b.promoCode, "vip10");
  assert.equal(b.step, "details");
  assert.equal(b.src_visit, "utm: linkedin");
  assert.equal(b.src_first, "same as this visit");
});

test("buying for others: the buyer's own details are the booker", () => {
  const draft = { forMe: false, buyer: person("Cy", "Roe", "cy@y.ca"), people: [person("Ann", "Lee", "ann@x.ca")] };
  const b = cartBody({ eventKey: "ev", types, q: [1, 0], draft, step: 2 });
  assert.deepEqual(b.booker, { name: "Cy Roe", email: "cy@y.ca", company: "" });
  assert.equal(b.attendees[0].email, "ann@x.ca");
});

const settle = () => new Promise((r) => setTimeout(r, 0));
function rig({ answer = () => ({ ok: true }), clock = Date.now } = {}) {
  const sent = [];
  const timers = [];
  let id = 1;
  const saver = makeCartSaver({
    send: (body, opts) => { sent.push({ body, opts }); return answer(body); },
    getId: () => `cart-${id}`,
    resetId: () => { id += 1; },
    delay: 1500,
    setTimer: (fn, ms) => { const t = { fn, ms, on: true }; timers.push(t); return t; },
    clearTimer: (t) => { t.on = false; },
    clock,
  });
  const tick = () => { for (const t of timers.splice(0)) if (t.on) t.fn(); };
  return { saver, sent, timers, tick };
}
const body = (email) => ({ eventKey: "ev", items: [], attendees: [], booker: { name: "", email, company: "" }, step: "details" });

test("typing: one save after the pause, with the last answers", async () => {
  const { saver, sent, tick, timers } = rig();
  saver.update(body("a"));
  saver.update(body("an"));
  saver.update(body("ann@x.ca"));
  assert.equal(sent.length, 0);
  assert.equal(timers.filter((t) => t.on).length, 1);
  assert.equal(timers.at(-1).ms, 1500);
  tick();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body.booker.email, "ann@x.ca");
  assert.equal(sent[0].body.cartId, "cart-1");
  assert.equal(sent[0].opts.beacon, false);
});

test("the same answers are never sent twice; a field losing focus saves at once", async () => {
  const { saver, sent, tick } = rig();
  saver.update(body("ann@x.ca"), true);
  assert.equal(sent.length, 1);
  saver.update(body("ann@x.ca"), true);
  saver.update(body("ann@x.ca"));
  tick();
  assert.equal(sent.length, 1);
  await settle();
  saver.update(body("ann@x.com"), true);
  assert.equal(sent.length, 2);
  saver.update(null, true);
  assert.equal(sent.length, 2);
});

test("the page going away sends what is waiting as a beacon, and only that", () => {
  const { saver, sent } = rig();
  assert.equal(saver.flush({ beacon: true }), null);
  saver.update(body("ann@x.ca"));
  saver.flush({ beacon: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].opts.beacon, true);
  saver.flush({ beacon: true });
  assert.equal(sent.length, 1);
});

test("a cart that already bought: the next save starts a new cart", async () => {
  const { saver, sent } = rig({ answer: () => Promise.resolve({ ok: true, done: true }) });
  saver.update(body("ann@x.ca"), true);
  await new Promise((r) => setTimeout(r, 0));
  saver.update(body("ann@x.ca"), true);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].body.cartId, "cart-2");
});

test("a failed save is tried again with the next change, and never throws", async () => {
  let fail = true;
  const { saver, sent } = rig({ answer: () => { if (fail) return Promise.reject(new Error("offline")); return { ok: true }; } });
  saver.update(body("ann@x.ca"), true);
  await new Promise((r) => setTimeout(r, 0));
  fail = false;
  saver.update(body("ann@x.ca"), true);
  assert.equal(sent.length, 2);
  const thrower = makeCartSaver({ send: () => { throw new Error("boom"); }, getId: () => "x", resetId: () => {} });
  thrower.update(body("a@b.ca"), true);
});

test("after a finished order the cart starts again", () => {
  const { saver, sent } = rig();
  saver.update(body("ann@x.ca"), true);
  saver.reset();
  saver.update(body("ann@x.ca"), true);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].body.cartId, "cart-2");
});

test("moving quickly from field to field: one save at a time, then the newest answers, never an older one after", async () => {
  // Each save takes a while (the server answers when we let it).
  const waiting = [];
  const { saver, sent } = rig({ answer: () => new Promise((ok) => waiting.push(ok)) });
  const typed = (first, last, email) => ({ eventKey: "ev", items: [], attendees: [], booker: { name: [first, last].filter(Boolean).join(" "), email, company: "" }, step: "details" });
  saver.update(typed("Staging", "", ""), true);                      // left the first-name field
  saver.update(typed("Staging", "Tester", ""), true);                // left the last-name field
  saver.update(typed("Staging", "Tester", "s.tester@x.ca"), true);   // left the email field
  assert.equal(sent.length, 1, "only the first save is on its way");
  assert.equal(sent[0].body.booker.name, "Staging");
  waiting.shift()({ ok: true });
  await settle();
  assert.equal(sent.length, 2, "the newest answers go next; the one in between is skipped");
  assert.equal(sent[1].body.booker.email, "s.tester@x.ca");
  assert.equal(sent[1].body.booker.name, "Staging Tester");
  waiting.shift()({ ok: true });
  await settle();
  assert.equal(sent.length, 2);
  // Nothing new typed: nothing more to send.
  saver.update(typed("Staging", "Tester", "s.tester@x.ca"), true);
  assert.equal(sent.length, 2);
});

test("every save carries a number that only goes up, even if the clock stands still or goes back", async () => {
  let now = 5000;
  const { saver, sent } = rig({ clock: () => now });
  saver.update(body("a@x.ca"), true);
  await settle();
  saver.update(body("b@x.ca"), true);
  await settle();
  now = 100;
  saver.update(body("c@x.ca"), true);
  await settle();
  now = 9000;
  saver.update(body("d@x.ca"), true);
  assert.deepEqual(sent.map((x) => x.body.seq), [5000, 5001, 5002, 9000]);
});

test("the page going away doesn't wait for a save on its way, and its number is the newest", async () => {
  const waiting = [];
  const { saver, sent } = rig({ answer: () => new Promise((ok) => waiting.push(ok)) });
  saver.update(body("ann@x"), true);
  saver.update(body("ann@x.ca"));
  saver.flush({ beacon: true });
  assert.equal(sent.length, 2);
  assert.equal(sent[1].opts.beacon, true);
  assert.equal(sent[1].body.booker.email, "ann@x.ca");
  assert.ok(sent[1].body.seq > sent[0].body.seq);
  waiting.forEach((ok) => ok({ ok: true }));
  await settle();
  assert.equal(sent.length, 2);
});

test("a save that fails doesn't hold up the answers typed while it was on its way", async () => {
  const waiting = [];
  const { saver, sent } = rig({ answer: () => new Promise((ok, no) => waiting.push({ ok, no })) });
  saver.update(body("a@x.ca"), true);
  saver.update(body("ann@x.ca"), true);
  waiting.shift().no(new Error("offline"));
  await settle();
  assert.equal(sent.length, 2);
  assert.equal(sent[1].body.booker.email, "ann@x.ca");
});
