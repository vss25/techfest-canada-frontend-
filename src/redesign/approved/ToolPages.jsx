import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./siteLook.css";
import "./siteDark.css";
import "./newLook.css";
import "./toolPages.css";
import { TopBar } from "./SiteBars";
import { AgendaTable, PageHero } from "./NewLook";
import { ITINERARY_PATH, ROI_PATH } from "./ItineraryBar";
import { CITY_EVENT, PAGE_PATH, cityPath, eventPagePath } from "./liveShared";
import { findEvent, useEvents } from "../../lib/events";
import { seasonStops } from "../../lib/seasonRail";
import { toDesignSessions } from "../../data/approvedAgendas";
import { applySitePreviewTheme } from "../../lib/siteDarkPreview";
import { client } from "../../utils/sanity";
import useSeo from "../../hooks/useSeo";
import useFrench from "../../i18n/useFrench";
import { currentLang } from "../../i18n/lang";
import { fetchTicketTypes } from "../../lib/ticketsApi";
import { PILLARS, PILLAR_LABEL, buildItinerary, loadAsk, profileOf, saveAsk } from "../../lib/itinerary";
import { KINDS, ROI_DEFAULTS, calcRoi, count, dollars, startingPass, times } from "../../lib/roi";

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

  const plan = useMemo(() => {
    if (!ev || !asked) return null;
    const own = (all || []).filter((s) => (s.eventIds || []).includes(ev._id));
    const made = buildItinerary(own, profileOf(asked.company, asked.role, focus));
    const rows = toDesignSessions(made.sessions.map((s) => ({ ...s, featured: s.pick, description: s.pick ? s.reason : "" })), ev._id)
      .map((r) => ({ ...r, canApply: false, who: r.who === "Speakers to be announced" ? "" : r.who }));
    return { ...made, rows };
  }, [ev, asked, all, focus]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    setAsked({ company: f.company.trim(), role: f.role.trim() });
    try { saveAsk(window.sessionStorage, { ...f, city: cur ? cur.id : "" }); } catch { /* storage off */ }
  };
  const toggle = (k) => setFocus(focus.includes(k) ? focus.filter((x) => x !== k) : [...focus, k]);
  const go = (to) => act(() => { navigate(to); window.scrollTo(0, 0); });
  const busy = loading || all === null;

  return (
    <Shell stops={stops} label="Plan my day" title="Your day, built around your role" line="Tell us where you work and what you do. We mark the sessions that fit and choose between the ones that run at the same time.">
      <section className="nx-s"><div className="nx-wrap">
        <form className="nx-plan nx-plan-page" onSubmit={submit} aria-label="Plan my day">
          <label><span>I work at</span><input type="text" name="organization" autoComplete="organization" maxLength={120} placeholder="Company or organisation" value={f.company} onChange={set("company")} translate="no" /></label>
          <label><span>as a</span><input type="text" name="job-title" autoComplete="organization-title" maxLength={120} placeholder="Job title" value={f.role} onChange={set("role")} translate="no" /></label>
          <label><span>Event</span>
            <select value={cur ? cur.id : ""} onChange={(e) => setCity(e.target.value)} disabled={!ready.length}>
              {ready.length ? ready.map((x) => <option key={x.id} value={x.id}>{`${x.name} · ${x.when}`}</option>) : <option value="">{busy ? "Loading" : "No agenda published yet"}</option>}
            </select>
          </label>
          <button type="submit" className="nx-btn nx-plan-go" disabled={!ready.length}>Build my day</button>
        </form>
        <p className="nx-tool-note">Worked out on this page. What you type is not sent to us or saved.</p>

        {busy ? <div className="nx-tool-wait" aria-busy="true" /> : null}

        {!busy && plan ? (
          <div className="nx-tool-out">
            <div className="nx-agt-top">
              <div>
                <span className="nx-agt-eyebrow">{cur.name}</span>
                <h2 className="nx-agt-title">Your day</h2>
              </div>
              <span className="nx-agt-date">{cur.when}</span>
            </div>
            {asked.role || asked.company ? (
              <p className="nx-tool-for">
                <span>Planned for</span> <b translate="no">{[asked.role, asked.company].filter(Boolean).join(" · ")}</b>
              </p>
            ) : null}
            <div className="nx-tool-focus">
              <span>Add the topics you care about most</span>
              <div className="nx-pform-pick" role="group" aria-label="Topics">
                {PILLARS.map((k) => <button key={k} type="button" className={focus.includes(k) ? "on" : ""} aria-pressed={focus.includes(k)} onClick={() => toggle(k)}>{PILLAR_LABEL[k]}</button>)}
              </div>
            </div>
            {plan.matched
              ? <p className="nx-tool-key"><i aria-hidden="true" />Highlighted sessions are the ones picked for you.</p>
              : <p className="nx-tool-key nx-tool-miss">We could not place that role yet, so this is the whole day. Choose the topics you care about above and we will mark the sessions for you.</p>}
            <AgendaTable sessions={plan.rows} />
            {plan.dropped ? <p className="nx-tool-note">Where sessions run at the same time, we kept the one closest to you. The full agenda has all of them.</p> : null}
            <div className="nx-tool-ctas">
              <a href={`${cityPath(cur.id)}/tickets`} className="nx-btn nx-buy" onClick={go(`${cityPath(cur.id)}/tickets`)}>Get tickets</a>
              <a href={`${cityPath(cur.id)}/agenda`} className="nx-btn nx-ghost" onClick={go(`${cityPath(cur.id)}/agenda`)}>See the full agenda</a>
              <a href={ROI_PATH} className="nx-btn nx-ghost" onClick={go(ROI_PATH)}>Work out your return</a>
            </div>
          </div>
        ) : null}

        {!busy && !plan && ready.length ? <p className="nx-tool-empty">Add your company and job title above to see your day.</p> : null}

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
const KIND_LABEL = { attend: "Attending", exhibit: "Exhibiting", sponsor: "Sponsoring" };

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
  useSeo("ROI calculator · The Tech Festival Canada", "Put your own numbers in and see what attending, exhibiting or sponsoring could cost and bring back.");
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
  const go = (to) => act(() => { navigate(to); window.scrollTo(0, 0); });
  const next = v.kind === "attend" ? { to: cur ? `${cityPath(cur.id)}/tickets` : "/tickets", label: "Get tickets", cls: "nx-buy" }
    : v.kind === "exhibit" ? { to: cur ? eventPagePath(cur.id, "exhibit") : PAGE_PATH.exhibit, label: "Ask about exhibiting", cls: "nx-solid" }
    : { to: cur ? eventPagePath(cur.id, "partner") : PAGE_PATH.partner, label: "Ask about sponsoring", cls: "nx-solid" };

  return (
    <Shell stops={stops} label="ROI calculator" title="Work out your return" line="Put in your own numbers and see what coming could cost and what it could bring back.">
      <section className="nx-s"><div className="nx-wrap nx-roi">
        <div className="nx-roi-form">
          <div className="nx-tabs" role="group" aria-label="How you are taking part">
            {KINDS.map((k) => <button key={k} type="button" aria-pressed={v.kind === k} className={v.kind === k ? "on" : ""} onClick={() => on("kind", k)}>{KIND_LABEL[k]}</button>)}
          </div>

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
            {v.kind !== "attend" ? <Num label="Booth or sponsorship package" hint="The price our team quoted you." k="packagePrice" v={v} on={on} prefix="$" step={100} /> : null}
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
      </div></section>
    </Shell>
  );
}
