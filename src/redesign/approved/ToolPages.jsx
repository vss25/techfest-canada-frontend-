import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./siteLook.css";
import "./siteDark.css";
import "./newLook.css";
import "./toolPages.css";
import "./polish.css";
import { TopBar } from "./SiteBars";
import { PageHero } from "./NewLook";
import { CompanyInput, ITINERARY_PATH, ROI_PATH } from "./ItineraryBar";
import { CITY_EVENT, PAGE_PATH, cityPath } from "./liveShared";
import { findEvent, useEvents } from "../../lib/events";
import { seasonStops } from "../../lib/seasonRail";
import { toDesignSessions } from "../../data/approvedAgendas";
import { applySitePreviewTheme } from "../../lib/siteDarkPreview";
import { client } from "../../utils/sanity";
import useSeo from "../../hooks/useSeo";
import useFrench from "../../i18n/useFrench";
import { currentLang } from "../../i18n/lang";
import { fetchTicketTypes } from "../../lib/ticketsApi";
import { PILLAR_LABEL, buildItinerary, loadAsk, profileOf, saveAsk } from "../../lib/itinerary";
import { lookupCompany } from "../../lib/companyLookup";
import { ROI_DEFAULTS, calcRoi, count, dollars, startingPass, times } from "../../lib/roi";
import { placeOf, sellingRole } from "../../lib/prospects";
import { Report, SellerRoi } from "./SellerTools";

/* =========================================================
   The site's two tools (Dec 22 2026, the owner, after the team meeting):
     /my-itinerary     "I work at … as a …": one person's day at an event (src/lib/itinerary.js)
     /roi-calculator   what coming costs against what it could bring (src/lib/roi.js)
   Both are worked out in the visitor's browser: no AI model, no server call, nothing saved.
   They wear the site's dark look: header 1 (SiteBars.jsx), the page banner and the agenda
   table (NewLook.jsx). Their own styles are in toolPages.css. French: src/i18n/fr.json.
========================================================= */

const PHONE_QUERY = "(max-width: 820px)";
function usePhone() {
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia(PHONE_QUERY);
    const on = () => setPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

const CITY_ORDER = ["van", "mtl", "tob", "cgy", "ott"];
const monthOf = (when) => {
  const m = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/i.exec(String(when || ""));
  return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : "";
};
const act = (fn) => (e) => { if (e && e.preventDefault) e.preventDefault(); fn(e); };

/** The season's events by the site's short ids, and its stops in order with their dates. */
function useSeason() {
  const { events, loading } = useEvents();
  const byCity = useMemo(() => {
    const out = {};
    Object.entries(CITY_EVENT).forEach(([id, c]) => { out[id] = findEvent(events, c); });
    return out;
  }, [events]);
  const today = new Date().toISOString().slice(0, 10);
  const stops = useMemo(() => seasonStops(byCity, today).filter((x) => x.id !== "past").map((x) => ({ ...x, when: String(x.when || "").replace(" · Next", "") })), [byCity, today]);
  return { byCity, stops, loading };
}

/** The page around a tool: the dark look, header 1, the banner, a short footer. */
function Shell({ stops, label, title, line, children }) {
  const phone = usePhone();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => { applySitePreviewTheme(); }, [location.search]);
  useEffect(() => () => { document.documentElement.removeAttribute("data-site-theme"); }, []);
  useFrench(true);
  const go = (to) => () => { navigate(to); window.scrollTo(0, 0); };
  const cities = stops.filter((x) => x.id !== "tor")
    .map((x) => ({ id: x.id, name: x.name, short: String(x.name).replace(/ Briefing$/, ""), when: x.when, month: monthOf(x.when), href: cityPath(x.id), go: go(cityPath(x.id)) }))
    .sort((a, b) => CITY_ORDER.indexOf(a.id) - CITY_ORDER.indexOf(b.id));
  const ttfc = [["Plan my day", ITINERARY_PATH], ["ROI calculator", ROI_PATH], ["About us", PAGE_PATH.about], ["Newsroom", PAGE_PATH.news], ["Contact", PAGE_PATH.contact], ["Get the app", PAGE_PATH.app]]
    .map(([l, to]) => ({ label: l, go: go(to) }));
  return (
    <div className="ap-root nx-tool" style={{ fontFamily: "Poppins, system-ui, sans-serif", minHeight: "100vh", background: "var(--nl-bg)", color: "var(--nl-text)" }}>
      <TopBar phone={phone} ttfc={ttfc} isHome goHome={go("/")} here={null} cities={cities}
        flagship={{ id: "tor", href: cityPath("tor"), month: monthOf((stops.find((x) => x.id === "tor") || {}).when), go: go(cityPath("tor")) }}
        login={null} account={null} onTickets={null} />
      <main className="nx-page">
        <PageHero label={label} title={title} line={line} back="Home" onBack={go("/")} />
        {children}
      </main>
      <footer className="nx-tool-foot" data-dark="1"><div className="nx-wrap">
        <span>© 2026 The Tech Festival Canada</span>
        <nav aria-label="Footer">
          <a href="/" onClick={act(go("/"))}>Home</a>
          <a href={PAGE_PATH.contact} onClick={act(go(PAGE_PATH.contact))}>Contact</a>
          <a href="/privacy">Privacy</a>
        </nav>
      </div></footer>
    </div>
  );
}

