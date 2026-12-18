"use client";
// "Run one in three steps", each with a real picture. The cards turn over into view as you scroll to them.
import { useEffect, useRef } from "react";

const STEPS = [
  ["/art/step-hat.webp", "Create your Secret Santa", "Give it a name, a budget, the exchange day and when names should be drawn. Or start a family group and run it every year."],
  ["/art/step-tag.webp", "Share your invite link", "Drop it in the family WhatsApp, or show the QR code at dinner. People join with just their name and email."],
  ["/art/step-open.webp", "Draw names", "Tap once, or let it draw on the date you set. Everyone gets an email with their person."],
];
export default function Steps() {
  const ref = useRef(null);
  useEffect(() => {
    const ol = ref.current; if (!ol) return;
    if (typeof IntersectionObserver === "undefined") { ol.classList.add("in"); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.25 });
    ol.querySelectorAll("li").forEach(li => io.observe(li));
    return () => io.disconnect();
  }, []);
  return (
    <ol className="organize pics" ref={ref}>
      {STEPS.map(([img, t, p], i) => <li key={t} style={{ "--i": i }}>
        <img src={img} alt="" width="640" height="480" loading="lazy" />
        <div><span className="num">{i + 1}</span><b>{t}</b><p>{p}</p></div>
      </li>)}
    </ol>
  );
}
