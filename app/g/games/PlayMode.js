"use client";
import { useEffect, useRef, useState } from "react";
import "./play-mode.css";

// Full-screen play on a phone (17 Dec 2026): for Genius 10 and Live Tombola. Hides the site's top bar, the page header,
// the trail and the group tabs, asks the browser for full screen (where it allows it; iPhones don't, so the page just
// fills the screen), keeps the screen awake, and lets the game lay itself out to fit one screen with every button in
// view (play-mode.css). Remembered per game on this phone for the visit, so a reload comes back to it.
export function usePlayMode(key) {
  const [on, setOn] = useState(false);
  const lock = useRef(null), wasFull = useRef(false);
  useEffect(() => { try { if (sessionStorage.getItem("ss-play-" + key) === "1") setOn(true); } catch {} }, [key]);
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("play", on);
    try { sessionStorage.setItem("ss-play-" + key, on ? "1" : "0"); } catch {}
    if (on) {
      const ask = () => { try { navigator.wakeLock && navigator.wakeLock.request("screen").then(l => { lock.current = l; }).catch(() => {}); } catch {} };
      ask();
      const vis = () => { if (document.visibilityState === "visible") ask(); };
      document.addEventListener("visibilitychange", vis);
      return () => { document.removeEventListener("visibilitychange", vis); try { lock.current && lock.current.release(); } catch {} lock.current = null; html.classList.remove("play"); };
    }
    return () => html.classList.remove("play");
  }, [on, key]);
  useEffect(() => {
    // Leaving the browser's full screen (Esc, the back gesture) leaves play mode too.
    const f = () => { if (document.fullscreenElement) wasFull.current = true; else if (wasFull.current) { wasFull.current = false; setOn(false); } };
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const enter = () => {
    setOn(true);
    // 19 Dec 2026 (Judah): no longer asks for the phone's own full screen. Chrome then shows "to exit full screen, drag
    // from the top" over the bottom of the screen for a few seconds, covering the game's buttons. The game fills the page anyway.
    setTimeout(() => window.scrollTo(0, 0), 60);
  };
  const exit = () => { setOn(false); try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch {} };
  return { on, enter, exit };
}

// The button that starts it, and the slim bar at the top while it's on.
export function PlayButton({ onClick, children = "Play full screen" }) {
  return <button type="button" className="pm-go" onClick={onClick}><span aria-hidden="true">⛶</span> {children}</button>;
}
export function PlayBar({ title, sub, onExit }) {
  return (
    <div className="pm-bar">
      <span className="pm-title"><b>{title}</b>{sub ? <small>{sub}</small> : null}</span>
      <button type="button" className="pm-exit" onClick={onExit} aria-label="Leave full screen"><span aria-hidden="true">✕</span> Exit</button>
    </div>
  );
}

// The tools row of a game in progress (UI kit v1, 18 Dec 2026): optional switches on the left, full screen on the
// right, all small icon-size buttons in one line, so the game starts high on the screen.
export function GameTools({ children, onFull, label = "Play full screen", right = null }) {
  return (
    <div className="gt-row">
      <div className="gt-left">{children}</div>
      {right}
      {onFull && <button type="button" className="gt-full" onClick={onFull} aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg><span>Full screen</span></button>}
    </div>
  );
}
