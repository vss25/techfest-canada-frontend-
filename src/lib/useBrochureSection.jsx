import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import BrochureSection from "./BrochureSection";

/* Puts the Brochure section (BrochureSection.jsx) on an event page that has a brochure, before its Partners section
   (else before the footer): the approved design has no slot for it, so it gets its own place in the page, the way
   the Exhibit section's staff version does (useExhibitSection.jsx). Nothing runs for events without a brochure. */
const PDF_RX = /^https:\/\/cdn\.sanity\.io\/files\/021qtoci\/production\/[A-Za-z0-9_-]{8,128}\.pdf$/;
const HOST = "data-brochure-host";

export const hasBrochure = (ev) => !!(ev && ev.eventKey && PDF_RX.test(String(ev.brochurePdf || "")));

export default function useBrochureSection(ev, phone, routeKey) {
  const [host, setHost] = useState(null);
  const on = hasBrochure(ev);
  useEffect(() => {
    if (!on) return undefined;
    const attach = () => {
      const main = document.querySelector(".ap-root main") || document.querySelector(".ap-root");
      if (!main) return;
      let el = main.querySelector(`[${HOST}]`);
      const anchor = document.getElementById(phone ? "m-partners" : "ev-partners") || main.querySelector("footer");
      if (!el) { el = document.createElement("div"); el.setAttribute(HOST, ""); }
      if (anchor && anchor.parentNode && el.nextSibling !== anchor) anchor.parentNode.insertBefore(el, anchor);
      else if (!el.isConnected) main.appendChild(el);
      setHost((h) => (h === el ? h : el));
    };
    const first = requestAnimationFrame(attach);
    const mo = new MutationObserver(() => { const el = document.querySelector(`[${HOST}]`); if (!el || !el.isConnected) attach(); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(first);
      mo.disconnect();
      document.querySelectorAll(`[${HOST}]`).forEach((n) => n.remove());
      setHost(null);
    };
  }, [on, phone, routeKey]);
  if (!on || !host) return null;
  return createPortal(<BrochureSection ev={ev} phone={phone} />, host);
}
