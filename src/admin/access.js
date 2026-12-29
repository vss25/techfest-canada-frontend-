import { NAV, WORKSPACES } from "./nav.js";
import { maskName, maskText } from "./people/volunteerMask.js";

/* =========================================================
   Who sees what in the admin panel.
   - Staff accounts (role "admin"): every page; "management" also
     sees money, sales and Staff accounts (GET /console/me).
   - Volunteer accounts (role "volunteer", Oct 23 2026: "volunteer
     should only be able to access people details … these are
     students who are going to assist with running the event"):
     People only, read only. The list and one person's profile, and
     the top bar's search for people. No other page, no writes, no
     CSV, no bulk sends, no money, codes or marketing. The server
     enforces it (403 volunteer_forbidden everywhere else, and a safe
     projection of each person); this file only keeps the panel from
     showing or asking for anything else.
   - A sister site's editor (role "brand", brand "onsite" or, since Dec 29 2026, "startupstory"; Dec 15
     2026: "I want to limit access of the ON:SITE person to TTFC
     admin. They shouldn't be able to see anything."): that site's
     pages and nothing else, in its own bare panel
     (brand/BrandPanel.jsx): no menu, search, events or alerts. The
     server enforces it (403 brand_forbidden on every staff route).
   Anyone else (an app account) gets "This account isn't staff".
========================================================= */

export const BRAND = "brand";
/** The sister sites an editor can belong to, and where their one screen is. */
export const BRAND_LABELS = { onsite: "ON:SITE", startupstory: "StartupStory" };
export const BRAND_HOME = "/admin/content/onsite";
/* Dec 29 2026: StartupStory (startupstory.ca) editors get their own panel too (startupstory/SSBrandPanel.jsx): its
   pages only, with the menu their StartupStory role allows (writer, editor or admin). */
export const BRAND_HOMES = { onsite: BRAND_HOME, startupstory: "/admin/ss" };
/** "onsite", "startupstory", or "" for anyone who isn't a known sister site's editor. */
export const brandOf = (me) => (brandLabel(me) ? String(me.brand) : "");
/** "ON:SITE" for an ON:SITE editor; "" for anyone else or a site this panel doesn't know. */
export const brandLabel = (me) => (String(me?.role || "") === BRAND ? BRAND_LABELS[String(me?.brand || "")] || "" : "");

export const VOLUNTEER = "volunteer";
/** The server's `code` on a 403 for a volunteer account outside People. */
export const VOLUNTEER_FORBIDDEN = "volunteer_forbidden";
export const VOLUNTEER_FORBIDDEN_TEXT = "Volunteer accounts can only look up people.";
export const NOT_FOR_VOLUNTEERS = "Not available for volunteer accounts";

/** The account kind from GET /auth/me: "staff" (role admin), "volunteer", "brand" (a sister site's editor), or "none". */
export function accountKind(me) {
  const role = String(me?.role || "");
  if (role === "admin") return "staff";
  if (role === VOLUNTEER) return VOLUNTEER;
  if (brandLabel(me)) return BRAND; // role "brand" with a site this panel has a screen for
  return "none";
}

export const isVolunteerAccount = (me) => accountKind(me) === VOLUNTEER;

/** The panel's access for a volunteer: never management, never asks GET /console/me (it would be refused). */
export const VOLUNTEER_ACCESS = Object.freeze({ staffRole: VOLUNTEER, isManagement: false, isVolunteer: true });

/** May this account see this menu item? Volunteers: their few items; staff: not management's unless management,
 *  not the super admin's (superAdmin: true) unless the super admin. */
export function mayOpenItem(it, { isManagement = false, isSuperAdmin = false, isVolunteer = false } = {}) {
  if (!it || it.hidden) return false;
  if (isVolunteer) return it.volunteer === true;
  if (it.superAdmin && !isSuperAdmin) return false;
  return isManagement || !it.management;
}

/** Sidebar groups for this account: volunteers get People only; staff everything but management items. */
export function navFor({ isManagement = false, isSuperAdmin = false, isVolunteer = false } = {}) {
  const out = [];
  for (const g of NAV) {
    if (g.hidden) continue;
    const items = g.items.filter((it) => mayOpenItem(it, { isManagement, isSuperAdmin, isVolunteer }));
    if (items.length) out.push({ ...g, items, collapsible: isVolunteer ? false : g.collapsible });
  }
  return out;
}

/** The rail's workspaces for this account, each with only the pages it may open; empty ones are left out
 *  (volunteers: People › People only; staff: everything but management's pages). */
export function workspacesFor({ isManagement = false, isSuperAdmin = false, isVolunteer = false } = {}) {
  const may = (it) => mayOpenItem(it, { isManagement, isSuperAdmin, isVolunteer });
  return WORKSPACES
    // Pages that are tabs of another page's screen (`under`: an event's Agenda, Speakers…) aren't menu entries.
    .map((w) => ({ ...w, groups: w.groups.map((g) => ({ ...g, items: g.items.filter((it) => may(it) && !it.under) })).filter((g) => g.items.length) }))
    .filter((w) => w.groups.length);
}

/**
 * May a volunteer open this address? Only /admin/people (the list) and /admin/people/<id> (a profile).
 * `/admin` itself goes to People (the caller redirects); everything else is "Not available".
 */
export function volunteerMayOpen(pathname) {
  const rest = String(pathname || "").replace(/^\/admin\/?/, "").replace(/\/+$/, "");
  if (rest === "people") return true;
  const m = /^people\/([^/]+)$/.exec(rest);
  return !!m && m[1].length > 0;
}

/** A search result as a volunteer sees it: a name that is an email (or its local part) shows as "No name", and any
 * email or long number in the title or subtitle is masked (people/volunteerMask.js; the server masks them too). */
const volunteerItem = (it) => ({ ...it, title: maskName(it?.title) || "No name", subtitle: maskText(it?.subtitle, 200) });

/**
 * The global search for a volunteer: only the server's People group, and only links into People, masked. Never a
 * "See all in People": its link carries the search in an address (/admin/people?q=…, and a full page load with
 * Ctrl / ⌘ Enter sends it to the hosting logs), and a volunteer's People search shows the same closest few anyway
 * (it is a POST, see people/volunteerView.js volunteerSearch). The group's count still says how many match.
 */
export function searchGroupsFor(groups = [], { isVolunteer = false } = {}) {
  if (!isVolunteer) return groups;
  return groups
    .filter((g) => g?.key === "people")
    .map((g) => ({
      ...g,
      items: (g.items || []).filter((it) => volunteerMayOpen(String(it?.link || "").split("?")[0])).map(volunteerItem),
      seeAll: null,
    }));
}

/** Recently opened search results a volunteer may still open (People only), masked like the results. */
export const volunteerRecents = (results = []) => results.filter((r) => volunteerMayOpen(String(r?.link || "").split("?")[0])).map(volunteerItem);
