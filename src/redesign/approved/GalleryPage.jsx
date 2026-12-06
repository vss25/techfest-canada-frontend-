import { useEffect, useMemo, useState } from "react";
import { client, urlFor } from "../../utils/sanity";
import { galleryFilters } from "../../lib/eventGallery";
import { PageHero } from "./NewLook";

/* An event's gallery page (Dec 6 2026, approved boards 19–20): /<city>/<year>/<type>/gallery, and
   /highlights/2026/gallery for Toronto 2026. The photos, tags, cover and credit come from Admin › Event pages ›
   Gallery; the highlights video is the event's first video in Admin › Videos. Click a photo to see it large
   (arrow keys, Escape). Styles: newLook.css "Event gallery". */
const act = (fn) => (e) => { if (e && e.preventDefault) e.preventDefault(); if (fn) fn(e); };
const PAGE = 24;
// The approved board's rhythm: a large photo, then smaller ones, a wide one now and then.
const shape = (i) => (i % 10 === 0 ? "big" : i % 10 === 5 ? "wide" : i % 10 === 3 ? "tall" : "");

function useEventVideo(eventId) {
  const [video, setVideo] = useState(null);
  useEffect(() => {
    if (!eventId) return undefined;
    let live = true;
    client.fetch(`*[_type == "video" && active != false && defined(videoId) && $ev in events[]._ref] | order(coalesce(order, 9999) asc, recordedOn desc)[0]{ title, provider, videoId, thumbnailUrl }`, { ev: eventId })
      .then((v) => { if (live) setVideo(v || null); }).catch(() => {});
    return () => { live = false; };
  }, [eventId]);
  return video;
}

function Video({ video }) {
  const [play, setPlay] = useState(false);
  const src = video.provider === "vimeo"
    ? `https://player.vimeo.com/video/${encodeURIComponent(video.videoId)}?autoplay=1&dnt=1`
    : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.videoId)}?autoplay=1&rel=0`;
  return (
    <article className="nx-evg-video">
      <div className="nx-evg-player">
        {play
          ? <iframe src={src} title={video.title || "Highlights video"} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          : (
            <button type="button" onClick={() => setPlay(true)} aria-label={`Play ${video.title || "the highlights video"}`}
              style={video.thumbnailUrl ? { backgroundImage: `url(${video.thumbnailUrl})` } : undefined}>
              <span aria-hidden="true">▶</span>
            </button>
          )}
      </div>
      <div className="nx-evg-vtext">
        <span className="nx-label">Highlights</span>
        <h2 className="nx-h2">{video.title || "The day in a few minutes"}</h2>
      </div>
    </article>
  );
}

export default function GalleryPage({ ev, label, title = "Gallery", back, onBack, next, onTickets, rail }) {
  const photos = useMemo(() => (ev && Array.isArray(ev.galleryPhotos) ? ev.galleryPhotos.filter((p) => p && p.asset) : []), [ev]);
  const filters = useMemo(() => galleryFilters(photos), [photos]);
  const [f, setF] = useState("All");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(-1);
  const list = useMemo(() => photos.filter((p) => f === "All" || p.tag === f), [photos, f]);
  const video = useEventVideo(ev && ev._id);
  const credit = String((ev && ev.galleryCredit) || "").trim();
  const cover = ev && ev.galleryCover && ev.galleryCover.asset ? ev.galleryCover : photos[0];
  const img = cover ? urlFor(cover).width(2000).quality(78).auto("format").url() : "";

  useEffect(() => {
    if (open < 0) return undefined;
    const key = (e) => {
      if (e.key === "Escape") setOpen(-1);
      if (e.key === "ArrowRight") setOpen((i) => (i + 1) % list.length);
      if (e.key === "ArrowLeft") setOpen((i) => (i - 1 + list.length) % list.length);
    };
    document.addEventListener("keydown", key);
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); html.style.overflow = before; };
  }, [open, list.length]);

  const cur = open >= 0 ? list[open] : null;
  const line = `${photos.length} photo${photos.length === 1 ? "" : "s"}${video ? " and the highlights video" : ""} from the day.${credit ? ` Photos by ${credit}.` : ""}`;
  return (
    <main className="nx-page">
      <PageHero img={img} label={label} title={title} line={line} back={back} onBack={onBack} />
      {rail}
      <section className="nx-s nx-evg"><div className="nx-wrap">
        {video ? <Video video={video} /> : null}
        <div className="nx-head nx-evg-head">
          {filters.length > 2 ? (
            <div className="nx-tabs" role="group" aria-label="Filter photos">
              {filters.map((x) => (
                <button key={x.key} type="button" aria-pressed={f === x.key} className={f === x.key ? "on" : ""}
                  onClick={() => { setF(x.key); setShown(PAGE); }}>{x.key} <span className="nx-evg-n">{x.n}</span></button>
              ))}
            </div>
          ) : <span />}
          {photos.length ? <span className="nx-evg-hint">Click any photo to see it large</span> : null}
        </div>
        {!photos.length ? <p className="nx-lead">Photos from this event will be here after it.</p> : null}
        <ul className="nx-evg-grid" key={f}>
          {list.slice(0, shown).map((p, i) => (
            <li key={p._key || p.asset._ref} className={shape(i)}>
              <button type="button" onClick={() => setOpen(i)} aria-label={p.alt || `Photo ${i + 1}${p.tag ? `, ${p.tag}` : ""}`}>
                <img src={urlFor(p).width(shape(i) === "big" || shape(i) === "wide" ? 1200 : 640).quality(75).auto("format").url()} alt={p.alt || ""} loading="lazy" />
                {p.tag ? <span>{p.tag}</span> : null}
              </button>
            </li>
          ))}
        </ul>
        {list.length > shown ? (
          <div className="nx-evg-more"><button type="button" className="nx-btn nx-ghost" onClick={() => setShown((n) => n + PAGE)}>Show more photos</button></div>
        ) : null}
      </div></section>
      {next ? (
        <section className="nx-s nx-evg-next" data-dark="1"><div className="nx-wrap">
          <div>
            <span className="nx-label">Next up</span>
            <h2 className="nx-h2">Be in the next one</h2>
            <p className="nx-lead">{next}</p>
          </div>
          {onTickets ? <a href="#" className="nx-btn nx-buy" onClick={act(onTickets)}>Get tickets</a> : null}
        </div></section>
      ) : null}
      {cur ? (
        <div className="nx-evg-box" role="dialog" aria-modal="true" aria-label="Photo viewer">
          <div className="nx-evg-bar">
            <span>{open + 1} / {list.length}</span>
            <span className="nx-evg-cap">{[cur.tag, cur.alt].filter(Boolean).join(" · ")}{credit ? ` · Photo: ${credit}` : ""}</span>
            <button type="button" className="nx-evg-x" onClick={() => setOpen(-1)} aria-label="Close">×</button>
          </div>
          <div className="nx-evg-stage">
            <button type="button" className="nx-evg-arrow" onClick={() => setOpen((i) => (i - 1 + list.length) % list.length)} aria-label="Previous photo">‹</button>
            <img src={urlFor(cur).width(2000).fit("max").quality(82).auto("format").url()} alt={cur.alt || ""} />
            <button type="button" className="nx-evg-arrow" onClick={() => setOpen((i) => (i + 1) % list.length)} aria-label="Next photo">›</button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
