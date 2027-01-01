// The Story editor's TipTap document ⇄ Portable Text (docs/CONTRACT.md §4). Run: node --test src/admin/startupstory/portableText.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { imageUrlFromRef, ptToPlain, ptToTiptap, sanitizeHref, tiptapToPt, wordCount } from "./portableText.js";

const t = (text, marks) => (marks ? { type: "text", text, marks } : { type: "text", text });
const doc = (...content) => ({ type: "doc", content });

test("paragraphs, headings and marks become blocks with strong / em / link", () => {
  const pt = tiptapToPt(doc(
    { type: "heading", attrs: { level: 2 }, content: [t("The raise")] },
    { type: "paragraph", content: [t("Acme "), t("raised", [{ type: "bold" }]), t(" "), t("$5M", [{ type: "italic" }, { type: "bold" }]), t(" from "), t("Inovia", [{ type: "link", attrs: { href: "https://inovia.vc" } }])] },
    { type: "heading", attrs: { level: 3 }, content: [t("Next")] },
  ));
  assert.deepEqual(pt.map((b) => b.style), ["h2", "normal", "h3"]);
  const p = pt[1];
  assert.deepEqual(p.children.map((s) => [s.text, s.marks]), [["Acme ", []], ["raised", ["strong"]], [" ", []], ["$5M", ["em", "strong"]], [" from ", []], ["Inovia", ["b1l0"]]]);
  assert.deepEqual(p.markDefs, [{ _type: "link", _key: "b1l0", href: "https://inovia.vc/" }]);
  assert.ok(pt.every((b) => b._type === "block" && b._key));
  assert.equal(new Set(pt.flatMap((b) => [b._key, ...b.children.map((s) => s._key)])).size, pt.length + pt.reduce((n, b) => n + b.children.length, 0), "keys are unique");
});

test("unsafe links are dropped, the text stays; adjacent spans with the same marks merge", () => {
  const pt = tiptapToPt(doc({ type: "paragraph", content: [t("click", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]), t(" here")] }));
  assert.deepEqual(pt[0].children.map((s) => [s.text, s.marks]), [["click here", []]]);
  assert.deepEqual(pt[0].markDefs, []);
  assert.equal(sanitizeHref("mailto:hello@startupstory.ca"), "mailto:hello@startupstory.ca");
  assert.equal(sanitizeHref("www.example.ca/x"), "https://www.example.ca/x");
  for (const bad of ["javascript:x", "data:text/html,1", "ftp://x.ca", "/relative", "tel:123", ""]) assert.equal(sanitizeHref(bad), "", bad);
});

test("quotes, hard breaks, empty paragraphs and lists", () => {
  const pt = tiptapToPt(doc(
    { type: "paragraph" },
    { type: "blockquote", content: [{ type: "paragraph", content: [t("One")] }, { type: "paragraph", content: [t("Two")] }] },
    { type: "paragraph", content: [t("line 1"), { type: "hardBreak" }, t("line 2")] },
    { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [t("item")] }] }] },
  ));
  assert.deepEqual(pt.map((b) => [b.style, b.children.map((s) => s.text).join("")]), [["blockquote", "One"], ["blockquote", "Two"], ["normal", "line 1\nline 2"], ["normal", "item"]]);
  // Back: consecutive quote blocks are one quote again; the line break is a hard break.
  const back = ptToTiptap(pt);
  assert.equal(back.content[0].type, "blockquote");
  assert.equal(back.content[0].content.length, 2);
  assert.deepEqual(back.content[1].content.map((n) => n.type), ["text", "hardBreak", "text"]);
});

