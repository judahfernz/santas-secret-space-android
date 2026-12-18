"use client";
// The reindeer team crossing the night sky at the top of every big header (classic look only).
// Browsers that can play see-through video get the galloping clip; Safari and iPhones get the still picture,
// which bobs along the same path. Hidden for reduced motion and in the slim inner-page header (see motion.css).
import { useEffect, useRef, useState } from "react";

export default function SleighFlight() {
  const [mode, setMode] = useState(null);
  const vid = useRef(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    const apple = /iPhone|iPad|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR|SamsungBrowser/.test(ua));
    const save = navigator.connection && navigator.connection.saveData;
    const can = document.createElement("video").canPlayType('video/webm; codecs="vp9"');
    setMode(!apple && !save && can ? "video" : "img");
  }, []);
  // Only play while the header is on screen.
  useEffect(() => {
    const v = vid.current;
    if (!v || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
    io.observe(v);
    return () => io.disconnect();
  }, [mode]);
  if (!mode) return null;
  return (
    <div className={"sleigh-fly " + mode} aria-hidden="true">
      <div className="sf-bob">
        {mode === "video"
          ? <video ref={vid} src="/art/sleigh-gallop.webm" autoPlay muted loop playsInline preload="auto" onError={() => setMode("img")} />
          : <img src="/art/sleigh.webp" alt="" width="900" height="204" />}
      </div>
    </div>
  );
}
