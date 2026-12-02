import { INVITED_NOTE, VANCOUVER_2027_INVITED } from "../../data/invitedVancouver2027";

/* "Who's invited" rows for the Event page editor (InvitedEditor.jsx). */

/** The website's built-in list for an event, if it has one (Vancouver 2027), in the editor's shape. */
export function builtInInvited(ev) {
  const isVan = /vancouver/i.test(String(ev?.city || "")) && Number(ev?.year) === 2027 && ev?.type === "briefing";
  if (!isVan) return null;
  return { invited: toRows(VANCOUVER_2027_INVITED), invitedNote: INVITED_NOTE };
}

/** Stored / built-in groups → plain rows the editor changes. */
export function toRows(groups) {
  return (groups || []).map((g) => ({
    title: g.title || "",
    cats: (g.cats || []).map((c) => ({ title: c.title || "", orgs: (c.orgs || []).map((o) => ({ name: o.name || "", logo: o.logo || "", named: !!o.named })) })),
  }));
}

