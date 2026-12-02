// The home page's layout from Admin › Content › Home page. Run: node --test src/lib/homeLayout.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { HOME_SECTIONS, editorRows, homeCityFor, homeEyebrow, homeOrder } from "./homeLayout.js";

test("nothing saved = the page as it is now, the timeline hidden", () => {
  assert.deepEqual(homeOrder(undefined), ["highlights", "partners", "next", "speakers", "form"]);
  assert.deepEqual(homeOrder([]), ["highlights", "partners", "next", "speakers", "form"]);
});

test("saved order wins, hidden ones are left out, missing ones go in their place", () => {
  assert.deepEqual(homeOrder([{ key: "speakers" }, { key: "highlights", on: false }, { key: "season" }]), ["speakers", "form", "partners", "next", "season"]);
  assert.deepEqual(homeOrder([{ key: "nope" }, { key: "form" }, { key: "form", on: false }]), ["highlights", "partners", "next", "speakers", "form"]);
});

test("a saved agenda row is ignored, the timeline stays as saved", () => {
  const old = [{ key: "season", on: true }, { key: "partners" }, { key: "next" }, { key: "speakers" }, { key: "agenda", on: false }, { key: "highlights" }, { key: "form" }];
  assert.deepEqual(homeOrder(old), ["season", "partners", "next", "speakers", "highlights", "form"]);
});

test("the editor lists every section once, a new one hidden if it starts hidden", () => {
  assert.deepEqual(editorRows([{ key: "form", on: false }]), [
    { key: "highlights", on: true }, { key: "partners", on: true }, { key: "next", on: true }, { key: "speakers", on: true },
    { key: "form", on: false }, { key: "season", on: false },
  ]);
  assert.equal(HOME_SECTIONS.includes("agenda"), false);
});

test("the top of the page: pinned event, else the next one, else Vancouver", () => {
  const byCity = {
    van: { _id: "e-van", startDate: "2027-02-03" },
    mtl: { _id: "e-mtl", startDate: "2027-04-14" },
    tor: { _id: "e-tor", startDate: "2027-10-26", endDate: "2027-10-27" },
    ott: null,
  };
  assert.equal(homeCityFor("e-mtl", byCity, "2026-11-25"), "mtl");
  assert.equal(homeCityFor("", byCity, "2026-11-25"), "van");
  assert.equal(homeCityFor("", byCity, "2027-02-04"), "mtl", "Vancouver is over");
  assert.equal(homeCityFor("e-gone", byCity, "2027-02-04"), "mtl", "a pinned event that isn't listed falls back");
  assert.equal(homeCityFor("", byCity, "2027-10-27"), "tor", "on its last day");
  assert.equal(homeCityFor("", byCity, "2028-01-01"), "van");
  assert.equal(homeCityFor("", {}, "2027-01-01"), "van");
});

test("the line above the name", () => {
  assert.equal(homeEyebrow({ date: "April 14, 2027", name: "Montreal", theme: "Theme announced soon" }), "April 14, 2027 · Montreal");
  assert.equal(homeEyebrow({ date: "February 3, 2027", name: "Vancouver", theme: "Energy" }), "February 3, 2027 · Vancouver · Energy");
});

test("a list saved before Dec 1 2026 in the old default order, all on, counts as nothing chosen", () => {
  const old = ["season", "partners", "next", "speakers", "agenda", "highlights", "form"].map((key) => ({ key, on: true }));
  assert.deepEqual(homeOrder(old), ["highlights", "partners", "next", "speakers", "form"]);
  assert.equal(editorRows(old).find((r) => r.key === "season").on, false);
  old[0].on = false;
  assert.deepEqual(homeOrder(old), ["partners", "next", "speakers", "highlights", "form"]);
});
