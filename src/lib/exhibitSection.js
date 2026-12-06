/* The Exhibit section on an event page (Dec 6 2026, the owner: "I need this to be turned on and off. I also need
   this to be fully editable"). Set in Admin › Event pages › Exhibit section; the website applies it with
   src/lib/useExhibitSection.jsx. Pure parts (unit-tested in exhibitSection.test.mjs). */

/** The design's own words (the approved board): what an empty field means. "{city}" = the event's city. */
export const EXHIBIT_DEFAULTS = {
  heading: "Put your product in front of {city}’s buyers.",
  text: "Ten demo pods only: a curated room, not a trade floor. Each pod comes with 2 passes, the delegate list and a demo slot in the programme, in front of 125+ senior buyers.",
  link1Label: "Become an exhibitor →",
  link2Label: "See who's exhibiting →",
  floorNote: "The floor plan is published closer to the event.",
  floorLinkLabel: "View the floor plan →",
};

export const fillCity = (s, city) => String(s || "").replace(/\{city\}/g, city || "");

const clean = (s) => String(s ?? "").trim();
/** Only links that are safe to put in an href: a page of the site, https, mailto: or tel:. */
export function safeHref(u) {
  const s = clean(u);
  if (!s || /[\s"'<>\\]/.test(s)) return "";
  if (/^\/(?!\/)/.test(s) || /^mailto:[^@]+@[^@]+\.[^@]+$/i.test(s) || /^tel:\+?[0-9().\- ]{5,30}$/i.test(s)) return s;
  try { return new URL(s).protocol === "https:" ? s : ""; } catch { return ""; }
}

/**
 * The event's settings → what the page does:
 * { mode: "design" } (nothing set: the design as it is), { mode: "hidden" }, or { mode: "own", heading, text,
 * link1 {label, href}, link2 {label, href} | null, floorImage, floorNote, floorLink {label, href} | null }
 * (href "" = keep where the design's link goes).
 */
export function exhibitPlan(ev, city) {
  if (!ev) return { mode: "design" };
  if (ev.exhibitShow === false) return { mode: "hidden" };
  const keys = ["exhibitHeading", "exhibitText", "exhibitLink1Label", "exhibitLink1Url", "exhibitLink2Label", "exhibitLink2Url",
    "exhibitFloorNote", "exhibitFloorLinkLabel", "exhibitFloorLinkUrl", "exhibitFloorImageUrl"];
  const changed = keys.some((k) => clean(ev[k])) || ev.exhibitLink2Show === false || ev.exhibitFloorLinkShow === false;
  if (!changed) return { mode: "design" };
  const pick = (k, d) => fillCity(clean(ev[k]) || EXHIBIT_DEFAULTS[d], city);
  return {
    mode: "own",
    heading: pick("exhibitHeading", "heading"),
    text: pick("exhibitText", "text"),
    link1: { label: pick("exhibitLink1Label", "link1Label"), href: safeHref(ev.exhibitLink1Url) },
    link2: ev.exhibitLink2Show === false ? null : { label: pick("exhibitLink2Label", "link2Label"), href: safeHref(ev.exhibitLink2Url) },
    floorImage: /^https:\/\//.test(clean(ev.exhibitFloorImageUrl)) ? clean(ev.exhibitFloorImageUrl) : "",
    floorNote: pick("exhibitFloorNote", "floorNote"),
    // Only a real plan staff linked: the design's own floor plan is a mock-up the owner had hidden (Dec 2 2026).
    floorLink: ev.exhibitFloorLinkShow === false || !safeHref(ev.exhibitFloorLinkUrl) ? null
      : { label: pick("exhibitFloorLinkLabel", "floorLinkLabel"), href: safeHref(ev.exhibitFloorLinkUrl) },
  };
}
