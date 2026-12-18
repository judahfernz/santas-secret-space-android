"use client";
// Days, hours, minutes and seconds to Christmas Day (midnight, the visitor's own time), as flip cards.
import { useEffect, useState } from "react";

function left() {
  const now = new Date();
  let xmas = new Date(now.getFullYear(), 11, 25);
  if (now >= new Date(now.getFullYear(), 11, 26)) xmas = new Date(now.getFullYear() + 1, 11, 25);
  const ms = Math.max(0, xmas - now);
  return { on: ms === 0, d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 };
}
function Flip({ v, label }) {
  const t = String(v).padStart(2, "0");
  return <span className="cd-unit"><span className="cd-card" key={t}>{t}</span><small>{label}</small></span>;
}
export default function Countdown() {
  const [t, setT] = useState(null);
  useEffect(() => { setT(left()); const id = setInterval(() => setT(left()), 1000); return () => clearInterval(id); }, []);
  if (!t) return <div className="cd" aria-hidden="true" />;
  if (t.on) return <div className="cd"><b className="cd-today">It’s Christmas Day 🎄</b></div>;
  return (
    <div className="cd" role="timer" aria-label={`${t.d} days until Christmas`}>
      <span className="cd-label">Christmas in</span>
      <Flip v={t.d} label={t.d === 1 ? "day" : "days"} /><Flip v={t.h} label="hrs" /><Flip v={t.m} label="min" /><Flip v={t.s} label="sec" />
    </div>
  );
}
