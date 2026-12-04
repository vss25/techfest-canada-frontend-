import { currentLang, setLang } from "../../i18n/lang";
import React, { useEffect, useRef, useState } from "react";

/* The two headers (Nov 27 2026, the owner: "Two headers. Header 1 - City Briefings (along with Cities) and
   Flagship Event. Header 2 - Agenda, Speakers, Partners, More for each city... awards for flagship. Home Page
   should only have header 1").

   TopBar is header 1, on every page: the logo (Home), the five City Briefings by name, and the Flagship Event. EventBar is header 2 on a phone (on a computer the board's own header row is header 2, see
   .nl-head2 in newLook.css). Styles: newLook.css (.nl-top*, .nl-sub*). */

const act = (fn) => (e) => { if (e && e.preventDefault) e.preventDefault(); if (fn) fn(e); };

/* Who is signed in (Dec 3 2026, the owner: "The top bar on mobile will get busy when I have sign in functionality
   available... I like the current header as such"). Nothing is added to the bar: once a person is signed in, the
   phone's "More" becomes a circle with their initials, in the same slot, and the menu it opens starts with their
   account. A computer does the same (see the More menu in TopBar).
   The token is the website's own (localStorage "token"); the name comes from the account API, asked for only when
   there is a token. null = signed out. */
/* Initials for the circle: the first letter of the first and last word of the name (whole characters, so an
   accented or non-Latin letter or an emoji is never cut in half; a word's leading punctuation is passed over),
   else the first letter of the email. */
const firstChar = (w) => { const chars = Array.from(String(w || "")); return chars.find((c) => /[\p{L}\p{N}]/u.test(c)) || chars[0] || ""; };
const initialsOf = (u) => {
  const words = String((u && u.name) || "").trim().split(/\s+/).filter(Boolean);
  if (words.length) return (firstChar(words[0]) + (words.length > 1 ? firstChar(words[words.length - 1]) : "")).toUpperCase();
  return firstChar(String((u && u.email) || "").trim()).toUpperCase();
};
/* The account the API answered with, tidied; null when the answer names nobody (an empty or error-shaped body). */
const accountOf = (me) => {
  const u = me && typeof me === "object" ? (me.user && typeof me.user === "object" ? me.user : me) : null;
  if (!u) return null;
  const name = typeof u.name === "string" ? u.name.replace(/\s+/g, " ").trim() : "";
  const email = typeof u.email === "string" ? u.email.trim() : "";
  if (!name && !email && !u.id && !u._id) return null;
  return { ...u, name, email };
};
const readToken = () => { try { return localStorage.getItem("token") || ""; } catch { return ""; } };
function useAccount() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    let live = true;
    let turn = 0; // only the newest request may change the bar (a slow answer must not undo a sign-out)
    const load = async (e) => {
      const mine = ++turn;
      const token = readToken();
      if (!token) { setUser(null); return; }
      const name = e && e.detail && typeof e.detail.name === "string" ? e.detail.name.trim() : "";
      if (name) setUser((u) => u || { name, email: "" });
      try {
        const { API } = await import("../../utils/api");
        const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (!live || mine !== turn || readToken() !== token) return;
        // Only "this sign-in is no good" signs the bar out; a server hiccup leaves it as it is.
        if (res.status === 401 || res.status === 403) { setUser(null); return; }
        if (!res.ok) return;
        const me = accountOf(await res.json());
        if (!live || mine !== turn || readToken() !== token) return;
        setUser(me);
      } catch { /* offline, or not an answer: the bar stays as it is */ }
    };
    // Another tab signed in or out.
    const stored = (e) => { if (!e.key || e.key === "token") load(); };
    load();
    window.addEventListener("authStateChanged", load);
    window.addEventListener("authChanged", load);
    window.addEventListener("storage", stored);
    return () => { live = false; window.removeEventListener("authStateChanged", load); window.removeEventListener("authChanged", load); window.removeEventListener("storage", stored); };
  }, []);
  const signOut = () => {
    try { localStorage.removeItem("token"); } catch { /* nothing to clear */ }
    setUser(null);
    window.dispatchEvent(new CustomEvent("authStateChanged", { detail: { token: null } }));
    window.dispatchEvent(new Event("authChanged"));
  };
  return [user, signOut];
}

