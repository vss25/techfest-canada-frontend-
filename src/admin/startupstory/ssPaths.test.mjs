// StartupStory API paths (docs/CONTRACT.md §4, §6) and Cloudinary's signed upload. Run: node --test src/admin/startupstory/ssPaths.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { cloudinaryRequest, cmsPath, idOf, itemsOf, qs, ssPath } from "./ssPaths.js";

test("query strings leave out empty values", () => {
  assert.equal(qs({}), "");
  assert.equal(qs({ q: "", page: 1, stage: null, pillar: undefined, status: "draft" }), "?page=1&status=draft");
  assert.equal(qs({ q: "a b&c" }), "?q=a+b%26c");
  assert.equal(ssPath("/startups", { q: "acme", page: 2 }), "/console/ss/startups?q=acme&page=2");
  assert.equal(ssPath("/me"), "/console/ss/me");
});

test("content proxy paths go to /cms-ss (StartupStory's own Sanity project)", () => {
  assert.equal(cmsPath("story", "", "", { drafts: 1 }), "/cms-ss/story?drafts=1");
  assert.equal(cmsPath("story", "abc", "stage"), "/cms-ss/story/abc/stage");
  assert.equal(cmsPath("story", "abc", "unpublish"), "/cms-ss/story/abc/unpublish");
  assert.equal(cmsPath("story", "a/b"), "/cms-ss/story/a%2Fb");
  assert.equal(cmsPath("upload"), "/cms-ss/upload");
});

test("ids and list answers", () => {
  assert.equal(idOf({ _id: "x" }), "x");
  assert.equal(idOf({ id: 7 }), "7");
  assert.equal(idOf(null), "");
  assert.deepEqual(itemsOf({ items: [1], total: 1 }), [1]);
  assert.deepEqual(itemsOf([2]), [2]);
  assert.deepEqual(itemsOf(undefined), []);
});

test("Cloudinary: the address from the cloud name, the signed fields as they are", () => {
  const r = cloudinaryRequest({ cloudName: "ttfc", apiKey: "123", timestamp: 1767000000, signature: "sig", folder: "ss/interviews", publicId: "int-1", resourceType: "video" });
  assert.equal(r.url, "https://api.cloudinary.com/v1_1/ttfc/video/upload");
  assert.deepEqual(r.fields, { api_key: "123", public_id: "int-1", timestamp: "1767000000", signature: "sig", folder: "ss/interviews" });
  // An explicit address and nested params work too; objects are never sent as fields.
  const n = cloudinaryRequest({ uploadUrl: "https://api.cloudinary.com/v1_1/x/auto/upload", api_key: "k", params: { timestamp: 1, signature: "s", context: { a: 1 } } });
  assert.equal(n.url, "https://api.cloudinary.com/v1_1/x/auto/upload");
  assert.deepEqual(n.fields, { api_key: "k", timestamp: "1", signature: "s" });
  assert.deepEqual(cloudinaryRequest(null), { url: "", fields: {} });
});
