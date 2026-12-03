/* =========================================================
   The venue's map in the approved design's map box (Dec 2 2026, the owner: "Put the map here.. instead of blank
   box"). Google's free embed (no API key, no cost), loaded only when the box nears the screen. It fills the
   design's box (whose label span is the positioned parent) and keeps its rounded corners. Shown once an event
   has a named venue (LiveSite.jsx / LivePhone.jsx); before that the box keeps the design's "A map appears
   here when the venue is announced."
========================================================= */

const venueMapSrc = (query) =>
  query ? `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&hl=en&output=embed` : "";

export default function VenueMap({ query, title, radius = 16 }) {
  const src = venueMapSrc(query);
  if (!src) return null;
  return (
    <span style={{ position: "absolute", inset: 0, borderRadius: radius, overflow: "hidden", display: "block", background: "#E8E5F1" }}>
      <iframe src={src} title={title || `Map: ${query}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
    </span>
  );
}
