import React, { useEffect, useRef, useState } from "react";
import { money, quoteTickets } from "../../lib/ticketsApi";

/* The coupon code box on the ticket panel's "Who's coming?" step, under the attendee cards (Dec 3 2026, the owner:
   "Is there a way to add coupon code for purchase of tickets? We will be sharing coupon codes with people for
   discounts/partnerships"). Codes are made in Admin › Promo codes and the checkout already honoured them; the new
   look just had nowhere to type one.

   "Apply" asks the server's quote (POST /tickets/quote) whether the code works for the tickets chosen. With one kind
   of ticket in the order it also shows the saving; with several, the quote can't price the whole order, so it says
   the discount shows on the payment page. The price charged is always worked out by the server at checkout
   (routes/orders.js); a code that is wrong or used up is refused there with its own message.

   lines = [{ id, quantity }] (the tickets chosen); value = the code kept by the wrapper (LiveSite.jsx /
   LivePhone.jsx), which sends it with the order. onChange(code, totalCents | null): the total is given when the
   quote priced the whole order, so the panel's own total can show it. Styles: newLook.css (.nx-cpn*). Both layouts. */

const clean = (s) => String(s || "").trim().toUpperCase().slice(0, 40);

export default function CouponBox({ eventKey, lines = [], value = "", onChange }) {
  const [open, setOpen] = useState(!!value);
  const [text, setText] = useState(value);
  const [state, setState] = useState({ kind: "" }); // "" | busy | ok | bad | down
  const turn = useRef(0);
  const sig = lines.map((l) => `${l.id}:${l.quantity}`).join(",");

  const check = async (raw) => {
    const code = clean(raw);
    const mine = ++turn.current;
    if (!code) { setState({ kind: "" }); onChange("", null); return; }
    if (!eventKey || !lines.length) { setState({ kind: "" }); onChange(code, null); return; }
    setState({ kind: "busy" });
    try {
      const one = lines.length === 1;
      const [withCode, plain] = await Promise.all([
        quoteTickets({ eventKey, ticketTypeId: lines[0].id, quantity: lines[0].quantity, promoCode: code }),
        one ? quoteTickets({ eventKey, ticketTypeId: lines[0].id, quantity: lines[0].quantity }) : null,
      ]);
      if (mine !== turn.current) return;
      if (!withCode || withCode.announced === false) { setState({ kind: "down" }); onChange(code, null); return; }
      if (withCode.promoInvalid || !withCode.promoApplied) { setState({ kind: "bad" }); onChange("", null); return; }
      const saved = one && plain ? Math.max(0, Number(plain.totalCents) - Number(withCode.totalCents)) : null;
      setState({ kind: "ok", code, saved, total: one ? Number(withCode.totalCents) : null, currency: withCode.currency || "CAD" });
      onChange(code, one ? Number(withCode.totalCents) : null);
    } catch {
      // The quote could not be reached: keep the code, checkout decides.
      if (mine === turn.current) { setState({ kind: "down" }); onChange(code, null); }
    }
  };

  // The tickets changed after a code was applied: ask again, the saving differs.
  const applied = state.kind === "ok" ? state.code : "";
  useEffect(() => {
    if (applied) check(applied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  // Back on this step with a code already typed: check it again, so the saving shows.
  useEffect(() => {
    if (value) check(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const type = (e) => {
    const next = e.target.value;
    setText(next);
    turn.current++;
    setState({ kind: "" });
    onChange(clean(next), null); // sent with the order even if "Apply" is never pressed; the server refuses a bad one
  };
  const remove = () => { turn.current++; setText(""); setState({ kind: "" }); onChange("", null); };

  if (!open) {
    return <button type="button" className="nx-cpn-open" onClick={() => setOpen(true)}>Have a coupon code?</button>;
  }
  const busy = state.kind === "busy";
  return (
    <form className={`nx-cpn${state.kind === "bad" ? " is-err" : ""}`} onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); check(text); }} noValidate>
      <label className="nx-cpn-l" htmlFor="nx-cpn-in">Coupon code</label>
      <div className="nx-cpn-row">
        <input id="nx-cpn-in" type="text" value={text} onChange={type} maxLength={40} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          translate="no" aria-invalid={state.kind === "bad" ? true : undefined} aria-describedby="nx-cpn-msg" readOnly={state.kind === "ok"} />
        {state.kind === "ok"
          ? <button type="button" className="nx-cpn-btn" onClick={remove}>Remove</button>
          : <button type="submit" className="nx-cpn-btn" disabled={busy || !clean(text)}>{busy ? "Checking" : "Apply"}</button>}
      </div>
      <p id="nx-cpn-msg" className={`nx-cpn-msg ${state.kind}`} role="status" aria-live="polite">
        {state.kind === "ok" ? (
          state.saved != null ? (
            state.saved > 0
              ? <><span>Code applied. You save</span> <b>{money(state.saved, state.currency)}</b><span>.</span> <span>New total before tax:</span> <b>{money(state.total, state.currency)}</b></>
              : <span>Code applied. It doesn't lower the price of these tickets.</span>
          ) : <span>Code applied. Your discount shows on the payment page.</span>
        ) : null}
        {state.kind === "bad" ? <span>That code isn't valid for these tickets. Check the spelling, or continue without it.</span> : null}
        {state.kind === "down" ? <span>We couldn't check the code just now. It is applied on the payment page if it is valid.</span> : null}
      </p>
    </form>
  );
}
