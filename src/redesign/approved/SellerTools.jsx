import React, { useMemo, useState } from "react";
import { AgendaTable } from "./NewLook";
import { ITINERARY_PATH, ROI_PATH } from "./ItineraryBar";
import { cityPath, eventPagePath } from "./liveShared";
import { PILLARS, PILLAR_LABEL } from "../../lib/itinerary";
import { WAYS, audienceNote, hasAudience, matchScore, meetingProspects, prospectsFor, suppliersFor } from "../../lib/prospects";
import { GOALS, SELLER_DEFAULTS, budgetFor, calcSeller, recommend, tidy } from "../../lib/sellerRoi";
import { count, dollars, times } from "../../lib/roi";
import { shortTime } from "../../data/approvedAgendas";
import { currentLang } from "../../i18n/lang";

/* =========================================================
   The two tools, rebuilt around the seller (Dec 22 2026, the owner, after walking through another
   conference's itinerary and ROI tools: "This isn't good … primarily targeted towards seller to buy
   roundtable seat or sponsorship … don't show these numbers to the visitor").
     Report      what /my-itinerary shows once a company and a job title are in: a match, the reasons to
                 come, the buyers in the room (or, for a buyer, the technology companies), the sessions to
                 be in, and the ways to take part.
     SellerRoi   the four-step calculator on /roi-calculator: your company, your goals, your potential,
                 your results.
   Who is in the room comes from the brochures (src/lib/prospects.js); the return framework is
   src/lib/sellerRoi.js. No package price is shown or shipped: the enquiry form is where a visitor gets it.
========================================================= */

const shown = (n) => (currentLang() === "fr" ? count(n).replace(".", ",") : count(n));
const first = (list, n) => ({ head: list.slice(0, n), more: Math.max(0, list.length - n) });

const WHY = {
  seller: [
    ["The buyers are in the room", "An invitation-led audience of the people who own, run and fund the assets, not a trade-show crowd."],
    ["A seat at the table", "Closed-door roundtables under the Chatham House Rule, where buyers say what they actually need."],
    ["Meetings you choose", "Book one-to-one meetings in the event app with the people you came to meet."],
    ["The conversation carries on", "A private cocktail reception keeps the room together after the last session."],
  ],
  buyer: [
    ["See what is already working", "Case studies and roundtables on technology that is in use today, not on slides."],
    ["Speak freely", "Roundtables run under the Chatham House Rule, so the room says what it really thinks."],
    ["Meet the companies building it", "The technology companies in your field, in one room for one day."],
    ["Peers from your sector", "The people who own, run, fund and regulate the same systems you do."],
  ],
};

function Ring({ value }) {
  return (
    <div className="nx-rep-ring" style={{ "--p": value }} role="img" aria-label={`${value}% match`}>
      <b><span translate="no">{value}</span>%</b><small>Match</small>
    </div>
  );
}

function OrgGroup({ title, orgs, tag }) {
  const { head, more } = first(orgs, 6);
  return (
    <article className="nx-card nx-rep-grp">
      {tag ? <span className="nx-rep-tag">{tag}</span> : null}
      <h3>{title}</h3>
      <ul translate="no">{head.map((n) => <li key={n}>{n}</li>)}</ul>
      {more ? <p className="nx-rep-more"><span translate="no">{more}</span> <span>more</span></p> : null}
    </article>
  );
}

