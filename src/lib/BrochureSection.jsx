import { useState } from "react";
import { API } from "../utils/api";
import { urlFor } from "../utils/sanity";

/* The event page's Brochure section (Dec 6 2026, approved boards 21–22). Shown only while the event has a brochure
   (Admin › Event pages › Brochure). Visitors leave their details; the server emails the PDF (POST /api/brochure/submit
   with brochure "event:<eventKey>") and answers its address, so "Download it now" works straight away.
   Placed on the page by useBrochureSection.jsx; styles in newLook.css "Event brochure". */
const INTERESTS = ["Attending", "Exhibiting", "Sponsoring", "Speaking"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMPTY = { firstName: "", lastName: "", email: "", company: "", jobTitle: "", _hp: "" };

/** The form itself: the section on the page and the pop-up (BrochureDialog.jsx) both use it. `source` says which
    button or section it was opened from ("section" | "nav" | "why"); the server saves it with the download. */
export function BrochureForm({ ev, source = "section" }) {
  const [f, setF] = useState(EMPTY);
  const [picked, setPicked] = useState(["Attending"]);
  const [news, setNews] = useState(false);
  const [state, setState] = useState({ busy: false, err: "", sent: null });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (k) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);

  const submit = async (e) => {
    e.preventDefault();
    if (!f.firstName.trim() || !f.lastName.trim()) { setState({ ...state, err: "Add your first and last name." }); return; }
    if (!EMAIL_RE.test(f.email.trim())) { setState({ ...state, err: "Add a valid work email so we can send it." }); return; }
    setState({ busy: true, err: "", sent: null });
    try {
      const r = await fetch(`${API}/brochure/submit`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, email: f.email.trim(), brochure: `event:${ev.eventKey}`, interests: picked, newsConsent: news,
          source, page: window.location.pathname, referrer: document.referrer || "" }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.success) throw new Error(data.message || "That didn't go through. Try again.");
      setState({ busy: false, err: "", sent: { email: f.email.trim(), url: data.url || ev.brochurePdf || "" } });
    } catch (err) {
      setState({ busy: false, err: err.message || "That didn't go through. Try again.", sent: null });
    }
  };

  return (
    <>
        {state.sent ? (
          <div className="nx-pform-box nx-bro-sent" role="status">
            <span className="nx-bro-tick" aria-hidden="true">✓</span>
            <h3>It's on its way</h3>
            <p>We sent the brochure to <strong>{state.sent.email}</strong>. It can take a minute; check your spam folder if you don't see it.</p>
            <div className="nx-bro-actions">
              {state.sent.url ? <a href={state.sent.url} target="_blank" rel="noopener noreferrer" className="nx-btn nx-buy">Download it now (PDF)</a> : null}
              <button type="button" className="nx-btn nx-ghost" onClick={() => { setF(EMPTY); setState({ busy: false, err: "", sent: null }); }}>Send it to someone else</button>
            </div>
          </div>
        ) : (
          <form className="nx-pform-box" onSubmit={submit} noValidate>
            <div className="nx-pform-pick" role="group" aria-label="I'm interested in">
              {INTERESTS.map((k) => <button key={k} type="button" className={picked.includes(k) ? "on" : ""} aria-pressed={picked.includes(k)} onClick={() => toggle(k)}>{k}</button>)}
            </div>
            <div className="nx-pform-grid nx-bro-fields">
              <label>First name<input type="text" name="firstName" autoComplete="given-name" value={f.firstName} onChange={set("firstName")} required /></label>
              <label>Last name<input type="text" name="lastName" autoComplete="family-name" value={f.lastName} onChange={set("lastName")} required /></label>
              <label>Work email<input type="email" name="email" autoComplete="email" value={f.email} onChange={set("email")} required /></label>
              <label>Company<input type="text" name="company" autoComplete="organization" value={f.company} onChange={set("company")} /></label>
              <label className="wide">Job title<input type="text" name="jobTitle" autoComplete="organization-title" value={f.jobTitle} onChange={set("jobTitle")} /></label>
              <input type="text" name="_hp" value={f._hp} onChange={set("_hp")} tabIndex={-1} autoComplete="off" aria-hidden="true" className="nx-bro-hp" />
            </div>
            <label className="nx-bro-consent"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /> Also email me news about this event and the 2027 season. Unsubscribe any time.</label>
            {state.err ? <p className="nx-pform-err" role="alert">{state.err}</p> : null}
            <div className="nx-pform-foot">
              <button type="submit" className="nx-btn nx-buy" disabled={state.busy}>{state.busy ? "Sending…" : "Email me the brochure"}</button>
              <span>We only use your details to send it and, if you ticked the box, event news.</span>
            </div>
          </form>
        )}
    </>
  );
}

export default function BrochureSection({ ev, phone }) {
  const name = String(ev.name || "").trim();
  const city = String(ev.city || "").trim();
  const title = String(ev.brochureTitle || "").trim() || `${city || name} brochure`;
  const cover = ev.brochureCover && ev.brochureCover.asset ? urlFor(ev.brochureCover).width(320).auto("format").url() : "";

  return (
    <section className={`nx-s nx-pform nx-bro${phone ? " phone" : ""}`} id={phone ? "m-brochure" : "ev-brochure"} aria-label={title}><div className="nx-wrap">
      <span className="nx-ghost-word" aria-hidden="true">Brochure</span>
      <div className="nx-bro-grid">
        <div className="nx-bro-text">
          <span className="nx-label"><i className="nl-dot" aria-hidden="true" />{name}</span>
          <h2 className="nx-h2">Get the <em>{title.replace(/ brochure$/i, "")}</em> brochure</h2>
          <p className="nx-lead">Who's in the room, the agenda, and the ways to take part: tickets, demo pods and sponsorship. We email it to you, and you can download it right away.</p>
          {!phone ? (
            <div className="nx-bro-meta">
              <div className="nx-bro-cover" role="img" aria-label="Brochure cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
              <ul>{[ev.brochurePages ? `${ev.brochurePages} pages · PDF` : "PDF", "Sent by email, ready to download"].map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ) : null}
        </div>
        <BrochureForm ev={ev} source="section" />
      </div>
    </div></section>
  );
}
