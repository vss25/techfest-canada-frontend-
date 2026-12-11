import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BrochureForm } from "./BrochureSection";
import { hasBrochure } from "./useBrochureSection";
import { urlFor } from "../utils/sanity";

/* The event brochure pop-up (Dec 9 2026, the owner: "download brochure should be on (a) secondary nav on desktop that
   opens a pop-up asking for details before downloading (b) towards the end of this block text with right sized CTA…
   This should also be pop-up asking for details"). Only for an event with a brochure uploaded (Admin › Event pages ›
   Brochure). Two buttons open it: one at the right end of the event's menu bar (desktop; the approved design's bar is
   generated, so the button is placed into it here), and BrochureCta under the "Why come" text (desktop and phone).
   The form is the Brochure section's own (BrochureSection.jsx); `source` tells the server which button was used
   ("nav" | "why"), so the sales email and Admin › Brochure downloads say where each request came from. */

const OPEN = "ttfc:brochure-open";
const HOST = "data-brochure-nav";

export const openBrochure = (source) => window.dispatchEvent(new CustomEvent(OPEN, { detail: { source } }));

const Icon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8m0 0L4.8 6.8M8 10l3.2-3.2M3 13h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The brochure's cover at thumbnail size ("" when none was uploaded). */
export const brochureThumb = (ev) => (ev && ev.brochureCover && ev.brochureCover.asset ? urlFor(ev.brochureCover).width(144).auto("format").url() : "");

/** The button under the "Why come" text, with the brochure's cover beside it when there is one
    (Dec 10 2026, the owner: "add a small thumbnail next to download CTA"). The cover opens the pop-up too. */
export function BrochureCta({ source = "why", cover = "" }) {
  return (
    <div className={`nx-bro-cta${cover ? " nx-bro-cta-pic" : ""}`}>
      {cover ? (
        <button type="button" className="nx-bro-thumb" onClick={() => openBrochure(source)} aria-label="Download the brochure" tabIndex={-1}>
          <img src={cover} alt="" width="48" height="68" loading="lazy" decoding="async" />
        </button>
      ) : null}
      <button type="button" className="nx-btn nx-ghost nx-sm" onClick={() => openBrochure(source)}><Icon /> Download the brochure</button>
    </div>
  );
}

export default function useBrochureDialog(ev, phone, routeKey) {
  const on = hasBrochure(ev);
  const [source, setSource] = useState("");
  const [navHost, setNavHost] = useState(null);

  // Any button on the page opens it.
  useEffect(() => {
    if (!on) return undefined;
    const open = (e) => setSource((e.detail && e.detail.source) || "why");
    window.addEventListener(OPEN, open);
    return () => { window.removeEventListener(OPEN, open); setSource(""); };
  }, [on, routeKey]);

  // Escape closes it, and the page behind doesn't scroll while it's open.
  useEffect(() => {
    if (!source) return undefined;
    const key = (e) => { if (e.key === "Escape") setSource(""); };
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = was; window.removeEventListener("keydown", key); };
  }, [source]);

  // Desktop: a place for the button at the right end of the event's menu bar.
  useEffect(() => {
    if (!on || phone) return undefined;
    const attach = () => {
      const nav = document.querySelector('.ap-root header.nl-head2 nav[aria-label="Main"]');
      if (!nav || !nav.parentNode) return;
      let el = nav.parentNode.querySelector(`[${HOST}]`);
      if (!el) { el = document.createElement("span"); el.setAttribute(HOST, ""); nav.parentNode.insertBefore(el, nav.nextSibling); }   // right after the menu: the bar hides its last child
      setNavHost((h) => (h === el ? h : el));
    };
    const first = requestAnimationFrame(attach);
    const mo = new MutationObserver(() => { const el = document.querySelector(`[${HOST}]`); if (!el || !el.isConnected) attach(); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(first);
      mo.disconnect();
      document.querySelectorAll(`[${HOST}]`).forEach((n) => n.remove());
      setNavHost(null);
    };
  }, [on, phone, routeKey]);

  if (!on) return null;
  const root = typeof document !== "undefined" ? document.querySelector(".ap-root") : null;
  const city = String(ev.city || "").trim();
  const name = String(ev.name || "").trim();
  const title = String(ev.brochureTitle || "").trim() || `${city || name} brochure`;
  return (
    <>
      {navHost ? createPortal(
        <button type="button" className="nx-bro-navbtn" onClick={() => openBrochure("nav")}><Icon /> Download brochure</button>, navHost) : null}
      {source && root ? createPortal(
        <div className={`nx-bro-modal${phone ? " phone" : ""}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => { if (e.target === e.currentTarget) setSource(""); }}>
          <div className="nx-bro-sheet nx-pform nx-bro">
            <button type="button" className="nx-bro-x" aria-label="Close" onClick={() => setSource("")}>×</button>
            <span className="nx-label"><i className="nl-dot" aria-hidden="true" />{name}</span>
            <h2 className="nx-bro-mh">Get the <em>{title.replace(/ brochure$/i, "")}</em> brochure</h2>
            <p className="nx-bro-mp">Tell us where to send it. We email the PDF{ev.brochurePages ? ` (${ev.brochurePages} pages)` : ""}, and you can download it right away.</p>
            <BrochureForm key={source} ev={ev} source={source} />
          </div>
        </div>, root) : null}
    </>
  );
}