/** The report under the "I work at … as a …" form. plan = buildItinerary's result plus rows for the full table. */
export function Report({ cur, asked, side, pillars, togglePillar, plan, go }) {
  const [whole, setWhole] = useState(false);
  const seller = side === "seller";
  const known = hasAudience(cur.id);
  const found = useMemo(() => prospectsFor(cur.id, pillars), [cur.id, pillars]);
  const tech = useMemo(() => suppliersFor(cur.id, pillars), [cur.id, pillars]);
  const picks = plan.sessions.filter((s) => s.pick);
  const match = seller && known ? matchScore(found)
    : plan.matched ? Math.min(98, 70 + Math.round(28 * picks.reduce((n, s) => n + s.fit, 0) / Math.max(picks.length, 1))) : 0;
  const ask = eventPagePath(cur.id, "partner");
  const tickets = `${cityPath(cur.id)}/tickets`;

  return (
    <div className="nx-rep">
      <header className="nx-card nx-rep-top">
        {match ? <Ring value={match} /> : null}
        <div className="nx-rep-lead">
          <span className="nx-agt-eyebrow">{seller ? "Why you should be in the room" : "Why you should attend"}</span>
          <h2><span translate="no">{cur.name}</span></h2>
          <p className="nx-rep-when">{cur.when}</p>
          <p className="nx-rep-as">
            {asked.role ? <><span>As</span> <b translate="no">{asked.role}</b> </> : null}
            {asked.company ? <><span>at</span> <b translate="no">{asked.company}</b> </> : null}
          </p>
          <p>{seller
            ? "This briefing puts you in a small room with the people who buy what you sell. Below: who they are, the sessions to be in, and the ways to take part."
            : "This briefing is a day with the people solving the same problems you are. Below: the sessions picked for you and the technology companies worth meeting."}</p>
          <div className="nx-tool-ctas">
            {seller
              ? <a href={ask} className="nx-btn nx-solid" onClick={go(ask)}>Ask about a seat or sponsorship</a>
              : <a href={tickets} className="nx-btn nx-buy" onClick={go(tickets)}>Get tickets</a>}
            {seller ? <a href={ROI_PATH} className="nx-btn nx-ghost" onClick={go(ROI_PATH, { city: cur.id, pillars })}>Work out your return</a> : null}
            <button type="button" className="nx-btn nx-ghost" onClick={() => window.print()}>Save this report</button>
          </div>
        </div>
      </header>

      <section className="nx-rep-sec">
        <span className="nx-agt-eyebrow">{seller ? "What you sell" : "What you care about"}</span>
        <h2 className="nx-rep-h">{seller ? "Choose your field to sharpen the list" : "Choose your topics to sharpen the list"}</h2>
        <div className="nx-pform-pick" role="group" aria-label="Technology areas">
          {PILLARS.map((k) => <button key={k} type="button" className={pillars.includes(k) ? "on" : ""} aria-pressed={pillars.includes(k)} onClick={() => togglePillar(k)}>{PILLAR_LABEL[k]}</button>)}
        </div>
      </section>

      <section className="nx-rep-sec">
        <span className="nx-agt-eyebrow">Highlights</span>
        <h2 className="nx-rep-h">Four reasons to be there</h2>
        <div className="nx-rep-why">
          {WHY[seller ? "seller" : "buyer"].map(([t, l], i) => (
            <article key={t} className="nx-card"><i aria-hidden="true" translate="no">{i + 1}</i><h3>{t}</h3><p>{l}</p></article>
          ))}
        </div>
      </section>

      {seller && known && found.groups.length ? (
        <section className="nx-rep-sec">
          <span className="nx-agt-eyebrow">Your prospects</span>
          <h2 className="nx-rep-h">The buyers in the room for you</h2>
          <div className="nx-rep-grid">
            {found.groups.slice(0, 6).map((g, i) => <OrgGroup key={g.title} title={g.title} orgs={g.orgs} tag={i < 2 ? "Top fit" : ""} />)}
          </div>
          {found.people.length ? (
            <div className="nx-rep-people">
              <h3>The people you would sit with</h3>
              <ul>{found.people.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          ) : null}
          <p className="nx-tool-note">{audienceNote(cur.id)}</p>
        </section>
      ) : null}

      {!seller && known && tech.length ? (
        <section className="nx-rep-sec">
          <span className="nx-agt-eyebrow">Technology companies</span>
          <h2 className="nx-rep-h">The companies worth meeting</h2>
          <div className="nx-rep-grid">
            {tech.map((g) => <OrgGroup key={g.title} title={g.title} orgs={g.orgs} />)}
          </div>
          <p className="nx-tool-note">{audienceNote(cur.id)}</p>
        </section>
      ) : null}

      <section className="nx-rep-sec">
        <span className="nx-agt-eyebrow">Agenda</span>
        <h2 className="nx-rep-h">{seller ? "The sessions to be in" : "The sessions picked for you"}</h2>
        {picks.length ? (
          <ol className="nx-rep-ses">
            {picks.map((s) => (
              <li key={s._id || s.title} className="nx-card">
                <div className="nx-rep-ses-top">
                  <time>{shortTime(s.time)}</time>
                  <span className="nx-rep-tag"><span translate="no">{Math.round(60 + 40 * s.fit)}</span>% <span>match</span></span>
                </div>
                <h3>{s.title}</h3>
                <p>{seller && s.pillar && pillars.includes(s.pillar) ? "A session in your field: the buyers you want to meet will be in it." : s.reason}</p>
                {s.pillar && PILLAR_LABEL[s.pillar] ? <small>{PILLAR_LABEL[s.pillar]}</small> : null}
              </li>
            ))}
          </ol>
        ) : <p className="nx-tool-key nx-tool-miss">We could not place that role yet. Choose a field above and we will pick the sessions for you.</p>}
        <button type="button" className="nx-more nx-rep-all" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? "Hide the full day" : "See the full day"}</button>
        {whole ? <AgendaTable sessions={plan.rows} /> : null}
      </section>

      {seller ? (
        <section className="nx-rep-sec">
          <span className="nx-agt-eyebrow">Take part</span>
          <h2 className="nx-rep-h">Four ways to be in the room</h2>
          <div className="nx-rep-why nx-rep-ways">
            {WAYS.map((w, i) => (
              <article key={w.id} className="nx-card">{i === 0 ? <span className="nx-rep-tag">Start here</span> : null}<h3>{w.name}</h3><p>{w.line}</p></article>
            ))}
          </div>
          <div className="nx-tool-ctas">
            <a href={ask} className="nx-btn nx-solid" onClick={go(ask)}>Get the details</a>
            <a href={ROI_PATH} className="nx-btn nx-ghost" onClick={go(ROI_PATH, { city: cur.id, pillars })}>Work out your return</a>
          </div>
        </section>
      ) : (
        <div className="nx-tool-ctas">
          <a href={tickets} className="nx-btn nx-buy" onClick={go(tickets)}>Get tickets</a>
          <a href={`${cityPath(cur.id)}/agenda`} className="nx-btn nx-ghost" onClick={go(`${cityPath(cur.id)}/agenda`)}>See the full agenda</a>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   The seller's calculator: one page, your numbers beside your estimate (Dec 22 2026, the owner: "minimum
   budget at 3500 … number of meetings scale as the budget increases … an explanation on how it works …
   less cluttered, minimalistic, compressed so it's visible in one page … optimize for mobile users").
   On a phone the two halves are two tabs, so each fits a screen.
--------------------------------------------------------- */

const VALUES = [10000, 50000, 100000, 500000, 1000000];
const short = (n) => (n >= 1000000 ? `$${n / 1000000}M` : `$${n / 1000}K`);
const whole = (n) => String(Math.round(n));

function Field({ label, hint, children }) {
  return <label className="nx-roi-f"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}
function Slide({ k, v, on, min, max, step = 1, show }) {
  const n = Math.max(min, Math.min(max, Number(v[k]) || min));
  return <span className="nx-wiz-range"><input type="range" min={min} max={max} step={step} value={n} onChange={(e) => on(k)(e.target.value)} /><b translate="no">{show ? show(n) : n}</b></span>;
}
/* One line of "How we worked it out": words on the left, the number they lead to on the right. */
function How({ sum = false, n, children }) {
  return <li className={sum ? "sum" : ""}><span>{children}</span><b translate="no">{n}</b></li>;
}

export function SellerRoi({ stops, start, go }) {
  const [pane, setPane] = useState("in");   // phones show one half at a time
  const [city, setCity] = useState((start && start.city) || "");
  const [pillars, setPillars] = useState((start && start.pillars) || []);
  const [goals, setGoals] = useState(["customers"]);
  const [v, setV] = useState({ ...SELLER_DEFAULTS });
  const [copied, setCopied] = useState(false);
  const cur = stops.find((x) => x.id === city) || stops.find((x) => x.state === "next") || stops[0] || null;
  const on = (k) => (val) => setV((old) => ({ ...old, [k]: val }));
  const flip = (list, set) => (k) => set(list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);

  const found = useMemo(() => (cur ? prospectsFor(cur.id, pillars) : { groups: [], total: 0, people: [] }), [cur, pillars]);
  const fit = found.total ? found.groups.length / found.total : 0.6;
  // The Flagship Event's meetings come from the sponsorship sheet; a City Briefing's from the room (sellerRoi.js).
  const kind = cur && cur.id === "tor" ? "flagship" : "city";
  const flagship = kind === "flagship";
  const range = budgetFor(kind);
  const r = useMemo(() => calcSeller(v, fit, kind), [v, fit, kind]);
  const best = WAYS.find((w) => w.id === recommend(goals));
  const ask = cur ? eventPagePath(cur.id, "partner") : "/sponsor";
  // Whole people, so the three parts add up to the total the page shows.
  const total = Math.round(r.conversations), table = Math.round(r.table), booked = Math.min(total - table, Math.round(r.booked)), reached = total - table - booked - r.arranged;
  const t = tidy(v, kind);
  // Who those meetings could be with: as many names as meetings, between three and eight (prospects.js).
  const meet = useMemo(() => (cur ? meetingProspects(cur.id, pillars, Math.max(3, Math.min(8, booked + r.arranged))) : []), [cur, pillars, booked, r.arranged]);

  const copy = () => {
    const lines = [
      `${cur ? cur.name : "The City Briefing"} (${cur ? cur.when : ""})`,
      ...(flagship ? [] : [`Way of taking part: ${best.name}`]),
      `Budget: ${dollars(r.budget)}`,
      `Buyer conversations: about ${total}`,
      `Estimated pipeline: ${dollars(r.pipeline)}`,
      `Estimated revenue: ${dollars(r.revenue)} (${times(r.ratio)} the budget)`,
      "An estimate from our own numbers on thetechfestival.com, not a promise.",
    ];
    try { navigator.clipboard.writeText(lines.join("\n")).then(() => setCopied(true)); } catch { /* no clipboard: nothing to copy to */ }
  };
  const show = (to) => () => { setPane(to); try { document.querySelector(".nx-calc").scrollIntoView({ block: "start" }); } catch { /* not drawn yet */ } };

  return (
    <div className="nx-calc" data-pane={pane}>
      <div className="nx-tabs nx-calc-tabs" role="group" aria-label="Calculator">
        <button type="button" className={pane === "in" ? "on" : ""} aria-pressed={pane === "in"} onClick={show("in")}>Your numbers</button>
        <button type="button" className={pane === "out" ? "on" : ""} aria-pressed={pane === "out"} onClick={show("out")}>Your estimate</button>
      </div>

      <div className="nx-card nx-calc-in">
        <Field label="Event">
          <select value={cur ? cur.id : ""} onChange={(e) => setCity(e.target.value)}>
            {stops.map((x) => <option key={x.id} value={x.id}>{`${x.name} · ${x.when}`}</option>)}
          </select>
        </Field>
        <div className="nx-roi-f"><span>What you sell</span>
          <div className="nx-calc-pick" role="group" aria-label="Technology areas">
            {PILLARS.map((k) => <button key={k} type="button" className={pillars.includes(k) ? "on" : ""} aria-pressed={pillars.includes(k)} onClick={() => flip(pillars, setPillars)(k)}>{PILLAR_LABEL[k]}</button>)}
          </div>
        </div>
        <div className="nx-roi-f"><span>What do you want from the day?</span>
          <div className="nx-calc-pick" role="group" aria-label="Goals">
            {GOALS.map((g) => <button key={g.id} type="button" className={goals.includes(g.id) ? "on" : ""} aria-pressed={goals.includes(g.id)} onClick={() => flip(goals, setGoals)(g.id)}>{g.label}</button>)}
          </div>
        </div>
        <div className="nx-calc-two">
          <Field label="People from your team"><Slide k="people" v={v} on={on} min={1} max={10} /></Field>
          <Field label="Meetings each books"><Slide k="booked" v={v} on={on} min={0} max={15} /></Field>
        </div>
        <div className="nx-roi-f"><span>Value of one new customer</span>
          <div className="nx-calc-val">
            <span className="nx-roi-in"><i aria-hidden="true">$</i><input type="number" inputMode="decimal" min="0" step="1000" aria-label="Value of one new customer" value={v.dealValue} onChange={(e) => on("dealValue")(e.target.value)} /></span>
            <div className="nx-calc-pick" role="group" aria-label="Common values">
              {VALUES.map((n) => <button key={n} type="button" className={Number(v.dealValue) === n ? "on" : ""} onClick={() => on("dealValue")(n)}>{short(n)}</button>)}
            </div>
          </div>
        </div>
        <details className="nx-wiz-more">
          <summary>Assumptions you can change</summary>
          <div className="nx-calc-two">
            <Field label="Conversations that become a real opportunity"><Slide k="toOpp" v={v} on={on} min={1} max={100} show={(n) => `${n}%`} /></Field>
            <Field label="Opportunities you win"><Slide k="toWin" v={v} on={on} min={1} max={100} show={(n) => `${n}%`} /></Field>
          </div>
        </details>
        <button type="button" className="nx-btn nx-solid nx-calc-go" onClick={show("out")}>See my estimate</button>
      </div>

      <div className="nx-card nx-calc-out" aria-live="polite">
        {flagship
          ? <p className="nx-calc-best"><b>Sponsoring the Flagship Event</b></p>
          : <p className="nx-calc-best"><span>Best fit for your goals:</span> <b>{best.name}</b></p>}
        <Field label="Your budget" hint={flagship ? "A bigger budget brings more one-to-one meetings arranged for you." : "A bigger budget puts you in front of more of the room."}>
          <Slide k="budget" v={v} on={on} min={range.min} max={range.max} step={range.step} show={dollars} />
        </Field>
        <div className="nx-wiz-nums">
          <div><b translate="no">{total}</b><span>Buyer conversations</span></div>
          <div><b translate="no">{dollars(r.pipeline)}</b><span>Estimated pipeline</span></div>
          <div><b translate="no">{dollars(r.revenue)}</b><span>Estimated revenue</span></div>
          <div><b translate="no">{times(r.ratio)}</b><span>Revenue for every dollar of your budget</span></div>
        </div>
        <h3>How we worked it out</h3>
        <ol className="nx-calc-how">
          {flagship ? <How n={r.arranged}>One-to-one meetings arranged for you</How> : <How n={table}>Buyers at your roundtable</How>}
          <How n={`+ ${booked}`}>One-to-one meetings your team books</How>
          {flagship ? null : <How n={`+ ${reached}`}>More buyers your budget puts you in front of</How>}
          <How sum n={total}>Buyer conversations</How>
          <How n={shown(r.opportunities)}><span translate="no">{whole(t.toOpp)}%</span> <span>become real opportunities</span></How>
          <How sum n={dollars(r.pipeline)}><span>Pipeline, each worth</span> <span translate="no">{dollars(t.dealValue)}</span></How>
          <How sum n={dollars(r.revenue)}><span>Revenue, when you win</span> <span translate="no">{whole(t.toWin)}%</span></How>
          <How n={times(r.ratio)}><span>Divided by your budget of</span> <span translate="no">{dollars(r.budget)}</span></How>
        </ol>
        {meet.length ? (
          <>
            <h3>Who you could meet</h3>
            <ul className="nx-calc-meet" translate="no">{meet.map((m) => <li key={m.name} title={m.group}>{m.name}</li>)}</ul>
            <p className="nx-tool-note">{audienceNote(cur.id)}</p>
          </>
        ) : null}
        <p className="nx-tool-note">An estimate from your numbers and the size of the room, not a promise. Nothing you enter is sent to us or saved.</p>
        <div className="nx-tool-ctas">
          <a href={ask} className="nx-btn nx-solid" onClick={go(ask)}>Get the package details</a>
          <a href={ITINERARY_PATH} className="nx-btn nx-ghost" onClick={go(ITINERARY_PATH)}>See who is in the room</a>
        </div>
        <p className="nx-calc-links">
          <button type="button" onClick={copy}>{copied ? "Copied" : "Copy this summary"}</button>
          <button type="button" onClick={() => window.print()}>Print or save</button>
        </p>
      </div>
    </div>
  );
}
