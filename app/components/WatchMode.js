"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  // Casting (19 Dec 2026): a pass link the TV can open without signing in, the open cast (Chrome on a computer), and
  // the help sheet for phones. "tv" is set when this screen itself is the TV (opened from a pass): no cast button there.
  const [pass, setPass] = useState(null);
  const [castOpen, setCastOpen] = useState(false);
  const [casting, setCasting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isTv, setIsTv] = useState(false);
  const conn = useRef(null);
  const [castReady, setCastReady] = useState(false);
  const castSession = useRef(null);
  useEffect(() => {
    const w = isWatch();
    setOn(w);
    document.documentElement.classList.toggle("watching", w);
    const q = new URLSearchParams(window.location.search);
    if (w && q.get("tv") === "1") { setIsTv(true); setBig(true); }
    try { if (w && localStorage.getItem("ss-watch-tv") === "1") setBig(true); } catch {}
    // Ask for the pass straight away, so the Cast button can open Chrome's cast picker in the same tap.
    if (w && q.get("tv") !== "1") fetch("/api/watch-pass", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: window.location.pathname }) })
      .then(r => r.ok ? r.json() : null).then(j => { if (j && j.url) { setPass(j.url); if (j.castApp) loadCast(j.castApp); } }).catch(() => {});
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
  // Native cast (20 Dec 2026): with a Google Cast receiver app set up (CAST_APP_ID), Chrome on Android and on a
  // computer opens its own list of Chromecasts on the network. The TV then loads /cast-receiver and shows the pass link.
  function loadCast(appId) {
    if (typeof window === "undefined" || window.__ssCastLoading) return;
    window.__ssCastLoading = true;
    window.__onGCastApiAvailable = ok => {
      if (!ok || !window.cast || !window.cast.framework) return;
      try {
        window.cast.framework.CastContext.getInstance().setOptions({ receiverApplicationId: appId, autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
        setCastReady(true);
      } catch {}
    };
    const sc = document.createElement("script");
    sc.src = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1"; sc.async = true;
    document.head.appendChild(sc);
  }
  function nativeCast() {
    const ctx = window.cast.framework.CastContext.getInstance();
    if (castSession.current) { try { ctx.endCurrentSession(true); } catch {} castSession.current = null; setCasting(false); return; }
    ctx.requestSession().then(() => {
      const ses = ctx.getCurrentSession(); castSession.current = ses; setCasting(true);
      ses.sendMessage("urn:x-cast:space.santassecret.watch", { url: pass }).catch(() => {});
      ses.addEventListener && ctx.addEventListener(window.cast.framework.CastContextEventType.SESSION_STATE_CHANGED, e => {
        if (e.sessionState === "SESSION_ENDED") { castSession.current = null; setCasting(false); }
      });
    }).catch(e => { if (e !== "cancel" && !(e && e.code === "cancel")) setCastOpen(true); });
  }
  // Cast: Chrome on a computer casts the pass link to a Chromecast in one tap; elsewhere, the help sheet.
  function cast() {
    if (castReady && pass) return nativeCast();
    if (casting && conn.current) { try { conn.current.terminate(); } catch {} conn.current = null; setCasting(false); return; }
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (pass && !mobile && typeof window.PresentationRequest === "function") {
      try {
        const req = new window.PresentationRequest([pass]);
        req.start().then(c => {
          conn.current = c; setCasting(true);
          c.onterminate = c.onclose = () => { conn.current = null; setCasting(false); };
        }).catch(e => { if (!e || (e.name !== "NotAllowedError" && e.name !== "AbortError")) setCastOpen(true); });
        return;
      } catch {}
    }
    setCastOpen(true);
  }
  async function copyPass() {
    if (!pass) return;
    try { await navigator.clipboard.writeText(pass); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {}
  }
  const stop = () => { const u = new URL(window.location.href); u.searchParams.delete("watch"); window.location.href = u.pathname + u.search + u.hash; };
  // A small pill in the corner (17 Dec 2026; it used to be a wide bar that covered the bottom of the game).
  return (
    <div className={"wm-bar" + (awake ? "" : " sleepy")} role="region" aria-label="Watching">
      <span className="wm-eye" aria-hidden="true">👀</span>
      <span className="wm-text">Watching</span>
      <button type="button" className="wm-ic" onClick={full} aria-label={big ? "Exit full screen" : "Full screen"} title={big ? "Exit full screen" : "Full screen"}>{big ? "🗗" : "⛶"}</button>
      {!isTv && <button type="button" className={"wm-ic" + (casting ? " on" : "")} onClick={cast} aria-label={casting ? "Stop casting" : "Cast to a TV"} title={casting ? "Stop casting" : "Cast to a TV"}>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" /><path d="M2 12a9 9 0 0 1 8 8" /><path d="M2 16a5 5 0 0 1 4 4" /><path d="M2 20h.01" /></svg>
      </button>}
      <button type="button" className="wm-ic" onClick={stop} aria-label="Stop watching" title="Stop watching">✕</button>
      {castOpen && createPortal(<div className="wm-sheet-back" onClick={() => setCastOpen(false)}>
        <div className="wm-sheet" role="dialog" aria-modal="true" aria-labelledby="wm-cast-h" onClick={e => e.stopPropagation()}>
          <div className="wm-sheet-head"><h2 id="wm-cast-h">Put the game on a TV</h2><button type="button" className="wm-ic" onClick={() => setCastOpen(false)} aria-label="Close">✕</button></div>
          <ol>
            <li><b>Android phone to a Chromecast or Google TV:</b> swipe down from the top twice and tap <b>Cast</b> or <b>Screen cast</b> (on Samsung, <b>Smart View</b>), then pick your TV. Or open the Google Home app, tap your TV and tap <b>Cast my screen</b>. Your whole screen shows on the TV, so keep this page open.</li>
            <li><b>Computer with Chrome:</b> tap the cast button again, or open Chrome’s <b>⋮</b> menu → <b>Cast…</b> and pick your TV.</li>
            <li><b>iPhone or iPad:</b> to an Apple TV or AirPlay TV, open Control Centre → <b>Screen Mirroring</b>. iPhones can’t cast to a Chromecast; use the TV link below instead.</li>
            <li><b>A TV or laptop with its own browser:</b> open the TV link there. It shows this game without signing in, for watching only, for 8 hours.</li>
          </ol>
          {pass ? <button type="button" className="btn gold wide" onClick={copyPass}>{copied ? "Copied! Open it on the TV" : "Copy the TV link"}</button>
            : <p className="wm-note">The TV link isn’t ready. Check you’re signed in and in this group.</p>}
          <p className="wm-note">Only share the TV link with your family: anyone with it can watch this group’s live games for 8 hours.</p>
        </div>
      </div>, document.body)}
    </div>
  );
}
