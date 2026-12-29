/* =========================================================
   StartupStory story bodies: the Story editor's TipTap document
   ⇄ Portable Text (docs/CONTRACT.md §4). Pure, unit-tested
   (portableText.test.mjs); no TipTap import here.

   Portable Text the contract allows:
     blocks   style normal | h2 | h3 | blockquote
     marks    strong | em | link (markDef { _type: "link", href })
     custom   startupCard { startupSlug }   fundingTable { roundIds }
              featureCta {}                 pullQuote { text, attribution }
              image { asset: reference, alt }
   Anything else that arrives (a list item, a block type this panel
   doesn't know) is kept as it was: lists become plain paragraphs,
   unknown blocks travel through the editor untouched (ptUnknown).
   Keys are made from the position, so the same document always
   converts to the same JSON (no false "unsaved changes").
========================================================= */

export const SS_SANITY = { projectId: "jqlny6yt", dataset: "production" };
export const CUSTOM_BLOCKS = ["startupCard", "fundingTable", "featureCta", "pullQuote"];

/** A link a story may carry: http(s) or mailto only; "www.x.ca" gets https://. Anything else: "". */
export function sanitizeHref(raw) {
  const h = String(raw ?? "").trim();
  if (!h) return "";
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(h)) return h;
  const withScheme = /^www\./i.test(h) ? `https://${h}` : h;
  if (!/^https?:\/\//i.test(withScheme)) return "";
  try {
    const u = new URL(withScheme);
    return /^https?:$/.test(u.protocol) && u.hostname ? u.toString() : "";
  } catch { return ""; }
}

/** "image-<hash>-<w>x<h>-<ext>" → its CDN address in the StartupStory project, or "". */
export function imageUrlFromRef(ref, { projectId = SS_SANITY.projectId, dataset = SS_SANITY.dataset } = {}) {
  const m = /^image-([A-Za-z0-9]+)-(\d+x\d+)-([a-z0-9]+)$/.exec(String(ref || ""));
  return m ? `https://cdn.sanity.io/images/${projectId}/${dataset}/${m[1]}-${m[2]}.${m[3]}` : "";
}

const MARK_TO_PT = { bold: "strong", italic: "em" };
const MARK_FROM_PT = { strong: "bold", em: "italic" };
const clean = (s) => String(s ?? "");

/* ---------- TipTap → Portable Text ---------- */

function inlineToSpans(nodes, blockKey) {
  const spans = [];
  const markDefs = [];
  const linkKeys = new Map();
  const push = (text, marks) => {
    const last = spans[spans.length - 1];
    if (last && last.marks.join(",") === marks.join(",")) { last.text += text; return; }
    spans.push({ _type: "span", _key: "", text, marks });
  };
  for (const n of nodes || []) {
    if (n.type === "hardBreak") { push("\n", spans[spans.length - 1]?.marks || []); continue; }
    if (n.type !== "text" || !n.text) continue;
    const marks = [];
    for (const m of n.marks || []) {
      if (MARK_TO_PT[m.type]) { if (!marks.includes(MARK_TO_PT[m.type])) marks.push(MARK_TO_PT[m.type]); continue; }
      if (m.type === "link") {
        const href = sanitizeHref(m.attrs?.href);
        if (!href) continue;
        if (!linkKeys.has(href)) {
          const key = `${blockKey}l${linkKeys.size}`;
          linkKeys.set(href, key);
          markDefs.push({ _type: "link", _key: key, href });
        }
        marks.push(linkKeys.get(href));
      }
      // underline, strike, code…: not in the contract, dropped (the editor doesn't offer them).
    }
    push(n.text, marks);
  }
  spans.forEach((s, i) => { s._key = `${blockKey}s${i}`; });
  return { children: spans, markDefs };
}

const textOf = (node) => (node?.content || []).map((c) => (c.type === "text" ? c.text || "" : c.type === "hardBreak" ? "\n" : textOf(c))).join("");