/* One of header 1's menus: its button, and the list that opens under it (closes on a tap away or Escape). */
function Drop({ cls = "", label, button, children }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const pick = (fn) => act((e) => { setOpen(false); if (fn) fn(e); });
  return (
    <div className="nl-top-drop" ref={box}>
      <button type="button" className={`nl-top-item ${cls}`} aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        {button}
        <svg className={`nl-top-caret${open ? " up" : ""}`} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open ? <div className="nl-top-menu nl-top-menu-r" role="menu" aria-label={label}>{children(pick)}</div> : null}
    </div>
  );
}

export function TopBar({ phone, cities = [], flagship, goHome, isHome, here, login, account, onTickets, ttfc = [] }) {
  // The owner, later the same day: "name all the cities on the header both mobile and desktop instead of a drop
  // down". On a phone the row of names scrolls sideways beside the logo, and the current event is scrolled into view.
  const row = useRef(null);
  const [user, signOut] = useAccount();
  const who = user ? (
    <span className="nl-top-who">
      {user.name ? <b translate="no">{user.name}</b> : <b>Signed in</b>}
      {user.email ? <small translate="no">{user.email}</small> : null}
    </span>
  ) : null;
  const avatar = user ? <span className="nl-top-av" translate="no" aria-hidden="true">{initialsOf(user) || "•"}</span> : null;
  const siteLinks = (pick) => ttfc.map((l) => <a key={l.label} href="#" role="menuitem" onClick={pick(l.go)}>{l.label}</a>);
  const outLink = (pick) => <a href="#" role="menuitem" className="nl-top-out" onClick={pick(signOut)}>Sign out</a>;
  // The More menu (About us, Newsroom, Contact, Get the app; Website review, Nov 30 2026: it was called "TTFC"): the
  // site's own links, so they live in header 1. Once a person is signed in it is also the account menu, on a phone
  // and on a computer: the circle with their initials takes More's slot, so the header is no wider signed in than
  // signed out (Dec 3 2026, the owner: "UX issue"; a separate "My TTFC" item pushed the event names under FR and
  // More at every computer width). Signed out, a phone offers Log in at its top (while the site offers Log in at
  // all, see noLogin in newLookVals.jsx).
  const menu = ttfc.length || user ? (
    <Drop cls={`nl-top-ttfc${user ? " nl-top-me" : ""}`} label={user ? "Your account and more: about us, newsroom, contact, app" : "More: about us, newsroom, contact, app"} button={user ? avatar : "More"}>
      {(pick) => (
        <>
          {who}
          {phone && !user && login ? <a href="#" role="menuitem" className="nl-top-in-link" onClick={pick(login)}>Log in</a> : null}
          {siteLinks(pick)}
          {user ? outLink(pick) : null}
        </>
      )}
    </Drop>
  ) : null;
  useEffect(() => {
    const el = row.current;
    const on = el && el.querySelector(".on");
    if (on && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, on.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft - 28);
  }, [here]);
  // English / French (Nov 30 2026, the owner: "translate the entire website in French"). translate="no": this label
  // always shows the other language's name.
  const fr = currentLang() === "fr";
  const langBtn = (
    <button type="button" className="nl-top-lang" translate="no" lang={fr ? "en" : "fr"} onClick={() => setLang(fr ? "en" : "fr")}
      aria-label={fr ? "Switch to English" : "Passer au français"} title={fr ? "English" : "Français"}>
      {fr ? "EN" : "FR"}
    </button>
  );
  return (
    <div className={`nl-top${phone ? " nl-top-phone" : ""}${isHome ? " is-home" : ""}`} data-dark="1">
      <div className="nl-top-in">
        <a href="/" className="nl-top-logo" onClick={act(goHome)} aria-label="TTFC home"><img src="/ttfc-logo-header.png" alt="The Tech Festival Canada" /></a>
        <nav className="nl-top-nav" aria-label="Events" ref={row}>
          <span className="nl-top-group">City Briefings</span>
          {cities.map((c) => (
            <a key={c.id} href={c.href || "#"} className={`nl-top-item${c.id === here ? " on" : ""}`} aria-current={c.id === here ? "page" : undefined} onClick={act(c.go)} title={`${c.name} City Briefing · ${c.when}`}><span className="nl-top-nm">{c.short || c.name}</span>{c.month ? <span className="nl-top-mo">{c.month}</span> : null}</a>
          ))}
          <i className="nl-top-sep" aria-hidden="true" />
          {flagship ? (
            <a href={flagship.href || "#"} className={`nl-top-item nl-top-flag${here === flagship.id ? " on" : ""}`} aria-current={here === flagship.id ? "page" : undefined} onClick={act(flagship.go)}><span className="nl-top-nm">Flagship Event - Toronto</span>{flagship.month ? <span className="nl-top-mo">{flagship.month}</span> : null}</a>
          ) : null}
        </nav>
        {phone ? <div className="nl-top-side nl-top-side-phone">{langBtn}{menu}</div> : (
          <div className="nl-top-side">
            {langBtn}
            {menu}
            {account || (user || !login ? null : <a href="#" className="nl-top-login" onClick={act(login)}>Log in</a>)}
            {onTickets ? <button type="button" className="nx-btn nx-buy nl-top-buy" onClick={onTickets}>Tickets</button> : null}
          </div>
        )}
      </div>
    </div>
  );
}

