"use client";
// "This season so far": real counts from our own database (/api/pulse). Hidden until there are at least 50 people,
// so it never shows a small number. No made-up figures.
import { useEffect, useState } from "react";

const MIN = 50;
function Count({ to }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(to); return; }
    let raf, t0;
    const tick = t => { t0 = t0 || t; const k = Math.min(1, (t - t0) / 1400); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [to]);
  return <b>{v.toLocaleString()}</b>;
}
export default function Pulse() {
  const [p, setP] = useState(null);
  useEffect(() => { fetch("/api/pulse").then(r => r.json()).then(setP).catch(() => {}); }, []);
  if (!p || p.people < MIN) return null;
  return (
    <section className="pulse" aria-label="This season so far">
      <span className="pulse-dot" aria-hidden="true" />
      <p><Count to={p.santas} /> Secret Santas started and <Count to={p.people} /> people in, this season so far.</p>
    </section>
  );
}
