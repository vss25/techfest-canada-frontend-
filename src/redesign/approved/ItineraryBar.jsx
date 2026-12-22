import React, { useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { saveAsk } from "../../lib/itinerary";
import { namesFor, suggest } from "../../lib/orgSuggest";
import "./toolPages.css";

export const ITINERARY_PATH = "/my-itinerary";
export const ROI_PATH = "/roi-calculator";

/* The company box. As the visitor types it offers up to eight names from the event's published "Who's invited"
   list (src/lib/orgSuggest.js); any other company can still be typed. city = "van", "mtl", …; none = every list. */
export function CompanyInput({ value, onChange, city = "" }) {
  const id = useId();
  const names = useMemo(() => suggest(namesFor(city), value), [city, value]);
  return (
    <>
      <input type="text" name="organization" autoComplete="off" list={id} maxLength={120} placeholder="Company or organisation" value={value} onChange={onChange} translate="no" />
      <datalist id={id} translate="no">{names.map((n) => <option key={n} value={n} />)}</datalist>
    </>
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
   kind "sell": the Sponsor and Exhibit pages; kind "buy": under the passes in the Tickets panel (slim). */
export function ToolsBand({ kind = "sell", city = "", slim = false }) {
  const navigate = useNavigate();
  const go = (to) => (e) => {
    e.preventDefault();
    if (to === ITINERARY_PATH && city) { try { saveAsk(window.sessionStorage, { company: "", role: "", city }); } catch { /* storage off */ } }
    navigate(to, { state: city ? { city } : undefined });
    window.scrollTo(0, 0);
  };
  const sell = kind === "sell";
  return (
    <aside className={`nx-card nx-tools-band${slim ? " nx-tools-slim" : ""}`} data-dark="1" aria-label={sell ? "Is it worth it for your company?" : "Not sure yet?"}>
      <div>
        <span className="nx-agt-eyebrow">{sell ? "Before you decide" : "Not sure yet?"}</span>
        <h3>{sell ? "See who you would meet, and what it could bring" : "See your day and what it could bring"}</h3>
        <p>{sell
          ? "Tell us what you sell. We show the buyers in the room for you and an estimate of the pipeline a seat or a sponsorship could open."
          : "Tell us where you work and what you do. We pick the sessions for you and estimate what the day could return."}</p>
      </div>
      <div className="nx-tool-ctas">
        <a href={ITINERARY_PATH} className="nx-btn nx-solid" onClick={go(ITINERARY_PATH)}>{sell ? "See who is in the room" : "Plan my day"}</a>
        <a href={ROI_PATH} className="nx-btn nx-ghost" onClick={go(ROI_PATH)}>Work out your return</a>
      </div>
    </aside>
  );
}
