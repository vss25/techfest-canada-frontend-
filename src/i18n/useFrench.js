import { useEffect } from "react";
import { currentLang, frRules } from "./lang";

/* Applies French to the public website when it's chosen (see lang.js). Text nodes, the placeholder / aria-label /
   title / alt attributes and the page title are looked up in the dictionary (exact text, ignoring the spaces around
   it), else the rules (dates, prices…). React re-renders put English back; a MutationObserver translates again on
   the next frame. Each node remembers its English, so a translated node isn't translated twice. */
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"]);

export default function useFrench(on) {
  useEffect(() => {
    if (!on || typeof window === "undefined" || currentLang() !== "fr") return undefined;
    if (/^\/admin/.test(window.location.pathname)) return undefined;
    let dict = null;
    let stopped = false;
    let queued = false;
    const done = new WeakMap(); // node → the French we set (so we know when React has put English back)
    document.documentElement.lang = "fr-CA";

    const tr = (raw) => {
      const s = raw.replace(/\s+/g, " ").trim();
      if (!s || !/[A-Za-z]|\$\d/.test(s)) return null; // words, or a bare price ("$349" → "349 $")
      const hit = dict[s];
      const out = hit !== undefined ? hit : frRules(s);
      if (out === s) return null;
      const lead = raw.match(/^\s*/)[0], tail = raw.match(/\s*$/)[0];
      return lead + out + tail;
    };
    const doText = (n) => {
      const p = n.parentElement;
      if (!p || SKIP.has(p.tagName) || p.closest("[translate=no], .notranslate, svg")) return;
      if (done.get(n) === n.nodeValue) return;
      const fr = tr(n.nodeValue);
      if (fr !== null) { n.nodeValue = fr; done.set(n, fr); }
    };
    const doEl = (el) => {
      for (const a of ATTRS) {
        const v = el.getAttribute && el.getAttribute(a);
        if (!v || el.getAttribute(`data-fr-${a}`) === v) continue;
        const fr = tr(v);
        if (fr !== null) { el.setAttribute(a, fr); el.setAttribute(`data-fr-${a}`, fr); }
      }
    };
    const walk = (root) => {
      if (!root) return;
      if (root.nodeType === 3) { doText(root); return; }
      if (root.nodeType !== 1) return;
      if (root.closest && root.closest("[translate=no], .notranslate")) return;
      doEl(root);
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let n;
      while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
    };
    const title = () => { const fr = tr(document.title); if (fr !== null && fr !== document.title) document.title = fr; };
    const pending = new Set();
    const flush = () => {
      queued = false;
      if (stopped || !dict) return;
      const list = [...pending]; pending.clear();
      for (const n of list) if (n.isConnected) walk(n);
      title();
    };
    const queue = (n) => { pending.add(n); if (!queued) { queued = true; requestAnimationFrame(flush); } };
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "characterData") queue(m.target);
        else if (m.type === "attributes") queue(m.target);
        else m.addedNodes.forEach(queue);
      }
    });

    import("./fr.json").then((mod) => {
      if (stopped) return;
      dict = mod.default || mod;
      walk(document.body);
      title();
      mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      const head = document.querySelector("title");
      if (head) mo.observe(head, { subtree: true, childList: true, characterData: true });
    }).catch(() => { /* no dictionary: the page stays in English */ });

    return () => { stopped = true; mo.disconnect(); };
  }, [on]);
}
