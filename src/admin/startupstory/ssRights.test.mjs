// StartupStory rights (docs/CONTRACT.md §1): what each role may use. Run: node --test src/admin/startupstory/ssRights.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { RIGHTS_TABLE, RIGHT_MIN, atLeast, can, mayOpenStartupStory, rankOf, roleFrom, ssItemsFor } from "./ssRights.js";

test("writer < editor < admin; unknown roles have no rights", () => {
  assert.deepEqual(["writer", "editor", "admin", "owner", "", undefined].map(rankOf), [0, 1, 2, -1, -1, -1]);
  assert.equal(atLeast("admin", "editor"), true);
  assert.equal(atLeast("editor", "editor"), true);
  assert.equal(atLeast("writer", "editor"), false);
  assert.equal(atLeast("superuser", "writer"), false);
  assert.equal(atLeast("admin", "nope"), false);
});

test("the contract's rights table", () => {
  const w = "writer", e = "editor", a = "admin";
  // Everyone
  for (const r of ["interviews", "stories.create", "stories.editOwn", "startups.edit", "funding.edit", "submissions.list", "leads.list"]) {
    assert.ok(can(w, r) && can(e, r) && can(a, r), r);
  }
  // Editors and admins
  for (const r of ["stories.editAny", "stories.stage", "stories.publish", "stories.unpublish", "site.edit", "submissions.status", "leads.all", "leads.dealSize", "placements.book"]) {
    assert.ok(!can(w, r) && can(e, r) && can(a, r), r);
  }
  // Admins only
  for (const r of ["placementTypes.edit", "delete", "staff", "taxonomy.edit", "leads.dealSize.edit"]) {
    assert.ok(!can(w, r) && !can(e, r) && can(a, r), r);
  }
  assert.equal(can(a, "no.such.right"), false);
  assert.equal(can(undefined, "interviews"), false);
  assert.ok(Object.isFrozen(RIGHT_MIN));
});

test("the read-only table shown on Staff & rights matches the rules", () => {
  assert.equal(RIGHTS_TABLE.length, 10);
  for (const row of RIGHTS_TABLE) assert.equal(row.admin, true, row.label);
  assert.equal(RIGHTS_TABLE.find((r) => /^Leads/.test(r.label)).writer, "Own only");
  assert.equal(RIGHTS_TABLE.find((r) => /^Placement types/.test(r.label)).editor, false);
});

test("who may open StartupStory: TTFC staff and StartupStory brand accounts only", () => {
  assert.equal(mayOpenStartupStory({ role: "admin" }), true);
  assert.equal(mayOpenStartupStory({ role: "brand", brand: "startupstory" }), true);
  assert.equal(mayOpenStartupStory({ role: "brand", brand: "onsite" }), false);
  assert.equal(mayOpenStartupStory({ role: "volunteer" }), false);
  assert.equal(mayOpenStartupStory({ role: "user", brand: "startupstory" }), false);
  assert.equal(mayOpenStartupStory(null), false);
  assert.equal(roleFrom({ role: "editor" }), "editor");
  assert.equal(roleFrom({ role: "boss" }), "");
});

test("menu entries by role", () => {
  const items = [{ to: "ss" }, { to: "ss/site-text", ssMin: "editor" }, { to: "ss/staff", ssMin: "admin" }, { to: "x", hidden: true }];
  assert.deepEqual(ssItemsFor(items, "writer").map((i) => i.to), ["ss"]);
  assert.deepEqual(ssItemsFor(items, "editor").map((i) => i.to), ["ss", "ss/site-text"]);
  assert.deepEqual(ssItemsFor(items, "admin").map((i) => i.to), ["ss", "ss/site-text", "ss/staff"]);
});
