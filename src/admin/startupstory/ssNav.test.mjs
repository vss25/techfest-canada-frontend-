// StartupStory in the panel: its workspace, addresses, the site switcher and who gets which panel.
// Run: node --test src/admin/startupstory/ssNav.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NAV, SS_WORKSPACE, navItemFor, workspaceFor } from "../nav.js";
import { HELP } from "../help.js";
import { BRAND_HOME, BRAND_HOMES, accountKind, brandLabel, brandOf, workspacesFor } from "../access.js";
import { siteOf } from "../siteOf.js";
import { ssItemsFor } from "./ssRights.js";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const items = () => SS_WORKSPACE.groups.flatMap((g) => g.items);

test("every StartupStory page is under /admin/ss, has a guide and a screen", () => {
  const tos = items().map((it) => it.to);
  assert.deepEqual(tos, ["ss", "ss/stories", "ss/interviews", "ss/startups", "ss/funding", "ss/hubs", "ss/submissions", "ss/leads", "ss/placements", "ss/site-text", "ss/staff"]);
  for (const to of tos) assert.ok(HELP[to]?.what, `guide for ${to}`);
  const screens = read("./ssScreens.js");
  for (const to of tos) assert.match(screens, new RegExp(`\\["${to}", SS`), `screen for ${to}`);
  assert.match(screens, /\["ss\/stories\/:id", SSStoryEditor\]/);
  // No TTFC page moved: every other workspace's pages stay outside /admin/ss.
  for (const g of NAV) if (g.workspace !== "startupstory") for (const it of g.items) assert.doesNotMatch(it.to, /^ss(\/|$)/, it.to);
});

test("the Story editor lights up Stories; StartupStory pages are their own workspace", () => {
  assert.equal(navItemFor("/admin/ss/stories/story-abc").item.to, "ss/stories");
  assert.equal(workspaceFor("/admin/ss/leads").id, "startupstory");
  assert.equal(workspaceFor("/admin/ss").id, "startupstory");
  // TTFC staff (management or not) see the whole StartupStory workspace: they are StartupStory admins.
  assert.ok(workspacesFor({ isManagement: false }).some((w) => w.id === "startupstory"));
  assert.ok(!workspacesFor({ isVolunteer: true }).some((w) => w.id === "startupstory"));
});

test("menus by StartupStory role: site text for editors up, staff for admins", () => {
  const w = ssItemsFor(items(), "writer").map((it) => it.to);
  assert.ok(!w.includes("ss/site-text") && !w.includes("ss/staff"));
  assert.ok(ssItemsFor(items(), "editor").some((it) => it.to === "ss/site-text"));
  assert.ok(!ssItemsFor(items(), "editor").some((it) => it.to === "ss/staff"));
  assert.ok(ssItemsFor(items(), "admin").some((it) => it.to === "ss/staff"));
});

test("which website an address is about (the site switcher)", () => {
  assert.equal(siteOf("/admin/ss"), "startupstory");
  assert.equal(siteOf("/admin/ss/stories/1"), "startupstory");
  assert.equal(siteOf("/admin/ssx"), "ttfc");
  assert.equal(siteOf("/admin/content/onsite/faqs"), "onsite");
  assert.equal(siteOf("/admin/content/home"), "ttfc");
  assert.equal(siteOf("/admin"), "ttfc");
});

test("a StartupStory account gets its own panel; ON:SITE's stays as it was", () => {
  assert.equal(accountKind({ role: "brand", brand: "startupstory" }), "brand");
  assert.equal(brandLabel({ role: "brand", brand: "startupstory" }), "StartupStory");
  assert.equal(brandOf({ role: "brand", brand: "startupstory" }), "startupstory");
  assert.equal(brandOf({ role: "admin", brand: "startupstory" }), "");
  assert.equal(BRAND_HOME, "/admin/content/onsite");
  assert.deepEqual(BRAND_HOMES, { onsite: "/admin/content/onsite", startupstory: "/admin/ss" });
  const admin = read("../../pages/Admin.jsx");
  assert.match(admin, /String\(me\.brand\) === "startupstory"[\s\S]*<SSBrandPanel/);
  assert.match(admin, /<BrandPanel me=\{me\} onSignOut=\{handleSignOut\} \/>/);
});
