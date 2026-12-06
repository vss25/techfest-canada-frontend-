import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { exhibitPlan } from "./exhibitSection";
import { Desktop, OWN, Phone } from "./ExhibitSectionView";

/* Puts Admin › Event pages › Exhibit section on the event page (see exhibitSection.js).
   - Nothing set: nothing runs; the design shows exactly as built.
   - Switched off: the section (computer #ev-exhibit, phone #m-exhibit) is hidden.
   - Own words, links or floor plan: the design's content inside the section is hidden and the same layout is drawn
     with staff's version (same styles as the approved board, so it still matches pixel for pixel). A link with no
     address of its own clicks the design's hidden link, so it still goes where it always went. */
const STYLE_ID = "ttfc-exhibit-css";
const IDS = ["ev-exhibit", "m-exhibit"];

function setCss(css) {
  let el = document.getElementById(STYLE_ID);
  if (!css) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("style"); el.id = STYLE_ID; document.head.appendChild(el); }
  if (el.textContent !== css) el.textContent = css;
}

/** Returns the portals to render (or null). `ev`: the event page's Sanity document; null off event pages. */
export default function useExhibitSection(ev, city, routeKey) {
  const plan = exhibitPlan(ev, city);
  const [hosts, setHosts] = useState([]);
  const mode = plan.mode;

  useEffect(() => {
    if (mode === "hidden") { setCss(`#${IDS.join(",#")}{display:none!important}`); return () => setCss(""); }
    if (mode !== "own") return undefined;
    setCss(IDS.map((id) => `#${id}>:not([${OWN}]){display:none!important}`).join(""));
    // The sections are drawn by the page after this runs: find them, and again whenever the page redraws.
    const attach = () => {
      const found = [];
      for (const id of IDS) {
        const section = document.getElementById(id);
        if (!section) continue;
        let host = section.querySelector(`:scope > [${OWN}]`);
        if (!host) { host = document.createElement("div"); host.setAttribute(OWN, id); if (id === "m-exhibit") host.style.display = "contents"; section.appendChild(host); }
        found.push({ id, host, section });
      }
      setHosts((prev) => (prev.length === found.length && prev.every((p, i) => p.host === found[i].host) ? prev : found));
    };
    const first = requestAnimationFrame(attach);
    const mo = new MutationObserver(attach);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(first);
      mo.disconnect();
      setCss("");
      document.querySelectorAll(`[${OWN}]`).forEach((n) => n.remove());
      setHosts([]);
    };
  }, [mode, routeKey]);

  if (mode !== "own" || !hosts.length) return null;
  return hosts.map(({ id, host, section }) => createPortal(
    id === "m-exhibit" ? <Phone plan={plan} section={section} /> : <Desktop plan={plan} section={section} />, host, id));
}
