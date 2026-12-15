// Who gets which panel (access.js): a sister site's editor (role "brand") gets its own bare panel, never the staff
// shell. Run: node --test src/admin/access.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { BRAND_HOME, accountKind, brandLabel, isVolunteerAccount } from "./access.js";

test("account kinds: staff, volunteer, a sister site's editor, and everyone else", () => {
  assert.equal(accountKind({ role: "admin" }), "staff");
  assert.equal(accountKind({ role: "volunteer" }), "volunteer");
  assert.equal(accountKind({ role: "brand", brand: "onsite" }), "brand");
  // An editor of a site this panel has no screen for, or with no site, is not let in.
  assert.equal(accountKind({ role: "brand" }), "none");
  assert.equal(accountKind({ role: "brand", brand: "other" }), "none");
  // A brand on a staff or app account changes nothing.
  assert.equal(accountKind({ role: "admin", brand: "onsite" }), "staff");
  assert.equal(accountKind({ role: "user", brand: "onsite" }), "none");
  assert.equal(accountKind({}), "none");
  assert.equal(accountKind(null), "none");
  assert.equal(isVolunteerAccount({ role: "brand", brand: "onsite" }), false);
});

test("an editor's one screen", () => {
  assert.equal(brandLabel({ role: "brand", brand: "onsite" }), "ON:SITE");
  assert.equal(brandLabel({ role: "admin", brand: "onsite" }), "");
  assert.equal(BRAND_HOME, "/admin/content/onsite");
});
