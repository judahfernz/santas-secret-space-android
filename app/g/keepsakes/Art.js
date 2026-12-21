"use client";
// Keepsake art (22 Dec 2026, Judah: "a really kick-ass UI… a jar animation with wishes falling in… the time capsule
// needs something cool"). Drawn in SVG, animated with CSS, and still under reduced motion.
//  • Jar: a glass jar with a cork lid, filled with one paper lucky-star per wish. A new wish falls in through the neck,
//    the lid wobbles and sparkles burst. When it opens, the lid lifts off and stars float out.
//  • Chest: a pine-and-gold time capsule with a letter slot, a padlock and a glowing seam. A new entry is a letter that
//    drops into the slot; the padlock clinks. When it opens, the lid swings up, light pours out, letters rise.
//  • Flip clock: a countdown to the opening, digits flipping like an old station board.
import { useEffect, useMemo, useState } from "react";
import "./art.css";

const COLORS = ["#E3B95A", "#E8384B", "#FFF4D6", "#5FBF8F", "#F4A3B4", "#7DB7E8", "#FFD25E", "#C9A2F0"];
const rnd = i => { const x = Math.sin(i * 9301 + 49297) * 233280; return x - Math.floor(x); };
// Where wish number i settles in the jar (rows from the bottom, offset like a pile).
function slot(i, k = 1) {
  const per = Math.floor(9 / k), row = Math.floor(i / per), col = i % per, w = 19 * k;
  const x = 44 + (k - 1) * 8 + col * w + (row % 2) * w / 2 + (rnd(i) - 0.5) * 6;
  const y = 290 - (k - 1) * 6 - row * 14 * k - rnd(i + 7) * 5;
  return { x: Math.min(200 - (k - 1) * 8, x), y, r: Math.round((rnd(i + 3) - 0.5) * 80), c: COLORS[i % COLORS.length], k };
}
// Bigger stars while the jar is emptier, so it never looks bare; smaller as it fills.
const sizeFor = n => n <= 12 ? 1.7 : n <= 24 ? 1.45 : n <= 40 ? 1.2 : 1;
const STAR = (() => {
  const pts = [];
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 4.6 : 9; pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`); }
  return pts.join(" ");
})();
function Star({ c }) {
  return <g><polygon points={STAR} fill={c} stroke={c} strokeWidth="3" strokeLinejoin="round" /><circle cx="-2.5" cy="-3" r="1.8" fill="#fff" opacity=".55" /></g>;
}

const JAR = "M84 56 L84 70 C84 82 30 84 30 114 L30 270 C30 293 50 304 74 304 L166 304 C190 304 210 293 210 270 L210 114 C210 84 156 82 156 70 L156 56 Z";

export function Jar({ count = 0, drop = 0, open = false, sealed = false, label = "" }) {
  const n = Math.min(count, 90);
  const stars = useMemo(() => { const k = sizeFor(n); return Array.from({ length: n }, (_, i) => slot(i, k)); }, [n]);
  const last = drop > 0 && n > 0 ? n - 1 : -1;
  return (
    <svg className={"ka-jar" + (open ? " open" : "")} viewBox="0 0 240 320" role="img" aria-label={`A glass jar with ${count} ${count === 1 ? "wish" : "wishes"} inside${open ? ", open" : sealed ? ", sealed" : ""}`}>
      <defs>
        <radialGradient id="kaGlow" cx="50%" cy="60%" r="55%"><stop offset="0" stopColor="#FFD25E" stopOpacity=".45" /><stop offset="1" stopColor="#FFD25E" stopOpacity="0" /></radialGradient>
        <linearGradient id="kaGlass" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset=".45" stopColor="#fff" stopOpacity=".04" /><stop offset="1" stopColor="#fff" stopOpacity=".12" /></linearGradient>
        <linearGradient id="kaCork" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#D9A66B" /><stop offset="1" stopColor="#A9743E" /></linearGradient>
        <clipPath id="kaIn"><path d={JAR} /></clipPath>
      </defs>
      <ellipse cx="120" cy="190" rx="118" ry="140" fill="url(#kaGlow)" className="ka-glow" />
      <ellipse cx="120" cy="310" rx="86" ry="7" fill="#000" opacity=".35" />
      <path d={JAR} fill="#0B241B" opacity=".35" />
      <g clipPath="url(#kaIn)">
        {stars.map((s, i) => i === last ? null : <g key={i} style={{ transform: `translate(${s.x}px,${s.y}px) rotate(${s.r}deg) scale(${s.k})` }}><Star c={s.c} /></g>)}
        {last >= 0 && <g key={"f" + drop} className="ka-fall" style={{ "--x": stars[last].x + "px", "--y": stars[last].y + "px", "--r": stars[last].r + "deg", "--k": stars[last].k }}><Star c={stars[last].c} /></g>}
        {[0, 1, 2, 3, 4, 5].map(i => <circle key={i} className="ka-tw" cx={50 + rnd(i + 20) * 140} cy={120 + rnd(i + 30) * 120} r={1.6 + rnd(i) * 1.4} style={{ animationDelay: `${(i * 0.7).toFixed(1)}s` }} />)}
      </g>
      <path d={JAR} fill="url(#kaGlass)" stroke="rgba(255,255,255,.6)" strokeWidth="2.5" />
      <path d="M45 122 C41 165 41 225 46 274" stroke="#fff" strokeOpacity=".38" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M196 130 C198 150 198 170 197 184" stroke="#fff" strokeOpacity=".22" strokeWidth="4" strokeLinecap="round" fill="none" />
      <rect x="78" y="48" width="84" height="12" rx="6" fill="#fff" fillOpacity=".14" stroke="rgba(255,255,255,.6)" strokeWidth="2" />
      {/* the lid: wobbles when a wish goes in, lifts off when the jar opens */}
      <g key={"l" + drop} className={"ka-lid" + (drop ? " wob" : "")}>
        <rect x="86" y="24" width="68" height="28" rx="7" fill="url(#kaCork)" />
        <path d="M88 33 H152 M88 42 H152" stroke="#8A5A2B" strokeOpacity=".5" strokeWidth="1.5" />
        <path d="M84 40 H156" stroke="#C0283C" strokeWidth="5" strokeLinecap="round" />
        <path d="M156 40 c10 -10 22 -6 16 2 c-4 5 -12 2 -16 -2 z M156 40 c6 10 18 12 16 2" fill="#E8384B" stroke="#9A1F30" strokeWidth="1.2" />
        {sealed && !open && <circle cx="120" cy="38" r="8" fill="#9A1F30" stroke="#C0283C" strokeWidth="2" />}
      </g>
      {drop > 0 && <g key={"b" + drop} className="ka-burst">{[0, 1, 2, 3, 4, 5, 6, 7].map(i =>
        <circle key={i} cx="120" cy="58" r="2.4" fill={COLORS[i % COLORS.length]} style={{ "--a": `${i * 45}deg` }} />)}</g>}
      {open && <g className="ka-rise">{[0, 1, 2, 3, 4, 5].map(i =>
        <g key={i} style={{ "--dx": `${(rnd(i + 40) - 0.5) * 140}px`, animationDelay: `${i * 0.55}s` }}><Star c={COLORS[(i * 3) % COLORS.length]} /></g>)}</g>}
      {label && <g className="ka-tag"><path d="M156 62 C170 70 178 82 182 96" stroke="#E6DCCB" strokeWidth="1.5" fill="none" />
        <g transform="translate(166 96) rotate(9)"><rect width="56" height="30" rx="5" fill="#FFFBF3" /><circle cx="8" cy="15" r="2.5" fill="#B8892B" />
          <text x="34" y="19" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1F5A44">{label}</text></g></g>}
    </svg>
  );
}

export function Chest({ count = 0, drop = 0, open = false, sealed = false, title = "", sub = "" }) {
  return (
    <svg className={"ka-chest" + (open ? " open" : "") + (sealed ? " sealed" : "")} viewBox="0 0 280 250" role="img" aria-label={`A time capsule with ${count} ${count === 1 ? "thing" : "things"} inside${open ? ", open" : sealed ? ", locked" : ""}`}>
      <defs>
        <linearGradient id="kcBody" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2B7A5C" /><stop offset="1" stopColor="#123829" /></linearGradient>
        <linearGradient id="kcLid" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#34906C" /><stop offset="1" stopColor="#1F5A44" /></linearGradient>
        <linearGradient id="kcGold" x1="0" x2="1"><stop offset="0" stopColor="#B8892B" /><stop offset=".5" stopColor="#F3D58A" /><stop offset="1" stopColor="#B8892B" /></linearGradient>
        <linearGradient id="kcRay" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stopColor="#FFE08A" stopOpacity=".85" /><stop offset="1" stopColor="#FFE08A" stopOpacity="0" /></linearGradient>
        <radialGradient id="kcGlow" cx="50%" cy="55%" r="55%"><stop offset="0" stopColor="#FFD25E" stopOpacity=".35" /><stop offset="1" stopColor="#FFD25E" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="140" cy="140" rx="140" ry="120" fill="url(#kcGlow)" className="ka-glow" />
      <ellipse cx="140" cy="232" rx="112" ry="8" fill="#000" opacity=".35" />
      {open && <g className="kc-rays"><path d="M60 118 L10 -10 L270 -10 L220 118 Z" fill="url(#kcRay)" /></g>}
      {open && <g className="kc-rise">{[0, 1, 2, 3, 4].map(i =>
        <g key={i} style={{ "--dx": `${(rnd(i + 60) - 0.5) * 160}px`, animationDelay: `${i * 0.7}s` }}><Letter /></g>)}</g>}
      {/* a letter going in: drawn before the lid so the lid hides it as it slides into the slot */}
      {drop > 0 && !open && <g key={"e" + drop} className="kc-drop"><Letter /></g>}
      {/* body */}
      <rect x="30" y="116" width="220" height="104" rx="12" fill="url(#kcBody)" />
      <rect x="62" y="116" width="14" height="104" fill="url(#kcGold)" />
      <rect x="204" y="116" width="14" height="104" fill="url(#kcGold)" />
      <rect x="30" y="206" width="220" height="10" rx="5" fill="url(#kcGold)" opacity=".85" />
      <g>
        <rect x="84" y="158" width="112" height="42" rx="6" fill="url(#kcGold)" />
        <rect x="88" y="162" width="104" height="34" rx="4" fill="none" stroke="#8A6418" strokeWidth="1" />
        <text x="140" y="177" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#3D2B07">{title}</text>
        <text x="140" y="190" textAnchor="middle" fontSize="8" fontWeight="700" fill="#5A400E">{sub}</text>
      </g>
      {/* seam glow */}
      {!open && <path d="M36 116 H244" stroke="#FFD25E" strokeWidth="3" strokeLinecap="round" className="kc-seam" />}
      {/* lid: hinges at the back; swings up when open */}
      <g key={"lid" + drop} className={"kc-lid" + (drop && !open ? " thud" : "")}>
        <path d="M28 118 L28 88 C28 48 252 48 252 88 L252 118 Z" fill="url(#kcLid)" />
        <path d="M28 118 L28 88 C28 48 252 48 252 88 L252 118" fill="none" stroke="url(#kcGold)" strokeWidth="5" />
        <rect x="62" y="56" width="14" height="62" fill="url(#kcGold)" />
        <rect x="204" y="56" width="14" height="62" fill="url(#kcGold)" />
        <rect x="104" y="60" width="72" height="9" rx="4.5" fill="#06140F" stroke="url(#kcGold)" strokeWidth="2" />
      </g>
      {/* padlock */}
      {!open && <g key={"pl" + drop} className={"kc-lock" + (drop ? " clink" : "")}>
        <path d="M128 112 v-8 a12 12 0 0 1 24 0 v8" fill="none" stroke="url(#kcGold)" strokeWidth="5" />
        <rect x="122" y="110" width="36" height="30" rx="7" fill="url(#kcGold)" />
        <circle cx="140" cy="122" r="4" fill="#3D2B07" /><rect x="138.5" y="123" width="3" height="9" rx="1.5" fill="#3D2B07" />
      </g>}
      {drop > 0 && !open && <g key={"sp" + drop} className="ka-burst">{[0, 1, 2, 3, 4, 5, 6, 7].map(i =>
        <circle key={i} cx="140" cy="64" r="2.4" fill={COLORS[i % COLORS.length]} style={{ "--a": `${i * 45}deg` }} />)}</g>}
    </svg>
  );
}
function Letter() {
  return <g><rect x="-20" y="-13" width="40" height="26" rx="3" fill="#FFFBF3" stroke="#E6DCCB" /><path d="M-20 -12 L0 3 L20 -12" fill="none" stroke="#D9CFBD" strokeWidth="1.5" /><circle cx="0" cy="3" r="4.5" fill="#C0283C" /></g>;
}

// A flip-clock countdown to a day (local midnight at its start).
export function FlipClock({ to, label = "Opens in" }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Date.parse(to + "T00:00:00") - now);
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
  const units = [[d, d === 1 ? "day" : "days", d > 99 ? 3 : 2], [h, "hrs", 2], [m, "min", 2], [s, "sec", 2]];
  return (
    <div className="ka-flip" role="timer" aria-label={`${label} ${d} days, ${h} hours and ${m} minutes`}>
      <span className="ka-fl">{label}</span>
      <div className="ka-fu">{units.map(([v, l, w], i) => <div key={l} className="ka-u">
        <div className="ka-ds">{String(v).padStart(w, "0").split("").map((ch, j) => <span key={j + ":" + ch} className="ka-d"><b>{ch}</b></span>)}</div>
        <small>{l}</small>
        {i < 3 && <i className="ka-colon" aria-hidden="true" />}
      </div>)}</div>
    </div>
  );
}
