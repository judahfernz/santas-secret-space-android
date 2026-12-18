"use client";
// The closing band of the home page: a crackling fire with stockings on the mantel (a Higgsfield clip),
// with the last call to start a Secret Santa on top. Plays only while on screen; a still for reduced motion.
import { useEffect, useRef } from "react";

export default function Fireplace({ children }) {
  const v = useRef(null);
  useEffect(() => {
    const el = v.current; if (!el) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) el.play().catch(() => {}); else el.pause(); }, { rootMargin: "200px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <section className="fire">
      <div className="fire-in">{children}</div>
      <video ref={v} className="fire-vid" muted loop playsInline preload="none" poster="/art/fireplace.jpg" src="/art/fireplace.mp4" aria-hidden="true" />
    </section>
  );
}