/* ---------------------------------------------------------
   /my-itinerary
--------------------------------------------------------- */

const SESSION_QUERY = `*[_type == "session" && count(events) > 0 && !(_id in path("drafts.**"))]{ _id, title, day, time, endTime, type, format, pillar, isBreak, description, speakers, moderator, "eventIds": events[]._ref }`;

export function ItineraryPage() {
  const { byCity, stops, loading } = useSeason();
  const location = useLocation();
  const navigate = useNavigate();
  useSeo("Plan my day · The Tech Festival Canada", "Tell us where you work and what you do, and see the sessions of a 2027 City Briefing that fit your role.");

  // What the bar on another page handed over, else what this tab remembers.
  const handed = (location.state && location.state.ask) || (typeof window !== "undefined" ? loadAsk(window.sessionStorage) : null) || {};
  const [f, setF] = useState({ company: handed.company || "", role: handed.role || "" });
  const [city, setCity] = useState(handed.city || "");
  const [focus, setFocus] = useState([]);
  const [side, setSide] = useState("");   // "" = our guess, until the visitor chooses
  const [asked, setAsked] = useState(() => (handed.role || handed.company ? { company: handed.company || "", role: handed.role || "" } : null));

  const [all, setAll] = useState(null);
  useEffect(() => {
    let live = true;
    client.fetch(SESSION_QUERY).then((l) => { if (live) setAll(l || []); }).catch(() => { if (live) setAll([]); });
    return () => { live = false; };
  }, []);

  // Only events whose agenda is published can be planned.
  const ready = useMemo(() => stops.filter((x) => {
    const ev = byCity[x.id];
    return ev && (all || []).some((s) => (s.eventIds || []).includes(ev._id) && s.time && !s.isBreak);
  }), [stops, byCity, all]);
  const waiting = stops.filter((x) => !ready.some((r) => r.id === x.id));
  const cur = ready.find((x) => x.id === city) || ready[0] || null;
  const ev = cur ? byCity[cur.id] : null;

  // Where the company sits in the brochure's lists; a company that is not there is looked up in the public
  // directory (src/lib/companyLookup.js), which also says what sectors it works in.
  const place = cur && asked ? placeOf(asked.company, cur.id) : null;
  const [look, setLook] = useState({ q: "", list: [], at: 0 });
  const curId = cur ? cur.id : "";
  const askedCo = asked ? asked.company : "";
  useEffect(() => {
    if (!askedCo || !curId || placeOf(askedCo, curId)) return undefined;
    let live = true;
    lookupCompany(askedCo, { lang: currentLang() }).then((list) => { if (live) setLook({ q: askedCo, list, at: 0 }); });
    return () => { live = false; };
  }, [askedCo, curId]);
  const looked = !!asked && !place && look.q === asked.company;
  const found = looked ? look.list[look.at] || null : null;
  // The field the report starts from, until the visitor chooses one: the brochure's, else the lookup's.
  const own = useMemo(() => (place && place.pillar ? [place.pillar] : found ? found.pillars : []), [place, found]);

  const plan = useMemo(() => {
    if (!ev || !asked) return null;
    const mine0 = (all || []).filter((s) => (s.eventIds || []).includes(ev._id));
    const mine = focus.length ? focus : own;
    const made = buildItinerary(mine0, profileOf(asked.company, asked.role, mine));
    const rows = toDesignSessions(made.sessions.map((s) => ({ ...s, featured: s.pick, description: s.pick ? s.reason : "" })), ev._id)
      .map((r) => ({ ...r, canApply: false, who: r.who === "Speakers to be announced" ? "" : r.who }));
    return { ...made, rows };
  }, [ev, asked, all, focus, own]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    setAsked({ company: f.company.trim(), role: f.role.trim() });
    try { saveAsk(window.sessionStorage, { ...f, city: cur ? cur.id : "" }); } catch { /* storage off */ }
  };
  const toggle = (k) => setFocus(focus.includes(k) ? focus.filter((x) => x !== k) : [...focus, k]);
  const go = (to, state) => act(() => { navigate(to, state ? { state } : undefined); window.scrollTo(0, 0); });
  const busy = loading || all === null;

  // Selling to the room or buying from it: the company's place in the brochure's lists decides when it is
  // known, a selling job title next; the visitor can always switch. Sellers are who this page is mainly for.
  const guess = place && place.side === "buyer" && !sellingRole(asked && asked.role) ? "buyer" : "seller";
  const who = side || guess;
  // A technology company from the brochure brings its own field until the visitor chooses one.
  const pillars = focus.length || who !== "seller" ? focus : own;

  return (
    <Shell stops={stops} label="Plan my day" title="See who is in the room for you" line="Tell us where you work and what you do. We show the people worth meeting, the sessions to be in and the ways to take part.">
      <section className="nx-s"><div className="nx-wrap">
        <form className="nx-plan nx-plan-page" onSubmit={submit} aria-label="Plan my day">
          <label><span>I work at</span><CompanyInput value={f.company} onChange={set("company")} city={cur ? cur.id : ""} /></label>
          <label><span>as a</span><input type="text" name="job-title" autoComplete="organization-title" maxLength={120} placeholder="Job title" value={f.role} onChange={set("role")} translate="no" /></label>
          <label><span>Event</span>
            <select value={cur ? cur.id : ""} onChange={(e) => setCity(e.target.value)} disabled={!ready.length}>
              {ready.length ? ready.map((x) => <option key={x.id} value={x.id}>{`${x.name} · ${x.when}`}</option>) : <option value="">{busy ? "Loading" : "No agenda published yet"}</option>}
            </select>
          </label>
          <button type="submit" className="nx-btn nx-plan-go" disabled={!ready.length}>Show my report</button>
        </form>
        <div className="nx-tool-side">
          <span>I am coming to</span>
          <div className="nx-tabs" role="group" aria-label="Why you are coming">
            <button type="button" className={who === "seller" ? "on" : ""} aria-pressed={who === "seller"} onClick={() => setSide("seller")}>Meet buyers</button>
            <button type="button" className={who === "buyer" ? "on" : ""} aria-pressed={who === "buyer"} onClick={() => setSide("buyer")}>Find solutions</button>
          </div>
        </div>
        <p className="nx-tool-note">Worked out on this page. A company we do not know is looked up by name in Wikidata, a public directory. Nothing you type is saved.</p>

        {found ? (
          <div className="nx-found" aria-live="polite">
            <p><span>We found</span> <b translate="no">{found.name}</b>{found.about ? <span translate="no">{` · ${found.about}`}</span> : null}</p>
            {found.sectors.length || found.pillars.length ? (
              <ul aria-label="Sectors">
                <li className="t">Sectors</li>
                {found.sectors.map((x) => <li key={x} translate="no">{x}</li>)}
                {found.pillars.map((k) => <li key={k}>{PILLAR_LABEL[k]}</li>)}
              </ul>
            ) : null}
            {look.list.length > 1 ? (
              <div className="nx-found-alt">
                <span>Not the right company?</span>
                {look.list.map((c, i) => (i === look.at ? null : <button key={c.id} type="button" translate="no" onClick={() => { setLook({ ...look, at: i }); setFocus([]); }}>{c.about ? `${c.name} (${c.about})` : c.name}</button>))}
              </div>
            ) : null}
          </div>
        ) : null}
        {looked && !found && !busy ? <p className="nx-tool-note">We could not find that company in the public directory. Choose your field below to shape the report.</p> : null}

        {busy ? <div className="nx-tool-wait" aria-busy="true" /> : null}

        {!busy && plan ? <Report cur={cur} asked={asked} side={who} pillars={pillars} togglePillar={toggle} plan={plan} go={go} /> : null}

        {!busy && !plan && ready.length ? <p className="nx-tool-empty">Add your company and job title above to see your report.</p> : null}

        {!busy && waiting.length ? (
          <div className="nx-card nx-tool-soon">
            <h3>More agendas are on the way</h3>
            <p className="nx-muted">These events have not published their agenda yet. You can plan them here as soon as they do.</p>
            <ul>{waiting.map((x) => <li key={x.id}><b>{x.name}</b><span>{x.when}</span></li>)}</ul>
            <a href="/stay-updated" className="nx-more">Tell me when they are published</a>
          </div>
        ) : null}
      </div></section>
    </Shell>
  );
}

