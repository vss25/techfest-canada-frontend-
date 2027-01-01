// The Story editor's form ⇄ a StartupStory story. Run: node --test src/admin/startupstory/ssStory.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { storyBody, storyForm, storyMissing, storyState } from "./ssStory.js";

const doc = {
  _id: "story-1", title: "Acme raises $5M", slug: { current: "acme-raises-5m" }, dek: "Waterloo robotics",
  heroImage: { asset: { _ref: "image-abc-1200x800-jpg" }, alt: "The team" },
  body: [{ _type: "block", _key: "zz", style: "normal", markDefs: [], children: [{ _type: "span", _key: "x", text: "Hello", marks: [] }] }],
  section: { _ref: "section-feature" }, author: { _type: "reference", _ref: "author-nicole" }, pillar: "robotics", sector: "manufacturing",
  startupSlugs: ["acme"], publishedAt: "2027-01-05T14:00:00.000Z", inDailyStory: true, placementTypeKey: "sponsored-story", sponsorName: "RBC",
  fr: { title: "Acme lève 5 M$", status: "auto" },
};

test("a story becomes the form: refs as ids, the slug's text, the body with keys by position", () => {
  const f = storyForm(doc);
  assert.equal(f.slug, "acme-raises-5m");
  assert.equal(f.section, "section-feature");
  assert.equal(f.author, "author-nicole");
  assert.equal(f.heroImage, "image-abc-1200x800-jpg");
  assert.equal(f.heroUrl, "https://cdn.sanity.io/images/jqlny6yt/production/abc-1200x800.jpg");
  assert.equal(f.body[0]._key, "b0");
  assert.deepEqual(f.fr, { title: "Acme lève 5 M$", dek: "", body: [], status: "auto" });
  assert.equal(storyForm(null).fr.status, "none");
  assert.equal(storyForm({ fr: { status: "weird" } }).fr.status, "none");
});

test("the form becomes a save: empty fields cleared with null, the placement never sent", () => {
  const body = storyBody(storyForm(doc));
  assert.deepEqual(body.heroImage, { asset: "image-abc-1200x800-jpg", alt: "The team" });
  assert.equal(body.section, "section-feature");
  assert.equal(body.city, null);
  assert.equal("placementTypeKey" in body, false);
  assert.equal("sponsorName" in body, false);
  const empty = storyBody(storyForm({}));
  assert.equal(empty.body, null);
  assert.equal(empty.startupSlugs, null);
  assert.equal(empty.heroImage, null);
  assert.equal(empty.inDailyStory, false);
});

test("loading and saving without edits changes nothing", () => {
  const f = storyForm(doc);
  assert.deepEqual(storyForm({ ...doc, ...storyBody(f), slug: { current: f.slug } , heroImage: doc.heroImage }), f);
});

test("what's missing before staging", () => {
  assert.deepEqual(storyMissing(storyForm(doc)), []);
  const m = storyMissing(storyForm({ heroImage: { asset: { _ref: "image-a-1x1-png" } }, fr: { status: "reviewed" } }));
  assert.deepEqual(m, ["a title", "an address", "a body", "a section", "an author", "a description of the hero image", "a French title (French is switched on)"]);
});

test("live, scheduled or draft", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  assert.equal(storyState({ publishedAt: "2026-12-01T00:00:00Z" }, now), "live");
  assert.equal(storyState({ publishedAt: "2027-02-01T00:00:00Z" }, now), "scheduled");
  assert.equal(storyState({ unpublished: true, hasDraft: true }, now), "draft");
  assert.equal(storyState(null, now), "draft");
});
