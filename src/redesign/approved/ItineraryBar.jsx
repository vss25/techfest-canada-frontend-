import React, { useEffect, useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { saveAsk } from "../../lib/itinerary";
import { fold, namesFor, suggest } from "../../lib/orgSuggest";
import { lookupCompany } from "../../lib/companyLookup";
import { currentLang } from "../../i18n/lang";
import "./toolPages.css";

export const ITINERARY_PATH = "/my-itinerary";
export const ROI_PATH = "/roi-calculator";

/* The company box. As the visitor types it offers up to eight names from the event's published "Who's invited"
   list (src/lib/orgSuggest.js). When that list has nothing for what was typed (three letters or more), the
   names come from the public company lookup instead (src/lib/companyLookup.js, Dec 22 2026); any other
   company can still be typed. city = "van", "mtl", …; none = every list. */
export function CompanyInput({ value, onChange, city = "" }) {
  const id = useId();
  const own = useMemo(() => suggest(namesFor(city), value), [city, value]);
  const known = useMemo(() => namesFor(city).some((n) => fold(n) === fold(value)), [city, value]);
  const [far, setFar] = useState({ q: "", names: [] });
  useEffect(() => {
    const q = String(value || "").trim();
    if (q.length < 3 || own.length || known) return undefined;
    const stop = new AbortController();
    // A short pause, so a name is looked up once the visitor stops typing, not on every letter.
    const t = setTimeout(() => {
      lookupCompany(q, { lang: currentLang(), signal: stop.signal }).then((l) => { if (!stop.signal.aborted) setFar({ q: fold(q), names: l.map((c) => c.name) }); });
    }, 450);
    return () => { clearTimeout(t); stop.abort(); };
  }, [value, own.length, known]);
  const names = own.length || known ? own : (far.q === fold(value) ? [...new Set(far.names)].filter((n) => fold(n) !== fold(value)) : []);
  /* What the visitor is told while the lookup runs and when it finds nothing (Dec 22 2026, the owner: "create a
     loading graphic … if no company name is found, let users know they can type their custom name"). */
  const asked = String(value || "").trim().length >= 3 && !own.length && !known;
  const state = !asked ? "" : far.q !== fold(value) ? "busy" : far.names.length ? "" : "none";
  return (
    <div className="nx-co" data-state={state || undefined}>
      <input type="text" name="organization" autoComplete="off" list={id} maxLength={120} placeholder="Company or organisation" value={value} onChange={onChange} translate="no" aria-busy={state === "busy"} />
      {state === "busy" ? <i className="nx-co-spin" aria-hidden="true" /> : null}
      <datalist id={id} translate="no">{names.map((n) => <option key={n} value={n} />)}</datalist>
      <small className="nx-co-note" role="status">
        {state === "busy" ? <span key="busy">Searching…</span> : null}
        {state === "none" ? <span key="none">Not found. Keep the name you typed.</span> : null}
      </small>
    </div>
  );
}

/* "I work at … as a …" (Dec 22 2026): the bar on an event's agenda and on the home page's agenda highlights.
   It only carries what was typed to /my-itinerary, in this browser tab's storage: never in the address, never
   to a server. city = the event the bar sits on ("van", "mtl", …); none on the home page. */
export default function ItineraryBar({ city = "" }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ company: "", role: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    try { saveAsk(window.sessionStorage, { ...f, city }); } catch { /* storage off: the page asks again */ }
    navigate(ITINERARY_PATH, { state: { ask: { ...f, city } } });
  };
  return (
    <form className="nx-plan" onSubmit={submit} aria-label="Plan my day">
      <span className="nx-plan-t">Plan my day</span>
      <label><span>I work at</span><CompanyInput value={f.company} onChange={set("company")} city={city} /></label>
      <label><span>as a</span><input type="text" name="job-title" autoComplete="organization-title" maxLength={120} placeholder="Job title" value={f.role} onChange={set("role")} translate="no" /></label>
      <button type="submit" className="nx-btn nx-plan-go">Build my day</button>
    </form>
  );
}

/* The way into the two tools from the pages where someone decides to come (Dec 22 2026, the owner: "put the UX
   such that this is shown when I click on tickets, sponsorship etc.").
   kind "sell": the Sponsor and Exhibit pages; kind "buy": by the tickets.
   mini (Dec 22 2026, the owner: "clearly visible when seeing the tickets … use small fonts to make it less
   cluttered"): one small line with the two links, over the first pass in the Tickets panel (slim) and over
   the passes on the event page. */
export function ToolsBand({ kind = "sell", city = "", slim = false, mini = false }) {
  const navigate = useNavigate();
  const go = (to) => (e) => {
    e.preventDefault();
    if (to === ITINERARY_PATH && city) { try { saveAsk(window.sessionStorage, { company: "", role: "", city }); } catch { /* storage off */ } }
    navigate(to, { state: city ? { city } : undefined });
    window.scrollTo(0, 0);
  };
  const sell = kind === "sell";
  const lead = sell ? "Before you decide" : "Not sure yet?";
  const title = sell ? "See who you would meet, and what it could bring" : "See your day and what it could bring";
  const first = sell ? "See who is in the room" : "Plan my day";
  if (mini) {
    return (
      <aside className={`nx-tools-mini${slim ? " nx-tools-slim" : ""}`} data-dark="1" aria-label={lead}>
        <p><b>{lead}</b> <span>{title}</span></p>
        <div>
          <a href={ITINERARY_PATH} onClick={go(ITINERARY_PATH)}>{first}</a>
          <a href={ROI_PATH} onClick={go(ROI_PATH)}>Work out your return</a>
        </div>
      </aside>
    );
  }
  return (
    <aside className={`nx-card nx-tools-band${slim ? " nx-tools-slim" : ""}`} data-dark="1" aria-label={sell ? "Is it worth it for your company?" : "Not sure yet?"}>
      <div>
        <span className="nx-agt-eyebrow">{lead}</span>
        <h3>{title}</h3>
        <p>{sell
          ? "Tell us what you sell. We show the buyers in the room for you and an estimate of the pipeline a seat or a sponsorship could open."
          : "Tell us where you work and what you do. We pick the sessions for you and estimate what the day could return."}</p>
      </div>
      <div className="nx-tool-ctas">
        <a href={ITINERARY_PATH} className="nx-btn nx-solid" onClick={go(ITINERARY_PATH)}>{first}</a>
        <a href={ROI_PATH} className="nx-btn nx-ghost" onClick={go(ROI_PATH)}>Work out your return</a>
      </div>
    </aside>
  );
}
