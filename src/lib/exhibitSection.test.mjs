import test from "node:test";
import assert from "node:assert/strict";
import { exhibitPlan, safeHref } from "./exhibitSection.js";

test("nothing set: the design as it is; switched off: hidden", () => {
  assert.deepEqual(exhibitPlan({}, "Vancouver"), { mode: "design" });
  assert.deepEqual(exhibitPlan({ exhibitShow: true }, "Vancouver"), { mode: "design" });
  assert.deepEqual(exhibitPlan({ exhibitShow: false, exhibitHeading: "x" }, "Vancouver"), { mode: "hidden" });
});

test("own words: empty fields keep the design's, {city} filled, unsafe links dropped", () => {
  const p = exhibitPlan({ exhibitHeading: "Demo in {city}", exhibitLink1Url: "javascript:alert(1)", exhibitLink2Show: false }, "Montréal");
  assert.equal(p.mode, "own");
  assert.equal(p.heading, "Demo in Montréal");
  assert.match(p.text, /^Ten demo pods only/);
  assert.deepEqual(p.link1, { label: "Become an exhibitor →", href: "" });
  assert.equal(p.link2, null);
  assert.equal(p.floorLink, null); // no real plan linked: the mock-up stays hidden
  const q = exhibitPlan({ exhibitFloorLinkUrl: "https://cdn.sanity.io/files/a/plan.pdf" }, "Vancouver");
  assert.deepEqual(q.floorLink, { label: "View the floor plan →", href: "https://cdn.sanity.io/files/a/plan.pdf" });
});

test("safeHref: site pages, https, mailto and tel only", () => {
  assert.equal(safeHref("/vancouver/2027/briefing/exhibit"), "/vancouver/2027/briefing/exhibit");
  assert.equal(safeHref("https://cdn.sanity.io/files/a.pdf"), "https://cdn.sanity.io/files/a.pdf");
  assert.equal(safeHref("mailto:sales@thetechfestival.com"), "mailto:sales@thetechfestival.com");
  for (const bad of ["//evil.com", "http://x.com", "javascript:alert(1)", "data:text/html,x"]) assert.equal(safeHref(bad), "", bad);
});