/* ---------------------------------------------------------
   /roi-calculator
--------------------------------------------------------- */

/* A count that may be a fraction, with the decimal comma in French ("3,2"). */
const shown = (n) => (currentLang() === "fr" ? count(n).replace(".", ",") : count(n));
function Num({ label, hint, k, v, on, prefix, suffix, step = 1 }) {
  return (
    <label className="nx-roi-f">
      <span>{label}</span>
      <span className="nx-roi-in">
        {prefix ? <i aria-hidden="true">{prefix}</i> : null}
        <input type="number" inputMode="decimal" min="0" step={step} value={v[k]} onChange={(e) => on(k, e.target.value)} />
        {suffix ? <i aria-hidden="true">{suffix}</i> : null}
      </span>
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function RoiPage() {
  const { byCity, stops } = useSeason();
  const navigate = useNavigate();
  const location = useLocation();
  useSeo("ROI calculator · The Tech Festival Canada", "See what a roundtable seat or a sponsorship at a City Briefing could bring your company, from your own numbers.");
  const [mode, setMode] = useState("sell");
  const go = (to, state) => act(() => { navigate(to, state ? { state } : undefined); window.scrollTo(0, 0); });
  return (
    <Shell stops={stops} label="ROI calculator" title="Work out your return" line="Choose your goals, put a value on a new customer and see what a day in the room could bring your company.">
      <section className="nx-s"><div className="nx-wrap">
        <div className="nx-tabs nx-roi-mode" role="group" aria-label="How you are taking part">
          <button type="button" className={mode === "sell" ? "on" : ""} aria-pressed={mode === "sell"} onClick={() => setMode("sell")}>Taking a seat or sponsoring</button>
          <button type="button" className={mode === "attend" ? "on" : ""} aria-pressed={mode === "attend"} onClick={() => setMode("attend")}>Attending</button>
        </div>
        {mode === "sell" ? <SellerRoi stops={stops} start={location.state} go={go} /> : <AttendRoi byCity={byCity} stops={stops} go={go} />}
      </div></section>
    </Shell>
  );
}

/** The delegate's calculator: a pass, travel and what the day could bring. Pass prices are the event's own. */
function AttendRoi({ byCity, stops, go }) {
  const [raw, setV] = useState({ ...ROI_DEFAULTS });
  const [city, setCity] = useState("");
  const [typesFor, setTypesFor] = useState({ key: "", list: null });
  const [passTouched, setPassTouched] = useState(false);
  const cur = stops.find((x) => x.id === city) || stops.find((x) => x.state === "next") || stops[0] || null;
  const evKey = cur && byCity[cur.id] ? byCity[cur.id].eventKey : "";

  // The event's real passes (the same ones its Tickets panel sells): the pass price starts at the cheapest,
  // until the visitor types their own.
  useEffect(() => {
    let live = true;
    if (evKey) fetchTicketTypes(evKey).then((list) => { if (live) setTypesFor({ key: evKey, list: list && list.length ? list : [] }); });
    return () => { live = false; };
  }, [evKey]);
  const types = typesFor.key === evKey ? typesFor.list : null;
  const v = useMemo(() => (passTouched ? raw : { ...raw, passPrice: startingPass(types) }), [raw, passTouched, types]);

  const on = (k, val) => { if (k === "passPrice") setPassTouched(true); setV((old) => ({ ...old, [k]: val })); };
  const r = useMemo(() => calcRoi(v), [v]);
  const next = { to: cur ? `${cityPath(cur.id)}/tickets` : "/tickets", label: "Get tickets", cls: "nx-buy" };

  return (
      <div className="nx-roi">
        <div className="nx-roi-form">
          <fieldset>
            <legend>Your team</legend>
            <label className="nx-roi-f"><span>Event</span>
              <select value={cur ? cur.id : ""} onChange={(e) => { setCity(e.target.value); setPassTouched(false); }}>
                {stops.map((x) => <option key={x.id} value={x.id}>{`${x.name} · ${x.when}`}</option>)}
              </select>
            </label>
            <Num label="People going" k="people" v={v} on={on} />
            <Num label="Useful conversations each" hint="Meetings, roundtables and introductions that matter to your business." k="meetings" v={v} on={on} />
          </fieldset>

          <fieldset>
            <legend>Your costs</legend>
            <Num label="Pass, per person" k="passPrice" v={v} on={on} prefix="$" />
            {types && types.length ? (
              <div className="nx-roi-pass" role="group" aria-label="Passes on sale">
                {types.filter((t) => t.priceCents > 0).map((t) => (
                  <button key={t.id || t.name} type="button" className={Number(v.passPrice) === t.priceCents / 100 ? "on" : ""} onClick={() => on("passPrice", t.priceCents / 100)}>
                    <span translate="no">{t.name}</span> <b>{dollars(t.priceCents / 100)}</b>
                  </button>
                ))}
              </div>
            ) : null}
            <Num label="Flights, per person" k="flights" v={v} on={on} prefix="$" step={10} />
            <Num label="Hotel, per night" k="hotelNight" v={v} on={on} prefix="$" step={10} />
            <Num label="Nights" k="nights" v={v} on={on} />
            <Num label="Meals and local travel, per day" k="mealsDay" v={v} on={on} prefix="$" step={10} />
            <Num label="Days away" k="days" v={v} on={on} />
          </fieldset>

          <fieldset>
            <legend>What it could bring</legend>
            <Num label="Value of one new customer" hint="First-year value. Your best estimate." k="dealValue" v={v} on={on} prefix="$" step={1000} />
            <Num label="Conversations that become a real opportunity" k="meetingToOpp" v={v} on={on} suffix="%" />
            <Num label="Opportunities you win" k="oppToWin" v={v} on={on} suffix="%" />
          </fieldset>
        </div>

        <aside className="nx-card nx-roi-out" aria-live="polite">
          <span className="nx-agt-eyebrow">Your estimate</span>
          <div className="nx-roi-big">
            <b>{r.ratio === null ? "–" : times(r.ratio)}</b>
            <span>Estimated revenue for every dollar spent</span>
          </div>
          <dl className="nx-roi-lines">
            {r.lines.map((l) => <div key={l.key}><dt>{l.label}</dt><dd>{dollars(l.amount)}</dd></div>)}
            <div className="nx-roi-sum"><dt>Total cost</dt><dd>{dollars(r.cost)}</dd></div>
          </dl>
          <dl className="nx-roi-lines">
            <div><dt>Useful conversations</dt><dd>{shown(r.conversations)}</dd></div>
            <div><dt>Opportunities</dt><dd>{shown(r.opportunities)}</dd></div>
            <div><dt>Estimated pipeline</dt><dd>{dollars(r.pipeline)}</dd></div>
            <div className="nx-roi-sum"><dt>Estimated revenue</dt><dd>{dollars(r.revenue)}</dd></div>
            {r.breakEvenDeals !== null ? <div><dt>New customers needed to cover the cost</dt><dd>{r.breakEvenDeals}</dd></div> : null}
            {r.costPerConversation !== null ? <div><dt>Cost per useful conversation</dt><dd>{dollars(r.costPerConversation)}</dd></div> : null}
          </dl>
          <p className="nx-tool-note">An estimate from the numbers on this page, not a promise. The starting figures are examples: change any of them to match your business. Nothing you enter is sent to us.</p>
          <div className="nx-tool-ctas">
            <a href={next.to} className={`nx-btn ${next.cls}`} onClick={go(next.to)}>{next.label}</a>
            <a href={ITINERARY_PATH} className="nx-btn nx-ghost" onClick={go(ITINERARY_PATH)}>Plan my day</a>
          </div>
        </aside>
      </div>
  );
}
