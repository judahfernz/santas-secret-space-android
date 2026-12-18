"use client";
import { useEffect, useState } from "react";
import "./watch.css";

// Watching a live game (13 Dec 2026): open any live game with ?watch=1 (the Watch button on the Live now strip).
// While watching, this page asks the server for the onlooker's view (no one's own cards, tickets or secret words)
// and sends no moves at all, so tapping around can't change the game. "Full screen" hides everything except
// the game and makes it big, for a laptop plugged into a TV. Works for every live game without changing them.
const isWatch = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("watch") === "1";

// Patched once, as early as possible (before any game asks for its state). It only does anything on a ?watch=1 page.
if (typeof window !== "undefined" && !window.__ssWatchFetch) {
  window.__ssWatchFetch = true;
  const real = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    try {
      const url = typeof input === "string" ? input : input && input.url;
      if (isWatch() && url && /^\/api\/(groups|games)\//.test(url.replace(window.location.origin, ""))) {
        const method = String((init && init.method) || (typeof input !== "string" && input.method) || "GET").toUpperCase();
        if (method !== "GET") return Promise.resolve(new Response(JSON.stringify({ error: "You’re watching. Open the game without “Watch” to play." }), { status: 409, headers: { "Content-Type": "application/json" } }));
        const u = new URL(url, window.location.origin);
        u.searchParams.set("watch", "1");
        return real(u.pathname + u.search, init);
      }
    } catch {}
    return real(input, init);
  };
}

export default function WatchMode() {
  const [on, setOn] = useState(false);
  const [big, setBig] = useState(false);
  const [awake, setAwake] = useState(true);   // on a TV the pill fades away after a few quiet seconds (17 Dec 2026)
  useEffect(() => {
    const w = isWatch();
    setOn(w);
    document.documentElement.classList.toggle("watching", w);
    try { if (w && localStorage.getItem("ss-watch-tv") === "1") setBig(true); } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("tv", on && big);
    try { localStorage.setItem("ss-watch-tv", big ? "1" : "0"); } catch {}
  }, [on, big]);
  useEffect(() => {
    let was = false;
    const f = () => { if (document.fullscreenElement) was = true; else if (was) { was = false; setBig(false); } };   // Esc leaves full screen too
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  useEffect(() => {
    if (!on) return;
    let t = 0;
    const wake = () => { setAwake(true); clearTimeout(t); t = setTimeout(() => setAwake(false), 3500); };
    wake();
    const ev = ["pointermove", "pointerdown", "keydown", "touchstart"];
    ev.forEach(e => window.addEventListener(e, wake, { passive: true }));
    return () => { clearTimeout(t); ev.forEach(e => window.removeEventListener(e, wake)); };
  }, [on, big]);
  if (!on) return null;
  function full() {
    const el = document.documentElement;
    if (!big) { setBig(true); if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); setTimeout(() => window.scrollTo(0, 0), 150); }
    else { setBig(false); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); }
  }
  const stop = () => { const u = new URL(window.location.href); u.searchParams.delete("watch"); window.location.href = u.pathname + u.search + u.hash; };
  // A small pill in the corner (17 Dec 2026; it used to be a wide bar that covered the bottom of the game).
  return (
    <div className={"wm-bar" + (awake ? "" : " sleepy")} role="region" aria-label="Watching">
      <span className="wm-eye" aria-hidden="true">👀</span>
      <span className="wm-text">Watching</span>
      <button type="button" className="wm-ic" onClick={full} aria-label={big ? "Exit full screen" : "Full screen"} title={big ? "Exit full screen" : "Full screen"}>{big ? "🗗" : "⛶"}</button>
      <button type="button" className="wm-ic" onClick={stop} aria-label="Stop watching" title="Stop watching">✕</button>
    </div>
  );
}
