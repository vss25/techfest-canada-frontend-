import test from "node:test";
import assert from "node:assert/strict";
import { galleryVisible, galleryFilters } from "./eventGallery.js";

const P = [{ asset: { _ref: "image-a" }, tag: "Day 1" }, { asset: { _ref: "image-b" }, tag: "Expo" }, { asset: { _ref: "image-c" }, tag: "Day 1" }, { asset: { _ref: "image-d" } }];

test("galleryVisible: needs photos; auto waits for the event to start; on and off", () => {
  const now = new Date("2026-12-06T12:00:00");
  assert.equal(galleryVisible({ startDate: "2026-10-26", galleryPhotos: P }, now), true);
  assert.equal(galleryVisible({ startDate: "2027-03-30", galleryPhotos: P }, now), false);
  assert.equal(galleryVisible({ startDate: "2027-03-30", galleryPhotos: P, galleryShow: "on" }, now), true);
  assert.equal(galleryVisible({ startDate: "2026-10-26", galleryPhotos: P, galleryShow: "off" }, now), false);
  assert.equal(galleryVisible({ startDate: "2026-10-26", galleryPhotos: [] }, now), false);
  assert.equal(galleryVisible({ year: 2027, galleryPhotos: P }, now), false);
});

test("galleryFilters: All first, then tags in use in the standard order, with counts", () => {
  assert.deepEqual(galleryFilters(P), [{ key: "All", n: 4 }, { key: "Day 1", n: 2 }, { key: "Expo", n: 1 }]);
});
