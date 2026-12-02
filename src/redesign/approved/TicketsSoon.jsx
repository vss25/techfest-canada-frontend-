import React, { useState } from "react";

/* The ticket panel for an event whose tickets aren't on sale yet (Nov 30 2026, the owner: "Show a graceful page with
   animations/doodle to indicate tickets aren't live yet… Ask them to provide email and name so that we can notify
   the tickets are available. Do the same for mobile"). Replaces the steps, the empty ticket list and the $NaN totals
   in the drawer (computer) and the sheet (phone). An animated ticket doodle, one line on what's happening, then
   name + email → the Stay updated list (POST /api/stay-updated, interest "delegate"), and a thank-you.
   onSend({ name, email }) → Promise<boolean>. Styles: .nx-tsoon in newLook.css (motion off with reduced motion). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* The 2027 season, for the "tell me about" picker (website feedback, Nov 30 2026: "Add a city picker to your Notify me
   forms"). Keys are the CMS event keys the Stay updated list stores. */
export const SEASON_2027 = [
  { id: "van", key: "ttfc-2027-vancouver-briefing", label: "Vancouver", when: "Mar" },
  { id: "mtl", key: "ttfc-2027-montreal-briefing", label: "Montreal", when: "Apr" },
  { id: "tob", key: "ttfc-2027-toronto-briefing", label: "Toronto Briefing", when: "Jun" },
  { id: "cgy", key: "ttfc-2027-calgary-briefing", label: "Calgary", when: "Jun" },
  { id: "ott", key: "ttfc-2027-ottawa-briefing", label: "Ottawa", when: "Sep" },
  { id: "tor", key: "ttfc-2027-toronto-main", label: "Flagship · Toronto", when: "Nov" },
];

export default function TicketsSoon({ event, when, onSend, cityId }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [picked, setPicked] = useState(() => SEASON_2027.filter((x) => x.id === cityId).map((x) => x.key));
  const toggle = (k) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  const submit = async (e) => {
    e.preventDefault();
    const n = name.trim(), m = email.trim();
    if (n.length < 2) { setErr("Add your name"); return; }
    if (!EMAIL.test(m)) { setErr("Add a valid email"); return; }
    if (!picked.length) { setErr("Pick at least one event"); return; }
    setErr(""); setBusy(true);
    const ok = await onSend({ name: n, email: m, events: picked });
    setBusy(false);
    if (ok) setDone(true);
  };

  return (
    <div className="nx-tsoon">
      <svg className="nx-tsoon-art" viewBox="0 0 240 150" aria-hidden="true">
        <defs>
          <linearGradient id="nxTsG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8259ED" /><stop offset="1" stopColor="#C5408A" /></linearGradient>
        </defs>
        <g className="nx-tsoon-spark s1"><path d="M30 34l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#FF9CD0" /></g>
        <g className="nx-tsoon-spark s2"><path d="M206 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#B79CFF" /></g>
        <g className="nx-tsoon-spark s3"><circle cx="212" cy="118" r="4" fill="#F5A623" /></g>
        <g className="nx-tsoon-ticket">
          <path d="M58 44h124a8 8 0 0 1 8 8v12a12 12 0 0 0 0 24v12a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8V88a12 12 0 0 0 0-24V52a8 8 0 0 1 8-8z" fill="url(#nxTsG)" />
          <path className="nx-tsoon-perf" d="M148 50v58" stroke="#FFFFFF" strokeOpacity=".7" strokeWidth="2.5" strokeDasharray="5 6" strokeLinecap="round" />
          <text x="70" y="74" fill="#FFFFFF" fontSize="13" fontWeight="700" fontFamily="Poppins, system-ui, sans-serif">TTFC 2027</text>
          <rect x="70" y="84" width="58" height="6" rx="3" fill="#FFFFFF" fillOpacity=".55" />
          <rect x="70" y="96" width="38" height="6" rx="3" fill="#FFFFFF" fillOpacity=".35" />
          <g className="nx-tsoon-clock">
            <circle cx="168" cy="79" r="11" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
            <path className="nx-tsoon-hand" d="M168 79v-7" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M168 79h5" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        </g>
        <path className="nx-tsoon-doodle" d="M40 126c20-10 40 8 60-2s38 6 58-4 34 8 46 2" fill="none" stroke="#B79CFF" strokeWidth="2" strokeLinecap="round" strokeDasharray="180" />
      </svg>

      {done ? (
        <div className="nx-tsoon-done" role="status">
          <svg viewBox="0 0 52 52" width="56" height="56" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#3FD19C" strokeWidth="3" /><path className="nx-tsoon-tick" d="M15 27l7 7 15-16" fill="none" stroke="#3FD19C" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <strong>You're on the list</strong>
          <p>We'll email {email.trim()} the moment tickets open for {SEASON_2027.filter((x) => picked.includes(x.key)).map((x) => x.label).join(", ") || event || "this event"}.</p>
        </div>
      ) : (
        <>
          <h3 className="nx-tsoon-h">Tickets aren't on sale yet</h3>
          <p className="nx-tsoon-p">Tickets for <b>{event || "this event"}</b>{when ? <> ({when})</> : null} open soon. Leave your name and email and we'll tell you the moment they do.</p>
          <form className="nx-tsoon-form" onSubmit={submit} noValidate>
            <label><span>Name</span><input type="text" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={80} /></label>
            <label><span>Email</span><input type="email" name="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></label>
            <fieldset className="nx-tsoon-pick">
              <legend>Tell me about</legend>
              <div>
                {SEASON_2027.map((x) => (
                  <button key={x.key} type="button" aria-pressed={picked.includes(x.key)} className={picked.includes(x.key) ? "on" : ""} onClick={() => toggle(x.key)}>
                    {x.label}<small>{x.when}</small>
                  </button>
                ))}
              </div>
            </fieldset>
            {err ? <p className="nx-tsoon-err" role="alert">{err}</p> : null}
            <button type="submit" className="nx-btn nx-buy nx-tsoon-btn" disabled={busy}>{busy ? "Saving…" : "Notify me when tickets open"}</button>
            <small>Only about tickets and TTFC news. Unsubscribe anytime.</small>
          </form>
        </>
      )}
    </div>
  );
}
