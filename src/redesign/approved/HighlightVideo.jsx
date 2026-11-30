import React, { useEffect, useRef, useState } from "react";

/* The Toronto 2026 highlight video (Nov 30 2026, the owner: "Upload this in 2026 toronto one.. along with good UX with
   ability to mute/unmute video"). One 1080p MP4 from Sanity's CDN (2.5 Mbps, ~49 MB), with a frame from the event as
   its thumbnail. Nothing downloads until the visitor presses play (preload="none"), so the page stays light.
   Plays with sound when started; mute / unmute, play / pause, a seek bar, the time and full screen sit in a bar
   along the bottom (always visible on phones, on hover or focus on computers). Space / K toggles play, M mutes,
   F goes full screen. Styles: .nx-hv in newLook.css. */
const fmt = (s) => { const t = Math.max(0, Math.floor(s || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

export default function HighlightVideo({ src, poster, title, radius = 16 }) {
  const box = useRef(null);
  const vid = useRef(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [ended, setEnded] = useState(false);

  const start = () => { const v = vid.current; if (!v) return; setStarted(true); setEnded(false); v.muted = muted; v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}); }); };
  const toggle = () => { const v = vid.current; if (!v) return; if (!started || v.paused || v.ended) start(); else v.pause(); };
  const toggleMute = () => { const v = vid.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); };
  const full = () => { const el = box.current, v = vid.current; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (el && el.requestFullscreen) el.requestFullscreen().catch(() => {}); else if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen(); };
  const seek = (e) => { const v = vid.current; if (!v || !dur) return; v.currentTime = (Number(e.target.value) / 1000) * dur; setTime(v.currentTime); };

  // Pause when it scrolls out of view, so it never plays unseen.
  useEffect(() => {
    const v = vid.current;
    if (!v || !("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !v.paused) v.pause(); }, { threshold: 0.15 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const onKey = (e) => {
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") { e.preventDefault(); toggle(); }
    else if (k === "m") { e.preventDefault(); toggleMute(); }
    else if (k === "f") { e.preventDefault(); full(); }
  };

  return (
    <div ref={box} className={`nx-hv${started ? " is-on" : ""}${playing ? " is-playing" : ""}`} style={{ borderRadius: radius }} onKeyDown={onKey}>
      <video ref={vid} src={src} poster={poster} preload="none" playsInline aria-label={title}
        onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setEnded(true); }}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)} onDurationChange={(e) => setDur(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)} />
      {!started || ended ? (
        <button type="button" className="nx-hv-big" onClick={start} aria-label={ended ? `Watch ${title} again` : `Play ${title}, with sound`}>
          <span className="nx-hv-ring" aria-hidden="true">
            {ended
              ? <svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" fill="currentColor" /></svg>
              : <svg viewBox="0 0 24 24" width="34" height="34"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>}
          </span>
          <span className="nx-hv-cta">{ended ? "Watch again" : "Watch the highlights"}<small>{dur ? fmt(dur) : "2:30"} · sound on</small></span>
        </button>
      ) : null}
      {started ? (
        <div className="nx-hv-bar">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
            {playing
              ? <svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>
              : <svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>}
          </button>
          <button type="button" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} className="nx-hv-mute">
            {muted
              ? <svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9v6h4l5 4V5L8 9zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z" fill="currentColor" /></svg>
              : <svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9v6h4l5 4V5L8 9zm11.5 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5zm-2-7.7v2.1a7 7 0 0 1 0 11.2v2.1a9 9 0 0 0 0-15.4z" fill="currentColor" /></svg>}
            <span>{muted ? "Unmute" : "Mute"}</span>
          </button>
          <input type="range" min="0" max="1000" step="1" value={dur ? Math.round((time / dur) * 1000) : 0} onChange={seek} aria-label="Seek" className="nx-hv-seek" />
          <span className="nx-hv-time">{fmt(time)} / {fmt(dur)}</span>
          <button type="button" onClick={full} aria-label="Full screen">
            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 9V5h4V3H3v6zm10-6v2h4v4h2V3zM5 15H3v6h6v-2H5zm14 4h-4v2h6v-6h-2z" fill="currentColor" /></svg>
          </button>
        </div>
      ) : null}
    </div>
  );
}
