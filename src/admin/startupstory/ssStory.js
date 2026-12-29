/* =========================================================
   A StartupStory story (Sanity type `story`, docs/CONTRACT.md §4)
   as the Story editor's form, and back. Pure, unit-tested
   (ssStory.test.mjs). References (section, author) travel as
   document ids; the content proxy turns them into references.
   placementTypeKey and sponsorName are set by the server when a
   placement goes live: shown, never sent.
========================================================= */
import { imageUrlFromRef, ptToTiptap, tiptapToPt } from "./portableText.js";

const s = (v) => (v === null || v === undefined ? "" : String(v));
const refId = (v) => s(v && typeof v === "object" ? v._ref || v._id : v);
const slugOf = (v) => s(v && typeof v === "object" ? v.current : v);
/** A body as the editor will hand it back (keys by position), so loading a story never counts as a change. */
export const normalBody = (blocks) => tiptapToPt(ptToTiptap(blocks));
export const FR_DEFAULT = "none";

export function storyForm(doc) {
  const d = doc || {};
  const heroRef = s(d.heroImage?.asset?._ref || d.heroImage?.asset);
  const fr = d.fr || {};
  return {
    title: s(d.title), slug: slugOf(d.slug), dek: s(d.dek),
    heroImage: heroRef, heroUrl: s(d.heroImageUrl) || imageUrlFromRef(heroRef), heroAlt: s(d.heroImage?.alt),
    body: normalBody(d.body),
    section: refId(d.section), author: refId(d.author),
    pillar: s(d.pillar), sector: s(d.sector), city: s(d.city),
    startupSlugs: Array.isArray(d.startupSlugs) ? d.startupSlugs.map(String).filter(Boolean) : [],
    publishedAt: s(d.publishedAt),
    seoTitle: s(d.seoTitle), seoDescription: s(d.seoDescription), socialText: s(d.socialText), inDailyStory: !!d.inDailyStory,
    fr: { title: s(fr.title), dek: s(fr.dek), body: normalBody(fr.body), status: ["none", "auto", "reviewed"].includes(fr.status) ? fr.status : FR_DEFAULT },
  };
}

const orNull = (v) => { const t = typeof v === "string" ? v.trim() : v; return t === "" || t === undefined ? null : t; };

/** The body of a save (POST / PATCH /cms-ss/story, always saved as unsent work). Empty fields are sent as null (cleared). */
export function storyBody(f) {
  return {
    title: f.title.trim(), slug: orNull(f.slug), dek: orNull(f.dek),
    heroImage: f.heroImage ? { asset: f.heroImage, ...(f.heroAlt.trim() ? { alt: f.heroAlt.trim() } : {}) } : null,
    body: f.body.length ? f.body : null,
    section: orNull(f.section), author: orNull(f.author),
    pillar: orNull(f.pillar), sector: orNull(f.sector), city: orNull(f.city),
    startupSlugs: f.startupSlugs.length ? f.startupSlugs : null,
    publishedAt: orNull(f.publishedAt),
    seoTitle: orNull(f.seoTitle), seoDescription: orNull(f.seoDescription), socialText: orNull(f.socialText), inDailyStory: !!f.inDailyStory,
    fr: { title: f.fr.title.trim(), dek: f.fr.dek.trim(), body: f.fr.body, status: f.fr.status },
  };
}

/** What still stops a story being staged: [] when it's ready. The server checks again. */
export function storyMissing(f) {
  const out = [];
  if (!f.title.trim()) out.push("a title");
  if (!f.slug.trim()) out.push("an address");
  if (!f.body.length) out.push("a body");
  if (!f.section) out.push("a section");
  if (!f.author) out.push("an author");
  if (f.heroImage && !f.heroAlt.trim()) out.push("a description of the hero image");
  if (f.fr.status !== "none" && !f.fr.title.trim()) out.push("a French title (French is switched on)");
  return out;
}

/** "scheduled" when the publish time is in the future, "live" when published, else "draft". */
export function storyState(doc, now = Date.now()) {
  if (!doc) return "draft";
  const at = Date.parse(doc.publishedAt || "");
  if (!doc.unpublished && !doc.hasDraft && !doc.staged) return Number.isFinite(at) && at > now ? "scheduled" : "live";
  return Number.isFinite(at) && at > now && !doc.unpublished ? "scheduled" : "draft";
}
