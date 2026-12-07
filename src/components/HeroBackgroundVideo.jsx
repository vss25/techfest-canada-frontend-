import { useEffect, useRef, useState } from "react";
import { heroStillOnly, heroVideoSrc } from "../lib/siteFiles";

/* =========================================================
   An event's hero video (Nov 24 2026), laid over the city photo and sized exactly like it (absolute, inset 0,
   object-fit: cover, the photo's focal point), so it fills the hero at any screen size. Kept cheap:
   - Data saver and reduced motion never request it (heroStillOnly): they keep the photo. Phones and tablets play
     it only when staff chose "Video" for the event (anyDevice), otherwise they keep the photo too.
   - It's requested only after the page has loaded (the photo is the first paint), and fades in once it plays.
   - It pauses when scrolled away or the tab is hidden, and plays again when it's back.
   - One small file (≤ 1080p, ≤ 20 s, silent: admin cms/heroVideoPrep.js) from Sanity's CDN, cached by browsers.
   - mobileSrc (Dec 2 2026, the owner: "I also have a mobile version of the video"): a portrait cut for screens
     taller than they are wide (phones, upright tablets), so a phone doesn't crop a wide video to a sliver and
     stretch it. Wide screens keep src. Turning the device swaps the file.
========================================================= */

const TALL = "(max-aspect-ratio: 1/1)";
/* holdEnd (Dec 6 2026, the owner: the TTFC logo appears once the home video ends on the lit-up flagship event,
   desktop and large screens only): on screens at least 1024 px wide the video plays once and stays on its last
   frame, then tells the page (window event HERO_ENDED; window.__ttfcHeroEnded for anything that mounts later).
   Phones and tablets keep the loop. */
export const HERO_ENDED = "ttfc:hero-ended";
/* Timing (Dec 6 2026, the owner: "appear immediately after Toronto 2027 flagship appears"). The home video's
   "TTFC 2027 · The Flagship Event" title is fully lit at about 9.3 s, and its last second fades to black, so the
   logo is cued at CUE_AT and the video stops at HOLD_AT, still lit. Both are fractions of the video's length
   (9.3 / 16.9 s and 15.5 / 16.9 s), so a re-cut of similar shape keeps working. */
const CUE_AT = 0.55;
const HOLD_AT = 0.92;
const cue = () => { if (!window.__ttfcHeroEnded) { window.__ttfcHeroEnded = true; window.dispatchEvent(new Event(HERO_ENDED)); } };
const LARGE = "(min-width: 1024px)";
const isLarge = () => { try { return !!window.matchMedia?.(LARGE).matches && !isTall(); } catch { return false; } };
const isTall = () => { try { return !!window.matchMedia?.(TALL).matches; } catch { return false; } };

export default function HeroBackgroundVideo({ src, mobileSrc, position = "center", anyDevice = false, onPlaying, holdEnd = false }) {
  const wide = heroVideoSrc(src);
  const tallUrl = heroVideoSrc(mobileSrc);
  const [tall, setTall] = useState(() => (typeof window !== "undefined" && isTall()));
  const url = (tall && tallUrl) || wide;
  const ref = useRef(null);
  const [ready, setReady] = useState(false);   // allowed and the page has loaded: render the <video>
  const [playing, setPlaying] = useState(false);
  const [once] = useState(() => holdEnd && typeof window !== "undefined" && isLarge());
  const ended = useRef(false);
  // The device turned: the other cut, faded in again once it plays.
  useEffect(() => {
    if (!tallUrl || !window.matchMedia) return undefined;
    const mq = window.matchMedia(TALL);
    const on = () => { setPlaying(false); setTall(mq.matches); };
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, [tallUrl]);

  // Give it key={src}: a new video is a new component, so nothing here resets by hand.
  useEffect(() => {
    if (!url || heroStillOnly({ anyDevice })) return undefined;
    let cancelled = false;
    let idle = 0;
    const go = () => {
      const start = () => { if (!cancelled) setReady(true); };
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(start, { timeout: 2000 });
      else idle = window.setTimeout(start, 300);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", go);
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
    };
  }, [url, anyDevice]);

  // Pause off screen and in a hidden tab.
  useEffect(() => {
    const v = ref.current;
    if (!ready || !v) return undefined;
    let visible = true;
    const sync = () => {
      if (ended.current) return;   // held on its lit frame
      if (visible && !document.hidden) v.play().catch(() => {});
      else v.pause();
    };
    const io = "IntersectionObserver" in window
      ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { threshold: 0.05 })
      : null;
    io?.observe(v);
    document.addEventListener("visibilitychange", sync);
    return () => { io?.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, [ready, url]);

  // holdEnd: the logo at CUE_AT, and the video held at HOLD_AT (checked every frame while it plays).
  useEffect(() => {
    const v = ref.current;
    if (!once || !ready || !v) return undefined;
    let raf = 0;
    const tick = () => {
      const d = v.duration;
      if (d && Number.isFinite(d)) {
        if (v.currentTime >= d * CUE_AT) cue();
        if (v.currentTime >= d * HOLD_AT) { ended.current = true; v.pause(); cue(); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [once, ready, url]);

  if (!ready) return null;
  return (
    <video
      key={url}
      ref={ref}
      src={url}
      muted
      loop={!once}
      autoPlay
      playsInline
      disablePictureInPicture
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => { setPlaying(true); onPlaying?.(); }}
      onError={() => setReady(false)}
      onEnded={once ? () => { ended.current = true; cue(); } : undefined}
      style={{
        position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: position,
        opacity: playing ? 1 : 0, transition: "opacity .8s ease", pointerEvents: "none",
      }}
    />
  );
}
