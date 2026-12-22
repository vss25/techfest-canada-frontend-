import React, { useMemo, useState } from "react";
import { AgendaTable } from "./NewLook";
import { ITINERARY_PATH, ROI_PATH } from "./ItineraryBar";
import { cityPath, eventPagePath } from "./liveShared";
import { PILLARS, PILLAR_LABEL } from "../../lib/itinerary";
import { WAYS, audienceNote, hasAudience, matchScore, prospectsFor, suppliersFor } from "../../lib/prospects";
import { GOALS, SELLER_DEFAULTS, calcSeller, recommend } from "../../lib/sellerRoi";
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
   The seller's calculator
--------------------------------------------------------- */

const STEPS = ["Your company", "Your goals", "Your potential", "Your results"];
const VALUES = [10000, 50000, 100000, 500000, 1000000];
const short = (n) => (n >= 1000000 ? `$${n / 1000000}M` : `$${n / 1000}K`);

function Field({ label, hint, children }) {
  return <label className="nx-roi-f"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>;
}
function Money({ value, onChange, step = 1000 }) {
  return <span className="nx-roi-in"><i aria-hidden="true">$</i><input type="number" inputMode="decimal" min="0" step={step} value={value} onChange={(e) => onChange(e.target.value)} /></span>;
}

export function SellerRoi({ stops, start, go }) {
  const [step, setStep] = useState(0);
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
  const way = recommend(goals);
  const r = useMemo(() => calcSeller(v, way, fit), [v, way, fit]);
  const best = WAYS.find((w) => w.id === way);
  const ask = cur ? eventPagePath(cur.id, "partner") : "/sponsor";

  const copy = () => {
    const lines = [
      `${cur ? cur.name : "The City Briefing"} (${cur ? cur.when : ""})`,
      `Way of taking part: ${best.name}`,
      `Buyer conversations: about ${count(r.conversations)}`,
      `Estimated pipeline: ${dollars(r.pipeline)}`,
      `Estimated revenue: ${dollars(r.revenue)}`,
      "An estimate from our own numbers on thetechfestival.com, not a promise.",
    ];
    try { navigator.clipboard.writeText(lines.join("\n")).then(() => setCopied(true)); } catch { /* no clipboard: nothing to copy to */ }
  };

  return (
    <div className="nx-wiz">
      <ol className="nx-wiz-steps">
        {STEPS.map((s, i) => (
          <li key={s}><button type="button" className={i === step ? "on" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}><i translate="no">{i + 1}</i><span>{s}</span></button></li>
        ))}
      </ol>

      <div className="nx-card nx-wiz-card">
        {step === 0 ? (
          <>
            <h2>Who is coming, and what do you sell?</h2>
            <p className="nx-muted">Choose the event and your field. We use it to count the buyers in the room for you.</p>
            <Field label="Event">
              <select value={cur ? cur.id : ""} onChange={(e) => setCity(e.target.value)}>
                {stops.map((x) => <option key={x.id} value={x.id}>{`${x.name} · ${x.when}`}</option>)}
              </select>
            </Field>
            <div className="nx-roi-f"><span>What you sell</span>
              <div className="nx-pform-pick" role="group" aria-label="Technology areas">
                {PILLARS.map((k) => <button key={k} type="button" className={pillars.includes(k) ? "on" : ""} aria-pressed={pillars.includes(k)} onClick={() => flip(pillars, setPillars)(k)}>{PILLAR_LABEL[k]}</button>)}
              </div>
            </div>
            <Field label="People from your team">
              <span className="nx-roi-in"><input type="number" inputMode="numeric" min="1" max="20" value={v.people} onChange={(e) => on("people")(e.target.value)} /></span>
            </Field>
            <Field label="One-to-one meetings each person plans to book" hint="Booked in the event app, on top of the roundtable.">
              <span className="nx-wiz-range"><input type="range" min="0" max="15" value={Number(v.booked) || 0} onChange={(e) => on("booked")(e.target.value)} /><b translate="no">{Number(v.booked) || 0}</b></span>
            </Field>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <h2>What do you want from the day?</h2>
            <p className="nx-muted">Choose all that apply. We suggest the way of taking part that fits.</p>
            <div className="nx-wiz-goals" role="group" aria-label="Goals">
              {GOALS.map((g) => (
                <button key={g.id} type="button" className={goals.includes(g.id) ? "on" : ""} aria-pressed={goals.includes(g.id)} onClick={() => flip(goals, setGoals)(g.id)}>{g.label}</button>
              ))}
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <h2>Put a value on a new customer</h2>
            <p className="nx-muted">First-year value of one new customer. Your best estimate.</p>
            <Field label="Value of one new customer"><Money value={v.dealValue} onChange={on("dealValue")} /></Field>
            <div className="nx-roi-pass" role="group" aria-label="Common values">
              {VALUES.map((n) => <button key={n} type="button" className={Number(v.dealValue) === n ? "on" : ""} onClick={() => on("dealValue")(n)}>{short(n)}</button>)}
            </div>
            <details className="nx-wiz-more">
              <summary>Assumptions you can change</summary>
              <p className="nx-tool-note">Planning figures, not measured results. Change them to match your business.</p>
              <Field label="Conversations that become a real opportunity">
                <span className="nx-roi-in"><input type="number" min="0" max="100" value={v.toOpp} onChange={(e) => on("toOpp")(e.target.value)} /><i aria-hidden="true">%</i></span>
              </Field>
              <Field label="Opportunities you win">
                <span className="nx-roi-in"><input type="number" min="0" max="100" value={v.toWin} onChange={(e) => on("toWin")(e.target.value)} /><i aria-hidden="true">%</i></span>
              </Field>
              <Field label="Your budget for the day" hint="Optional. Add your own figure to see a return multiple. Our team sends package details on request.">
                <Money value={v.budget} onChange={on("budget")} step={500} />
              </Field>
            </details>
          </>
        ) : null}

        {step === 3 ? (
          <div aria-live="polite">
            <span className="nx-agt-eyebrow">Your estimate</span>
            <h2><span>Best fit for your goals:</span> {best.name}</h2>
            <p className="nx-muted">{best.line}</p>
            <div className="nx-wiz-nums">
              <div><b>{shown(r.conversations)}</b><span>Buyer conversations</span></div>
              <div><b>{dollars(r.pipeline)}</b><span>Estimated pipeline</span></div>
              <div><b>{dollars(r.revenue)}</b><span>Estimated revenue</span></div>
              {r.ratio !== null ? <div><b>{times(r.ratio)}</b><span>Revenue for every dollar of your budget</span></div> : null}
            </div>
            <h3>How the four ways compare</h3>
            <ul className="nx-wiz-bars">
              {r.ways.map((w) => {
                const info = WAYS.find((x) => x.id === w.id);
                return (
                  <li key={w.id} className={w.id === way ? "on" : ""}>
                    <span>{info.name}</span>
                    <i aria-hidden="true"><em style={{ width: `${Math.round(w.share * 100)}%` }} /></i>
                    <b>{dollars(w.pipeline)}</b>
                  </li>
                );
              })}
            </ul>
            <p className="nx-tool-note">Estimated pipeline for each way of taking part, from the numbers you entered.</p>
            {found.groups.length ? (
              <>
                <h3>The buyers in the room for you</h3>
                <ul className="nx-wiz-chips">{found.groups.slice(0, 6).map((g) => <li key={g.title}>{g.title}</li>)}</ul>
              </>
            ) : null}
            <p className="nx-tool-note">An estimate from the numbers on this page, not a promise. Nothing you enter is sent to us or saved.</p>
            <div className="nx-tool-ctas">
              <a href={ask} className="nx-btn nx-solid" onClick={go(ask)}>Get the package details</a>
              <a href={ITINERARY_PATH} className="nx-btn nx-ghost" onClick={go(ITINERARY_PATH)}>See who is in the room</a>
              <button type="button" className="nx-btn nx-ghost" onClick={copy}>{copied ? "Copied" : "Copy this summary"}</button>
              <button type="button" className="nx-btn nx-ghost" onClick={() => window.print()}>Print or save</button>
            </div>
          </div>
        ) : null}

        <div className="nx-wiz-nav">
          {step > 0 ? <button type="button" className="nx-more" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 3 ? <button type="button" className="nx-btn nx-solid" onClick={() => setStep(step + 1)}>{step === 2 ? "See my results" : "Continue"}</button> : null}
        </div>
      </div>
    </div>
  );
}
