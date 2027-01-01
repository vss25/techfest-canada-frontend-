/** Which website a panel address is about: "startupstory" (/admin/ss…), "onsite" (/admin/content/onsite…) or "ttfc". */
export function siteOf(pathname) {
  const p = String(pathname || "");
  if (/^\/admin\/ss(\/|$)/.test(p)) return "startupstory";
  if (/^\/admin\/content\/onsite(\/|$)/.test(p)) return "onsite";
  return "ttfc";
}
