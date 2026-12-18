"use client";
// A test page for the new photo-real sleigh, side by side with the drawn one. Not linked from the site.
import { useState } from "react";
import "./sleigh.css";

const rnd = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: rnd(i + 1) * 100, y: rnd(i + 101) * 62, r: 0.6 + rnd(i + 201) * 1.1, d: rnd(i + 301) * 3,
}));

export default function SleighPreview() {
  const [v, setV] = useState("new");
  return (
    <main className="sp">
      <div className="sp-sky">
        {STARS.map((s, i) => <i key={i} className="sp-star" style={{ left: s.x + "%", top: s.y + "%", width: s.r * 2, height: s.r * 2, animationDelay: s.d + "s" }} />)}
        <div className="sp-moon" />
        {v === "new" ? (
          <div className="sp-path"><div className="sp-bob">
            <img src="/art/sleigh.png" alt="" className="sp-team" />
            <span className="sp-trail" />
          </div></div>
        ) : (
          <div className="sp-path sp-old"><svg viewBox="-10 -30 240 60" width="260"><g fill="#F4E3B1">
            {[0, 70].map(dx => <g key={dx} transform={`translate(${140 + dx} 0)`}>
              <ellipse rx="22" ry="9" /><path d="M18 -4 l12 -10 l4 4 l-6 6 z" />
              <path d="M30 -14 l4 -10 M30 -14 l-3 -10 M33 -20 l5 -2" stroke="#F4E3B1" strokeWidth="2" />
              <path d="M-14 6 l-6 14 M-6 7 l2 14 M8 7 l-4 14 M14 6 l8 12" stroke="#F4E3B1" strokeWidth="3" strokeLinecap="round" />
            </g>)}
            <path d="M20 -6 L60 -6 L66 10 L12 10 Z M8 16 Q38 22 74 14" fill="#C0283C" stroke="#F4E3B1" strokeWidth="3" />
          </g></svg></div>
        )}
        <div className="sp-hills" />
      </div>
      <div className="sp-bar">
        <p>Sleigh test — one Higgsfield picture (about 2 credits), moved with CSS.</p>
        <div className="sp-tog" role="group" aria-label="Which sleigh">
          <button aria-pressed={v === "new"} onClick={() => setV("new")}>New</button>
          <button aria-pressed={v === "old"} onClick={() => setV("old")}>Current</button>
        </div>
      </div>
    </main>
  );
}