test("custom blocks: startupCard, fundingTable, featureCta, pullQuote and image", () => {
  const pt = tiptapToPt(doc(
    { type: "startupCard", attrs: { startupSlug: " acme " } },
    { type: "fundingTable", attrs: { roundIds: ["r1", " ", "r2"] } },
    { type: "featureCta" },
    { type: "pullQuote", attrs: { text: "We hire in Waterloo.", attribution: "Jane, CEO" } },
    { type: "pullQuote", attrs: { text: "  ", attribution: "nobody" } },
    { type: "ssImage", attrs: { assetId: "image-abc123-1200x800-jpg", url: "x", alt: "The team" } },
    { type: "ssImage", attrs: { assetId: "" } },
  ));
  assert.deepEqual(pt.map(({ _key, ...b }) => b), [
    { _type: "startupCard", startupSlug: "acme" },
    { _type: "fundingTable", roundIds: ["r1", "r2"] },
    { _type: "featureCta" },
    { _type: "pullQuote", text: "We hire in Waterloo.", attribution: "Jane, CEO" },
    { _type: "image", asset: { _type: "reference", _ref: "image-abc123-1200x800-jpg" }, alt: "The team" },
  ]);
  const back = ptToTiptap(pt);
  assert.deepEqual(back.content.map((n) => n.type), ["startupCard", "fundingTable", "featureCta", "pullQuote", "ssImage"]);
  assert.equal(back.content[4].attrs.url, "https://cdn.sanity.io/images/jqlny6yt/production/abc123-1200x800.jpg");
});

test("round trip: Portable Text → TipTap → Portable Text gives the same blocks (keys by position)", () => {
  const pt = [
    { _type: "block", _key: "b0", style: "h2", markDefs: [], children: [{ _type: "span", _key: "b0s0", text: "Heading", marks: [] }] },
    { _type: "block", _key: "b1", style: "normal", markDefs: [{ _type: "link", _key: "b1l0", href: "https://startupstory.ca/" }],
      children: [{ _type: "span", _key: "b1s0", text: "Read ", marks: [] }, { _type: "span", _key: "b1s1", text: "more", marks: ["strong", "b1l0"] }] },
    { _type: "featureCta", _key: "b2" },
    { _type: "block", _key: "b3", style: "blockquote", markDefs: [], children: [{ _type: "span", _key: "b3s0", text: "A quote", marks: ["em"] }] },
  ];
  assert.deepEqual(tiptapToPt(ptToTiptap(pt)), pt);
  // A second pass changes nothing (no false "unsaved changes").
  assert.deepEqual(tiptapToPt(ptToTiptap(tiptapToPt(ptToTiptap(pt)))), pt);
});

test("blocks this editor doesn't know travel through unchanged; list items become paragraphs", () => {
  const odd = { _type: "codeEmbed", _key: "zz", html: "<b>x</b>" };
  const li = { _type: "block", _key: "q", style: "normal", listItem: "bullet", level: 1, markDefs: [], children: [{ _type: "span", _key: "q0", text: "point", marks: [] }] };
  const tt = ptToTiptap([odd, li]);
  assert.deepEqual(tt.content.map((n) => n.type), ["ptUnknown", "paragraph"]);
  const back = tiptapToPt(tt);
  assert.deepEqual(back[0], odd);
  assert.equal(back[1].listItem, undefined);
  assert.equal(back[1].children[0].text, "point");
});

test("empty or broken input", () => {
  assert.deepEqual(ptToTiptap(undefined), { type: "doc", content: [{ type: "paragraph" }] });
  assert.deepEqual(ptToTiptap([null, 3, "x"]), { type: "doc", content: [{ type: "paragraph" }] });
  assert.deepEqual(tiptapToPt(null), []);
  assert.deepEqual(tiptapToPt(doc({ type: "paragraph", content: [t("   ")] })), []);
  assert.equal(imageUrlFromRef("file-abc-pdf"), "");
});

test("plain text and word counts", () => {
  const pt = tiptapToPt(doc({ type: "paragraph", content: [t("Two words")] }, { type: "pullQuote", attrs: { text: "and three more" } }));
  assert.equal(ptToPlain(pt), "Two words\nand three more");
  assert.equal(wordCount(ptToPlain(pt)), 5);
  assert.equal(wordCount("L’équipe de Montréal a levé 5 M$"), 7);
});
