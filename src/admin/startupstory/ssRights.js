/* =========================================================
   StartupStory (startupstory.ca, Dec 29 2026): who may do what.
   The rights table of the build contract (docs/CONTRACT.md §1),
   used to HIDE what a role can't use. The server enforces every
   right itself (requireSS); this only keeps the panel from
   offering a button that would be refused. Pure, unit-tested
   (ssRights.test.mjs).
========================================================= */

export const SS_BRAND = "startupstory";
export const SS_ROLES = ["writer", "editor", "admin"];
export const SS_ROLE_LABELS = { writer: "Writer", editor: "Editor", admin: "Admin" };

/** 0 writer, 1 editor, 2 admin; -1 for anything else (no rights at all). */
export const rankOf = (role) => SS_ROLES.indexOf(String(role || ""));

/** True when `role` is `min` or above. An unknown role is never enough. */
export function atLeast(role, min) {
  const r = rankOf(role);
  const m = rankOf(min);
  return r >= 0 && m >= 0 && r >= m;
}

/** The lowest role that has each right. */
export const RIGHT_MIN = Object.freeze({
  "interviews": "writer",          // upload, transcribe, draft
  "stories.create": "writer",
  "stories.editOwn": "writer",
  "stories.editAny": "editor",
  "stories.stage": "editor",
  "stories.publish": "editor",
  "stories.unpublish": "editor",
  "site.edit": "editor",           // homepage, hubs, site text, sections, authors
  "startups.edit": "writer",
  "funding.edit": "writer",
  "submissions.list": "writer",
  "submissions.status": "editor",
  "leads.list": "writer",          // writers: their own only
  "leads.all": "editor",
  "leads.dealSize": "editor",      // writers never receive deal values
  "leads.dealSize.edit": "admin",
  "placements.view": "writer",
  "placements.book": "editor",
  "placements.revenue": "editor",
  "placementTypes.edit": "admin",
  "taxonomy.edit": "admin",
  "delete": "admin",
  "staff": "admin",
});

/** May this role use this right? Unknown rights and roles: no. */
export function can(role, right) {
  const min = RIGHT_MIN[right];
  return !!min && atLeast(role, min);
}

/** The read-only rights table shown on Staff & rights: [{ label, writer, editor, admin }]; a cell is true, false or a
 *  short note ("Own only"). Same rows as the contract. */
export const RIGHTS_TABLE = [
  { label: "Interviews: upload, transcribe, draft", writer: true, editor: true, admin: true },
  { label: "Stories: create; edit own", writer: true, editor: true, admin: true },
  { label: "Stories: edit any, stage, publish, unpublish", writer: false, editor: true, admin: true },
  { label: "Homepage, hubs, site text, sections, authors", writer: false, editor: true, admin: true },
  { label: "Startups and funding rounds: create and edit", writer: true, editor: true, admin: true },
  { label: "Get-featured submissions: list", writer: true, editor: true, admin: true },
  { label: "Get-featured submissions: change status", writer: false, editor: true, admin: true },
  { label: "Leads: list (writers never see deal values)", writer: "Own only", editor: true, admin: true },
  { label: "Placements: book and edit", writer: false, editor: true, admin: true },
  { label: "Placement types, deleting anything, staff", writer: false, editor: false, admin: true },
];

/** The role a /console/ss/me answer gives, or "" when it isn't one of the three. */
export const roleFrom = (me) => (SS_ROLES.includes(String(me?.role || "")) ? me.role : "");

/** May this signed-in admin-panel account open StartupStory at all? TTFC staff (role admin) always (they count as
 *  StartupStory admins); a brand account only when its brand is startupstory. */
export function mayOpenStartupStory(me) {
  const role = String(me?.role || "");
  if (role === "admin") return true;
  return role === "brand" && String(me?.brand || "") === SS_BRAND;
}

/** Menu entries this role may open: entries carry `ssMin` (the lowest role), none = everyone. */
export const ssItemsFor = (items, role) => (items || []).filter((it) => !it.hidden && (!it.ssMin || atLeast(role, it.ssMin)));
