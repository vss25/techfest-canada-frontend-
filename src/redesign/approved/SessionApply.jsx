import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { submitForm, useFormGuard } from "../../lib/forms";
import { APPLY_INTERESTS, applyPayload, applyProblem } from "../../lib/sessionApply";
import "./sessionApply.css";

/* Apply to a roundtable or a case study (Dec 18 2026, the owner: an Apply button on those sessions, a light form:
   why they are a fit, name, email, phone and LinkedIn (optional), consent, and what else they are interested in).
   Opens over the page from the agenda table (NewLook.jsx AgendaTable); sends to POST /api/forms/session, which
   emails the applicant and enquire@ with the event, the session and the applicant's details.
   session = the agenda row; apply = { eventId, eventName }. */

const EMPTY = { name: "", email: "", message: "", phone: "", linkedin: "", interests: [], consent: false };
const CONTACT = "enquire@thetechfestival.com";

export default function SessionApply({ session, apply, onClose }) {
  const [f, setF] = useState(EMPTY);
  const [bad, setBad] = useState(null);       // { field, error }
  const [state, setState] = useState("form"); // form | sending | sent
  const guard = useFormGuard(true);
  const box = useRef(null);
  // The form opens outside .ap-root, so it takes the site's font from it.
  const [font] = useState(() => { const root = typeof document !== "undefined" && document.querySelector(".ap-root"); return root ? getComputedStyle(root).fontFamily : ""; });

  // Over the page: the page behind doesn't scroll, Esc closes, and focus comes back to the button that opened it.
  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const first = box.current && box.current.querySelector("input:not([tabindex='-1']), textarea");
    if (first) first.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    };
  }, [onClose]);

  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); if (bad && bad.field === k) setBad(null); };
  const toggle = (k) => setF((x) => ({ ...x, interests: x.interests.includes(k) ? x.interests.filter((i) => i !== k) : [...x.interests, k] }));
  const err = (k) => (bad && bad.field === k ? <span className="sa-err" role="alert">{bad.error}</span> : null);
  const inv = (k) => (bad && bad.field === k ? { "aria-invalid": "true" } : {});

  async function send(e) {
    e.preventDefault();
    if (state === "sending") return;
    const problem = applyProblem(f);
    if (problem) {
      setBad(problem);
      const el = box.current && box.current.querySelector(`[name="${problem.field}"]`);
      if (el) el.focus();
      return;
    }
    setBad(null);
    setState("sending");
    try {
      await submitForm("session", applyPayload(f, session, apply), guard.meta());
      setState("sent");
    } catch (ex) {
      setState("form");
      setBad({ field: "form", error: ex && ex.status && ex.status < 500 && ex.message ? ex.message : `We couldn't send your application. Please try again, or email ${CONTACT}.` });
    }
  }

  const when = [apply && apply.eventName, session.range || session.time].filter(Boolean).join(" · ");
  return createPortal(
    <div className="sa-back" style={font ? { fontFamily: font } : undefined} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sa-box" role="dialog" aria-modal="true" aria-labelledby="sa-title" ref={box}>
        <button type="button" className="sa-x" aria-label="Close" onClick={onClose}>×</button>
        <span className="sa-kind"><i aria-hidden="true" />{session.kind}</span>
        <h2 id="sa-title">{session.title}</h2>
        {when ? <p className="sa-when">{when}</p> : null}

        {state === "sent" ? (
          <div className="sa-done" role="status">
            <h3>Application received</h3>
            <p>We emailed a copy to <strong>{f.email.trim()}</strong>. The team reviews every application and will contact you by email. Places are limited, so this is not yet a confirmed place.</p>
            <button type="button" className="sa-go" onClick={onClose}>Done</button>
          </div>
        ) : (
          <form onSubmit={send} noValidate>
            <input {...guard.honeypotProps} />
            <div className="sa-two">
              <label>Name<input name="name" type="text" autoComplete="name" maxLength={160} value={f.name} onChange={set("name")} {...inv("name")} />{err("name")}</label>
              <label>Email<input name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={f.email} onChange={set("email")} {...inv("email")} />{err("email")}</label>
            </div>
            <label>Why are you a fit for this session?
              <textarea name="message" rows={3} maxLength={2000} value={f.message} onChange={set("message")} {...inv("message")} />
              <span className="sa-hint">Two or three sentences. Only the TTFC team reads this.</span>
              {err("message")}
            </label>
            <div className="sa-two">
              <label><span>Phone <em>(optional)</em></span><input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} value={f.phone} onChange={set("phone")} /></label>
              <label><span>LinkedIn <em>(optional)</em></span><input name="linkedin" type="url" autoComplete="url" inputMode="url" maxLength={200} placeholder="linkedin.com/in/…" value={f.linkedin} onChange={set("linkedin")} {...inv("linkedin")} />{err("linkedin")}</label>
            </div>
            <fieldset>
              <legend>Also interested in <em>(optional)</em></legend>
              <div className="sa-chips">
                {APPLY_INTERESTS.map((i) => {
                  const on = f.interests.includes(i.key);
                  return <button key={i.key} type="button" role="checkbox" aria-checked={on} className={on ? "on" : ""} onClick={() => toggle(i.key)}>{on ? <span aria-hidden="true">✓ </span> : null}{i.label}</button>;
                })}
              </div>
            </fieldset>
            <label className="sa-consent">
              <input name="consent" type="checkbox" checked={f.consent} onChange={(e) => { setF((x) => ({ ...x, consent: e.target.checked })); if (bad && bad.field === "consent") setBad(null); }} {...inv("consent")} />
              <span>I agree that The Tech Festival Canada may contact me about this application and the interests I chose. <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></span>
            </label>
            {err("consent")}
            {err("form")}
            <div className="sa-foot">
              <button type="button" className="sa-cancel" onClick={onClose}>Cancel</button>
              <button type="submit" className="sa-go" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Apply to attend"}</button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
