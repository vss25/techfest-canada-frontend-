import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { submitForm, useFormGuard } from "../../lib/forms";
import { APPLY_INTERESTS, applyPayload, applyProblems } from "../../lib/sessionApply";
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
  // Dec 18 2026 (the owner: "ensure validation of required fields before apply to attend is enabled"): the button
  // stays off until every check passes; a field's message shows once the person has left that field.
  const [touched, setTouched] = useState({});
  const [formErr, setFormErr] = useState("");  // what the server said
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

  const problems = applyProblems(f);
  const ready = problems.length === 0;
  const problemOf = (k) => (touched[k] ? problems.find((x) => x.field === k) : null);
  const touch = (k) => () => setTouched((t) => (t[k] ? t : { ...t, [k]: true }));
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); if (formErr) setFormErr(""); };
  const toggle = (k) => setF((x) => ({ ...x, interests: x.interests.includes(k) ? x.interests.filter((i) => i !== k) : [...x.interests, k] }));
  const err = (k) => { const x = problemOf(k); return x ? <span className="sa-err" role="alert">{x.error}</span> : null; };
  const inv = (k) => (problemOf(k) ? { "aria-invalid": "true" } : {});

  async function send(e) {
    e.preventDefault();
    if (state === "sending") return;
    if (!ready) {   // Enter in a field while the button is off: show what is missing
      setTouched({ name: true, email: true, message: true, linkedin: true, consent: true });
      const el = box.current && box.current.querySelector(`[name="${problems[0].field}"]`);
      if (el) el.focus();
      return;
    }
    setFormErr("");
    setState("sending");
    try {
      await submitForm("session", applyPayload(f, session, apply), guard.meta());
      setState("sent");
    } catch (ex) {
      setState("form");
      setFormErr(ex && ex.status && ex.status < 500 && ex.message ? ex.message : `We couldn't send your application. Please try again, or email ${CONTACT}.`);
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
              <label>Name<input name="name" type="text" autoComplete="name" maxLength={160} value={f.name} onChange={set("name")} onBlur={touch("name")} aria-required="true" {...inv("name")} />{err("name")}</label>
              <label>Email<input name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={f.email} onChange={set("email")} onBlur={touch("email")} aria-required="true" {...inv("email")} />{err("email")}</label>
            </div>
            <label>Why are you a fit for this session?
              <textarea name="message" rows={3} maxLength={2000} value={f.message} onChange={set("message")} onBlur={touch("message")} aria-required="true" {...inv("message")} />
              <span className="sa-hint">Two or three sentences. Only the TTFC team reads this.</span>
              {err("message")}
            </label>
            <div className="sa-two">
              <label><span>Phone <em>(optional)</em></span><input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} value={f.phone} onChange={set("phone")} /></label>
              <label><span>LinkedIn <em>(optional)</em></span><input name="linkedin" type="url" autoComplete="url" inputMode="url" maxLength={200} placeholder="linkedin.com/in/…" value={f.linkedin} onChange={set("linkedin")} onBlur={touch("linkedin")} aria-required="false" {...inv("linkedin")} />{err("linkedin")}</label>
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
              <input name="consent" type="checkbox" checked={f.consent} onChange={(e) => { setF((x) => ({ ...x, consent: e.target.checked })); setTouched((t) => ({ ...t, consent: true })); }} aria-required="true" {...inv("consent")} />
              <span>I agree that The Tech Festival Canada may contact me about this application and the interests I chose. <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></span>
            </label>
            {err("consent")}
            {formErr ? <span className="sa-err" role="alert">{formErr}</span> : null}
            {ready ? null : <p className="sa-need" id="sa-need">Fill in your name, email and why you are a fit, and tick the box, to apply.</p>}
            <div className="sa-foot">
              <button type="button" className="sa-cancel" onClick={onClose}>Cancel</button>
              <button type="submit" className="sa-go" disabled={!ready || state === "sending"} aria-describedby={ready ? undefined : "sa-need"}>{state === "sending" ? "Sending…" : "Apply to attend"}</button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