/** TipTap JSON ({ type: "doc", content }) → Portable Text blocks. Empty paragraphs are left out. */
export function tiptapToPt(doc) {
  const out = [];
  const key = () => `b${out.length}`;
  const block = (style, inline) => {
    const k = key();
    const { children, markDefs } = inlineToSpans(inline, k);
    if (!children.some((s) => s.text.trim())) return;
    out.push({ _type: "block", _key: k, style, markDefs, children });
  };
  const walk = (nodes, inQuote = false) => {
    for (const n of nodes || []) {
      switch (n.type) {
        case "paragraph": block(inQuote ? "blockquote" : "normal", n.content); break;
        case "heading": block(inQuote ? "blockquote" : (n.attrs?.level || 2) >= 3 ? "h3" : "h2", n.content); break;
        case "blockquote": walk(n.content, true); break;
        case "bulletList": case "orderedList": case "listItem": walk(n.content, inQuote); break;
        case "startupCard": out.push({ _type: "startupCard", _key: key(), startupSlug: clean(n.attrs?.startupSlug).trim() }); break;
        case "fundingTable": out.push({ _type: "fundingTable", _key: key(), roundIds: (Array.isArray(n.attrs?.roundIds) ? n.attrs.roundIds : []).map((x) => String(x).trim()).filter(Boolean) }); break;
        case "featureCta": out.push({ _type: "featureCta", _key: key() }); break;
        case "pullQuote": {
          const text = clean(n.attrs?.text).trim();
          if (!text) break;
          const attribution = clean(n.attrs?.attribution).trim();
          out.push({ _type: "pullQuote", _key: key(), text, ...(attribution ? { attribution } : {}) });
          break;
        }
        case "ssImage": {
          const ref = clean(n.attrs?.assetId).trim();
          if (!ref) break;
          const alt = clean(n.attrs?.alt).trim();
          out.push({ _type: "image", _key: key(), asset: { _type: "reference", _ref: ref }, ...(alt ? { alt } : {}) });
          break;
        }
        case "ptUnknown": {
          const v = n.attrs?.value;
          if (v && typeof v === "object") out.push({ ...v, _key: v._key || key() });
          break;
        }
        default:
          if (Array.isArray(n.content)) walk(n.content, inQuote);
      }
    }
  };
  walk(doc?.content);
  return out;
}

/* ---------- Portable Text → TipTap ---------- */

function spansToInline(block) {
  const defs = new Map((block.markDefs || []).map((d) => [d._key, d]));
  const out = [];
  for (const s of block.children || []) {
    if (s?._type && s._type !== "span") continue;
    const marks = [];
    for (const m of s.marks || []) {
      if (MARK_FROM_PT[m]) marks.push({ type: MARK_FROM_PT[m] });
      else if (defs.get(m)?._type === "link") {
        const href = sanitizeHref(defs.get(m).href);
        if (href) marks.push({ type: "link", attrs: { href } });
      }
    }
    const parts = clean(s.text).split("\n");
    parts.forEach((p, i) => {
      if (i > 0) out.push({ type: "hardBreak" });
      if (p) out.push(marks.length ? { type: "text", text: p, marks } : { type: "text", text: p });
    });
  }
  return out;
}

const para = (inline, type = "paragraph", attrs) => ({ type, ...(attrs ? { attrs } : {}), ...(inline.length ? { content: inline } : {}) });

/** Portable Text blocks → TipTap JSON. Consecutive blockquote blocks become one quote. */
export function ptToTiptap(blocks) {
  const content = [];
  for (const b of Array.isArray(blocks) ? blocks : []) {
    if (!b || typeof b !== "object") continue;
    if (b._type === "block") {
      const inline = spansToInline(b);
      if (b.style === "h2" || b.style === "h3") content.push(para(inline, "heading", { level: b.style === "h3" ? 3 : 2 }));
      else if (b.style === "blockquote") {
        const last = content[content.length - 1];
        if (last?.type === "blockquote") last.content.push(para(inline));
        else content.push({ type: "blockquote", content: [para(inline)] });
      } else content.push(para(inline));
      continue;
    }
    switch (b._type) {
      case "startupCard": content.push({ type: "startupCard", attrs: { startupSlug: clean(b.startupSlug) } }); break;
      case "fundingTable": content.push({ type: "fundingTable", attrs: { roundIds: Array.isArray(b.roundIds) ? b.roundIds.map(String) : [] } }); break;
      case "featureCta": content.push({ type: "featureCta" }); break;
      case "pullQuote": content.push({ type: "pullQuote", attrs: { text: clean(b.text), attribution: clean(b.attribution) } }); break;
      case "image": {
        const ref = clean(b.asset?._ref || b.asset);
        content.push({ type: "ssImage", attrs: { assetId: ref, url: imageUrlFromRef(ref), alt: clean(b.alt) } });
        break;
      }
      default: content.push({ type: "ptUnknown", attrs: { value: b } });
    }
  }
  if (!content.length) content.push({ type: "paragraph" });
  return { type: "doc", content };
}

/** The body as plain text (headings and paragraphs, one per line): for word counts and quote checks. */
export function ptToPlain(blocks) {
  return (Array.isArray(blocks) ? blocks : [])
    .map((b) => (b?._type === "block" ? (b.children || []).map((s) => s.text || "").join("") : b?._type === "pullQuote" ? b.text || "" : ""))
    .filter(Boolean).join("\n");
}

export const wordCount = (text) => (String(text || "").match(/[\p{L}\p{N}’'-]+/gu) || []).length;

/** The TipTap document as plain text (used before it is converted). */
export const tiptapPlain = (doc) => textOf(doc);
