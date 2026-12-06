import { useEffect } from "react";
import { currentLang, frRules } from "./lang";
import { API } from "../utils/api";

/* Applies French to the public website when it's chosen (see lang.js). Text nodes, the placeholder / aria-label /
   title / alt attributes and the page title are looked up in the dictionary (exact text, ignoring the spaces around
   it), else the rules (dates, prices…). React re-renders put English back; a MutationObserver translates again on
   the next frame. Each node remembers its English, so a translated node isn't translated twice. */
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"]);

/* Automatic French (Dec 6 2026): text the dictionary doesn't know is sent to the server, which translates it once
   (POST /api/translate) and saves it for everyone. The answers are also kept in this browser (AUTO_KEY), so a
   returning visitor doesn't ask again. Only text the dictionary and the rules left in English is asked for. */
const AUTO_KEY = "ttfc.fr.auto.v1";
const AUTO_MAX = 1500;  // texts kept in this browser
const BATCH = 40;       // texts per request (the server's limit)
const worthAsking = (s) => s.length >= 2 && s.length <= 1500 && /[A-Za-z]{2}/.test(s)
  && !/^(https?:\/\/|www\.)\S+$/i.test(s) && !/^\S+@\S+\.\S+$/.test(s);
function loadAuto() {
  try { const v = JSON.parse(localStorage.getItem(AUTO_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
function saveAuto(auto) {
  try {
    const keys = Object.keys(auto);
    const keep = keys.length > AUTO_MAX ? Object.fromEntries(keys.slice(-AUTO_MAX).map((k) => [k, auto[k]])) : auto;
    localStorage.setItem(AUTO_KEY, JSON.stringify(keep));
  } catch { /* storage full or blocked: the server still has them */ }
}

export default function useFrench(on) {
  useEffect(() => {
    if (!on || typeof window === "undefined" || currentLang() !== "fr") return undefined;
    if (/^\/admin/.test(window.location.pathname)) return undefined;
    let dict = null;
    let stopped = false;
    let queued = false;
    const auto = loadAuto();      // English → French the server translated
    const asked = new Set();      // asked for on this page load (never twice)
    const want = new Set();       // waiting to be asked for
    let askTimer = null;
    const done = new WeakMap(); // node → the French we set (so we know when React has put English back)
    document.documentElement.lang = "fr-CA";

    const tr = (raw) => {
      const s = raw.replace(/\s+/g, " ").trim();
      if (!s || !/[A-Za-z]|\$\d/.test(s)) return null; // words, or a bare price ("$349" → "349 $")
      const hit = dict[s] !== undefined ? dict[s] : auto[s];
      const out = hit !== undefined ? hit : frRules(s);
      if (out === s) {
        if (hit === undefined && !asked.has(s) && worthAsking(s)) { want.add(s); scheduleAsk(); }
        return null;
      }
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
    // Ask the server for what's waiting, a moment after the page settles, in batches.
    const scheduleAsk = () => { if (!askTimer && !stopped) askTimer = setTimeout(ask, 250); };
    const ask = () => {
      askTimer = null;
      if (stopped || !want.size) return;
      const texts = [...want].slice(0, BATCH);
      texts.forEach((t) => { want.delete(t); asked.add(t); });
      if (want.size) scheduleAsk();
      fetch(`${API}/translate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: "fr", texts }) })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const got = data && data.translations && typeof data.translations === "object" ? data.translations : {};
          let any = false;
          // Kept even when it's the same as the English (a name, a brand), so it isn't asked for again.
          for (const [en, fr] of Object.entries(got)) if (typeof fr === "string" && fr) { auto[en] = fr; any = true; }
          if (!any || stopped) return;
          saveAuto(auto);
          walk(document.body);
          title();
        })
        .catch(() => { /* offline or the server is busy: that text stays in English */ });
    };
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

    return () => { stopped = true; clearTimeout(askTimer); mo.disconnect(); };
  }, [on]);
}
