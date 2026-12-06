/* Each event's gallery page (Dec 6 2026, approved boards 19–20): /<city>/<year>/<type>/gallery.
   Photos, tags, cover, credit and when it shows come from Admin › Event pages › Gallery. Pure parts, unit-tested in
   eventGallery.test.mjs. */

/** The tags staff pick from; the page's filters are the ones its photos use, in this order. */
export const GALLERY_TAGS = ["Day 1", "Day 2", "Keynotes", "Panels", "Expo", "Networking", "Awards night", "Gala"];

/** Does the event have a gallery page? galleryShow "off" never; "on" with photos; "auto" (unset) with photos once the
    event has started (its startDate, else its year's start). */
export function galleryVisible(ev, now = new Date()) {
  const photos = Array.isArray(ev && ev.galleryPhotos) ? ev.galleryPhotos.filter((p) => p && p.asset) : [];
  if (!ev || !photos.length || ev.galleryShow === "off") return false;
  if (ev.galleryShow === "on") return true;
  const start = ev.startDate ? new Date(`${String(ev.startDate).slice(0, 10)}T00:00:00`) : ev.year ? new Date(Number(ev.year), 0, 1) : null;
  return !!start && !Number.isNaN(start.getTime()) && now >= start;
}

/** The filters for a list of photos: All, then the tags in use (GALLERY_TAGS order, then any other), with counts. */
export function galleryFilters(photos = []) {
  const counts = new Map();
  for (const p of photos) if (p && p.tag) counts.set(p.tag, (counts.get(p.tag) || 0) + 1);
  const order = [...GALLERY_TAGS.filter((t) => counts.has(t)), ...[...counts.keys()].filter((t) => !GALLERY_TAGS.includes(t))];
  return [{ key: "All", n: photos.length }, ...order.map((t) => ({ key: t, n: counts.get(t) }))];
}
