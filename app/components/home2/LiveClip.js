"use client";
// A short silent looping clip laid over its still picture (14 Dec 2026): the home page's lit windows and the three
// steps. The picture shows first and stays underneath (snow still settles on it); the clip loads only when it comes
// near the screen, fades in once it is actually playing, and pauses off screen. Nobody who asks for less motion
// gets the clip.
import { useEffect, useRef, useState } from "react";

export default function LiveClip({ src, className = "" }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const v = ref.current; if (!v) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setOn(true); const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      else v.pause();
    }, { rootMargin: "200px 0px" });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} className={"live-clip " + className + (live ? " is-live" : "")} src={on ? src : undefined} muted loop playsInline
    preload="none" aria-hidden="true" tabIndex={-1} disablePictureInPicture onPlaying={() => setLive(true)} />;
}
