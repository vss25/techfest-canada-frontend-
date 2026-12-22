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