/** Header 2 on a phone: the event's own links in one row that scrolls sideways. links = [{ label, go, on }]. */
export function EventBar({ label, links = [], onMore }) {
  return (
    <nav className="nl-sub" aria-label={label ? `${label}: sections` : "Event sections"} data-dark="1">
      {label ? <span className="nl-sub-name">{label}</span> : null}
      {links.map((l) => <a key={l.label} href="#" className={l.on ? "on" : ""} onClick={act(l.go)}>{l.label}</a>)}
      {onMore ? <a href="#" onClick={act(onMore)}>More</a> : null}
    </nav>
  );
}

const INTERESTS = ["Sponsor", "Exhibit", "Speak"];

/** The partnership form (Home and the Sponsor page): it captures the lead, and sales sends the packages after.
    onSend(fields, interests) sends it (the same route as an event page's enquiry). */
export function PartnerForm({ onSend, id = "partner-form", title, lead, button = "Send me the packages", note, initial = ["Sponsor"], ghost = "TTFC" }) {
  const [f, setF] = useState({ name: "", email: "", company: "", message: "" });
  const [picked, setPicked] = useState(initial);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (k) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);
  const submit = (e) => {
    e.preventDefault();
    if (!f.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) { setErr("Add your name and a work email so we can reply."); return; }
    setErr("");
    onSend({ ...f, name: f.name.trim(), email: f.email.trim() }, picked.length ? picked : initial);
  };
  return (
    <section className="nx-s nx-pform" id={id} aria-label={typeof title === "string" ? title : "Partner with TTFC"}><div className="nx-wrap">
      <div className="nx-head">
        <span className="nx-ghost-word" aria-hidden="true">{ghost}</span>
        <div>
          <h2 className="nx-h2">{title || <>Partner with <em>TTFC</em></>}</h2>
          <p className="nx-lead">{lead || "Sponsor, exhibit or speak across the 2027 season. Leave your details and we'll send you the partnership packages."}</p>
        </div>
      </div>
      <form className="nx-pform-box" onSubmit={submit} noValidate>
        <div className="nx-pform-pick" role="group" aria-label="I want to">
          {INTERESTS.map((k) => <button key={k} type="button" className={picked.includes(k) ? "on" : ""} aria-pressed={picked.includes(k)} onClick={() => toggle(k)}>{k}</button>)}
        </div>
        <div className="nx-pform-grid">
          <label>Full name<input type="text" name="name" autoComplete="name" value={f.name} onChange={set("name")} required /></label>
          <label>Work email<input type="email" name="email" autoComplete="email" value={f.email} onChange={set("email")} required /></label>
          <label>Company<input type="text" name="company" autoComplete="organization" value={f.company} onChange={set("company")} /></label>
          <label className="wide">What are you looking for? (optional)<textarea name="message" rows={3} value={f.message} onChange={set("message")} /></label>
        </div>
        {err ? <p className="nx-pform-err" role="alert">{err}</p> : null}
        <div className="nx-pform-foot">
          <button type="submit" className="nx-btn nx-buy">{button}</button>
          <span>{note || "Goes to sales@thetechfestival.com. We reply within two working days."}</span>
        </div>
      </form>
    </div></section>
  );
}
