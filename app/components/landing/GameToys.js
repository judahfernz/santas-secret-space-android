"use client";
// Little moving demos for the game pages (13 Dec 2026). Pictures only: nothing is saved or sent.
// HousieToy: a ticket while balls are called; matching numbers get daubed. SketchToy: a snowman draws itself while
// guesses pop up. Both start when they scroll into view and stay still for anyone who asks for less motion.
import { useEffect, useRef, useState } from "react";

function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return [ref, seen];
}
const still = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A fixed, valid-looking ticket: 3 rows × 9 columns, 5 numbers a row, each column's numbers in its tens.
const TICKET = [
  [4, null, 23, null, 41, null, 62, null, 85],
  [null, 15, 27, 36, null, 58, null, 77, null],
  [8, null, null, 39, 47, null, 66, null, 90]
];
const CALLS = [27, 52, 4, 66, 13, 41, 85, 70, 23, 36, 8, 90];

export function HousieToy() {
  const [ref, seen] = useSeen();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (still()) { setN(CALLS.length); return; }
    const t = setInterval(() => setN(x => (x >= CALLS.length ? 0 : x + 1)), 1100);
    return () => clearInterval(t);
  }, [seen]);
  const called = CALLS.slice(0, n);
  const ball = called.at(-1);
  return (
    <div className="toy-housie" ref={ref} aria-hidden="true">
      <div className="th-cage"><span key={n} className={"th-ball" + (ball ? " on" : "")}>{ball || "?"}</span><small>{called.length} of 90 called</small></div>
      <div className="th-ticket">
        {TICKET.map((row, r) => <div key={r} className="th-row">{row.map((v, c) => <span key={c} className={(v ? "" : "blank ") + (v && called.includes(v) ? "hit" : "")}>{v || ""}</span>)}</div>)}
      </div>
    </div>
  );
}

const GUESSES = [["Aunt Rosa", "A cloud?"], ["Kabir", "Ice cream!"], ["Mia", "SNOWMAN ✓"]];
export function SketchToy() {
  const [ref, seen] = useSeen();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (still()) { setT(100); return; }
    const id = setInterval(() => setT(x => (x >= 110 ? 0 : x + 1)), 70);
    return () => clearInterval(id);
  }, [seen]);
  const p = k => Math.max(0, Math.min(1, (t - k) / 18)); // each stroke takes 18 ticks
  const dash = (len, k) => ({ strokeDasharray: len, strokeDashoffset: len * (1 - p(k)) });
  const shown = GUESSES.filter((_, i) => t > 40 + i * 22);
  return (
    <div className="toy-sketch" ref={ref} aria-hidden="true">
      <svg viewBox="0 0 200 200" className="ts-pad">
        <circle cx="100" cy="140" r="42" fill="none" stroke="#1C2B25" strokeWidth="4" style={dash(264, 0)} />
        <circle cx="100" cy="74" r="28" fill="none" stroke="#1C2B25" strokeWidth="4" style={dash(176, 16)} />
        <path d="M90 70h1M110 70h1" stroke="#1C2B25" strokeWidth="6" strokeLinecap="round" style={dash(4, 32)} />
        <path d="M100 78l18 5-18 4" fill="none" stroke="#E07A2E" strokeWidth="4" strokeLinejoin="round" style={dash(40, 40)} />
        <path d="M80 50h40M86 50V30h28v20" fill="none" stroke="#C0283C" strokeWidth="4" strokeLinejoin="round" style={dash(110, 52)} />
        <path d="M60 118l-26-16M140 118l26-16" stroke="#7A5230" strokeWidth="4" strokeLinecap="round" style={dash(64, 66)} />
      </svg>
      <div className="ts-guesses">{shown.map(([who, g], i) => <span key={i} className={g.includes("✓") ? "right" : ""}><b>{who}</b>{g}</span>)}</div>
    </div>
  );
}
