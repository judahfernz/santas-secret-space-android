// The animated Christmas night: garland lights, swinging ornaments, a sleigh crossing the moon, snowy pines and hopping presents.
// The sleigh, baubles, star, presents and little tree are photo-real pictures made with Higgsfield (served from /art).
import SleighFlight from "./SleighFlight";
import SkyPlay from "./SkyPlay";

const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 157.3) % 1440, y: 30 + ((i * 89.7) % 260), r: 0.8 + (i % 4) * 0.45, d: (i % 9) * 0.35
}));
const BULB_COLORS = ["#E3B95A", "#C0283C", "#7FD1AE", "#F4E3B1", "#E86A7A"];
const FLAKES = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 7.3 + (i % 5) * 3.1) % 100, size: 0.55 + (i % 5) * 0.28, dur: 8 + (i % 7) * 2.1, delay: -(i * 1.37), ch: i % 3 ? "❄" : "•"
}));

function Pine({ x, base, h, fill = "#0B2019" }) {
  const w = h * 0.62;
  return (
    <g>
      <rect x={x - h * 0.035} y={base - h * 0.12} width={h * 0.07} height={h * 0.12} fill="#2A1A10" />
      {[0, 1, 2].map(i => {
        const top = base - h + i * h * 0.24, bot = base - h * 0.1 - (2 - i) * h * 0.2, ww = w * (0.55 + i * 0.22);
        return <g key={i}>
          <path d={`M${x} ${top} L${x + ww / 2} ${bot} L${x - ww / 2} ${bot} Z`} fill={fill} />
          <path d={`M${x} ${top} L${x + ww * 0.16} ${top + (bot - top) * 0.3} L${x - ww * 0.16} ${top + (bot - top) * 0.3} Z`} fill="#F4F7F2" opacity=".85" />
        </g>;
      })}
    </g>
  );
}

function Ornament({ x, len, color, kind = "ball", delay = 0, pitch }) {
  return (
    <g className="swing sky-orn" data-pitch={pitch} style={{ animationDelay: `${delay}s` }}>
      <line x1={x} y1="0" x2={x} y2={len} stroke="#C9B48A" strokeWidth="1.5" />
      {kind === "ball" && <image href="/art/bauble.webp" x={x - 19} y={len - 3} width="38" height="52" style={color ? { filter: color } : undefined} />}
      {kind === "star" && <image href="/art/star.webp" x={x - 22} y={len - 14} width="44" height="63" />}
      {kind === "cane" && <path d={`M${x + 8} ${len + 52} L${x + 8} ${len + 14} A10 10 0 0 0 ${x - 12} ${len + 14}`} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />}
      {kind === "cane" && <path d={`M${x + 8} ${len + 52} L${x + 8} ${len + 14} A10 10 0 0 0 ${x - 12} ${len + 14}`} fill="none" stroke="#C0283C" strokeWidth="9" strokeLinecap="round" strokeDasharray="6 7" />}
    </g>
  );
}

function Gift({ x, y, w, h, box, ribbon, delay }) {
  return (
    <g className="hop" style={{ animationDelay: `${delay}s` }}>
      <rect x={x} y={y - h} width={w} height={h} rx="3" fill={box} />
      <rect x={x + w / 2 - 4} y={y - h} width="8" height={h} fill={ribbon} />
      <rect x={x - 3} y={y - h - 8} width={w + 6} height="10" rx="2" fill={box} stroke="rgba(0,0,0,.15)" />
      <path d={`M${x + w / 2} ${y - h - 8} c-12 -14 -22 -4 -12 2 M${x + w / 2} ${y - h - 8} c12 -14 22 -4 12 2`} stroke={ribbon} strokeWidth="5" fill="none" strokeLinecap="round" />
    </g>
  );
}

// Nordic: a pale winter morning. Thin-line hills, outlined spruces and hanging straw himmeli.
function Himmeli({ x, len, s = 1, delay = 0 }) {
  const w = 22 * s, h = 30 * s;
  return (
    <g className="swing" style={{ animationDelay: `${delay}s` }}>
      <line x1={x} y1="0" x2={x} y2={len} />
      <g transform={`translate(${x} ${len})`}>
        <path d={`M0 0 L${-w} ${h} L0 ${h * 2} L${w} ${h} Z M0 0 L0 ${h * 2} M${-w} ${h} L${w} ${h} M0 0 L${-w * 0.35} ${h} L0 ${h * 2} L${w * 0.35} ${h} Z`} />
      </g>
    </g>
  );
}
function NordicSky() {
  const spruce = (x, base, h) => {
    const w = h * 0.5;
    return <path key={x} d={`M${x} ${base - h} L${x + w * 0.5} ${base - h * 0.55} L${x + w * 0.28} ${base - h * 0.55} L${x + w * 0.62} ${base - h * 0.15} L${x - w * 0.62} ${base - h * 0.15} L${x - w * 0.28} ${base - h * 0.55} L${x - w * 0.5} ${base - h * 0.55} Z M${x} ${base - h * 0.15} L${x} ${base}`} />;
  };
  return (
    <g className="sc sc-nordic">
      <circle className="nd-sun" cx="1160" cy="150" r="54" />
      <g className="nd-line">
        <path d="M0 500 Q260 452 560 492 T1100 478 T1440 462" />
        <path d="M0 548 Q320 510 700 540 T1440 520" />
        {spruce(110, 520, 150)}{spruce(190, 528, 104)}{spruce(1290, 506, 170)}{spruce(1380, 512, 120)}{spruce(1205, 520, 92)}
      </g>
      <g className="nd-straw">
        <Himmeli x={150} len={70} s={1.1} />
        <Himmeli x={300} len={130} s={0.8} delay={0.7} />
        <Himmeli x={1290} len={95} s={0.9} delay={0.4} />
        <Himmeli x={60} len={190} s={0.7} delay={1.3} />
      </g>
    </g>
  );
}

// Northern lights: an aurora over layered mountains and crystal snowflakes.
function FrostSky() {
  const crystal = (x, y, r) => <g key={x} transform={`translate(${x} ${y})`}>{[0, 60, 120].map(a => <g key={a} transform={`rotate(${a})`}><path d={`M0 ${-r} L0 ${r} M0 ${-r * 0.6} l${r * 0.22} ${-r * 0.22} M0 ${-r * 0.6} l${-r * 0.22} ${-r * 0.22} M0 ${r * 0.6} l${r * 0.22} ${r * 0.22} M0 ${r * 0.6} l${-r * 0.22} ${r * 0.22}`} /></g>)}</g>;
  return (
    <g className="sc sc-frost">
      <defs>
        <linearGradient id="fr-a" x1="0" x2="1"><stop offset="0" stopColor="#3FE0C5" stopOpacity="0" /><stop offset=".35" stopColor="#3FE0C5" stopOpacity=".55" /><stop offset=".7" stopColor="#8E7CFF" stopOpacity=".45" /><stop offset="1" stopColor="#8E7CFF" stopOpacity="0" /></linearGradient>
        <filter id="fr-blur"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
      {STARS.map((s, i) => <circle key={i} className="star" cx={s.x} cy={s.y} r={s.r * 0.8} fill="#DDEBFF" style={{ animationDelay: `${s.d}s` }} />)}
      <g filter="url(#fr-blur)" className="fr-aurora">
        <path d="M-40 230 C260 120 520 300 820 170 S1260 120 1480 210 L1480 260 C1220 190 1020 330 760 250 S260 220 -40 300 Z" fill="url(#fr-a)" />
        <path d="M-40 150 C300 60 640 210 940 110 S1300 90 1480 140 L1480 170 C1240 140 980 240 700 180 S240 140 -40 200 Z" fill="url(#fr-a)" opacity=".6" />
      </g>
      <path d="M0 470 L160 380 L260 440 L420 330 L560 450 L700 400 L860 470 L1000 360 L1150 450 L1290 380 L1440 460 L1440 620 L0 620 Z" fill="#12233F" />
      <path d="M0 520 L200 450 L380 510 L600 460 L820 520 L1040 455 L1260 515 L1440 480 L1440 620 L0 620 Z" fill="#0E1C33" />
      <g className="fr-crystal" fill="none" stroke="#CFE6FF" strokeWidth="2" strokeLinecap="round">
        {crystal(150, 140, 22)}{crystal(1300, 110, 30)}{crystal(1120, 280, 14)}{crystal(330, 300, 12)}
      </g>
    </g>
  );
}

// Pink Pop: a candy-pink sky with soft clouds, sparkles, floating hearts and hanging bows.
const heart = (x, y, s) => `M${x} ${y + 6 * s} C${x} ${y} ${x - 12 * s} ${y - 2 * s} ${x - 12 * s} ${y + 7 * s} C${x - 12 * s} ${y + 14 * s} ${x - 4 * s} ${y + 18 * s} ${x} ${y + 24 * s} C${x + 4 * s} ${y + 18 * s} ${x + 12 * s} ${y + 14 * s} ${x + 12 * s} ${y + 7 * s} C${x + 12 * s} ${y - 2 * s} ${x} ${y} ${x} ${y + 6 * s} Z`;
const sparkle = (x, y, r) => `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;
function Bow({ x, len, delay = 0 }) {
  return (
    <g className="swing" style={{ animationDelay: `${delay}s` }}>
      <line x1={x} y1="0" x2={x} y2={len} stroke="#E6338C" strokeWidth="2" />
      <g transform={`translate(${x} ${len + 10})`}>
        <path d="M0 0 C-10 -14 -30 -12 -28 2 C-26 14 -10 10 0 0 Z M0 0 C10 -14 30 -12 28 2 C26 14 10 10 0 0 Z" fill="#FF6FB1" stroke="#E6338C" strokeWidth="2" />
        <path d="M-3 2 L-12 26 M3 2 L12 26" stroke="#E6338C" strokeWidth="5" strokeLinecap="round" />
        <circle r="6" fill="#E6338C" />
      </g>
    </g>
  );
}
function PinkSky() {
  return (
    <g className="sc sc-pinkpop">
      <circle cx="1170" cy="150" r="70" fill="#FFF4FA" opacity=".9" />
      <circle cx="1170" cy="150" r="110" fill="#FFF4FA" opacity=".35" />
      <g fill="#FFFFFF" opacity=".85">
        <ellipse cx="260" cy="200" rx="90" ry="26" /><ellipse cx="310" cy="182" rx="50" ry="28" />
        <ellipse cx="980" cy="110" rx="70" ry="20" /><ellipse cx="1020" cy="96" rx="38" ry="22" />
        <ellipse cx="640" cy="260" rx="60" ry="16" />
      </g>
      <g fill="#FFFFFF">
        {[[90, 120, 14], [520, 90, 10], [760, 170, 16], [1320, 260, 12], [420, 320, 9], [1080, 300, 11], [200, 330, 8]].map(([x, y, r], i) =>
          <path key={i} className="star" d={sparkle(x, y, r)} style={{ animationDelay: `${i * 0.45}s` }} />)}
      </g>
      <g fill="#FF4FA0">
        {[[360, 470, 1.1], [700, 520, 0.8], [880, 480, 1.3], [1240, 500, 0.9], [560, 540, 0.7]].map(([x, y, s], i) =>
          <path key={i} className="pp-heart" d={heart(x, y, s)} style={{ animationDelay: `${i * -1.7}s` }} />)}
      </g>
      <path d="M0 500 Q260 440 560 492 T1100 470 T1440 456 L1440 620 L0 620 Z" fill="#FFC1DF" />
      <path d="M0 548 Q320 506 700 540 T1440 512 L1440 620 L0 620 Z" fill="#FF9FCF" />
      <Bow x={130} len={80} />
      <Bow x={290} len={140} delay={0.7} />
      <Bow x={1300} len={100} delay={0.4} />
    </g>
  );
}

// Pixel Arcade: an 8-bit night with blocky stars and moon, stepped mountains, a neon grid floor and pixel presents.
function ArcadeSky() {
  const steps = (x0, base, w, h, step) => {   // a stepped (pixel) mountain
    let d = `M${x0} ${base}`;
    const n = Math.round(h / step);
    for (let i = 0; i < n; i++) d += ` L${x0 + i * (w / 2 / n)} ${base - i * step} L${x0 + (i + 1) * (w / 2 / n)} ${base - i * step}`;
    for (let i = n; i > 0; i--) d += ` L${x0 + w - i * (w / 2 / n)} ${base - (i - 1) * step} L${x0 + w - (i - 1) * (w / 2 / n)} ${base - (i - 1) * step}`;
    return d + " Z";
  };
  const gift = (x, y, c, r, delay) => <g className="hop" style={{ animationDelay: `${delay}s` }} shapeRendering="crispEdges">
    <rect x={x} y={y - 40} width="44" height="40" fill={c} /><rect x={x + 18} y={y - 40} width="8" height="40" fill={r} />
    <rect x={x - 4} y={y - 48} width="52" height="10" fill={c} /><rect x={x + 18} y={y - 48} width="8" height="10" fill={r} />
    <rect x={x + 8} y={y - 56} width="10" height="8" fill={r} /><rect x={x + 26} y={y - 56} width="10" height="8" fill={r} />
  </g>;
  return (
    <g className="sc sc-arcade" shapeRendering="crispEdges">
      {STARS.map((s, i) => <rect key={i} className="star" x={s.x} y={s.y} width={s.r > 1.6 ? 6 : 4} height={s.r > 1.6 ? 6 : 4} fill={i % 7 ? "#FFFFFF" : "#FFD23F"} style={{ animationDelay: `${s.d}s` }} />)}
      <g transform="translate(1140 100)" fill="#FFD23F">
        <rect x="16" y="0" width="48" height="8" /><rect x="8" y="8" width="64" height="8" /><rect x="0" y="16" width="80" height="48" /><rect x="8" y="64" width="64" height="8" /><rect x="16" y="72" width="48" height="8" />
        <rect x="40" y="16" width="16" height="16" fill="#E0B020" /><rect x="16" y="44" width="12" height="12" fill="#E0B020" />
      </g>
      <path d={steps(-40, 470, 520, 200, 20)} fill="#2B2B6B" />
      <path d={steps(380, 470, 420, 140, 20)} fill="#3A2F7A" />
      <path d={steps(900, 470, 600, 220, 20)} fill="#2B2B6B" />
      <rect x="0" y="470" width="1440" height="150" fill="#1A0B2E" />
      <g stroke="#FF3BD4" strokeWidth="2" opacity=".75" className="ar-grid">
        {[478, 492, 512, 540, 578, 620].map(y => <line key={y} x1="0" y1={y} x2="1440" y2={y} />)}
        {Array.from({ length: 19 }, (_, i) => <line key={i} x1={720 + (i - 9) * 40} y1="470" x2={720 + (i - 9) * 260} y2="620" />)}
      </g>
      <line x1="0" y1="470" x2="1440" y2="470" stroke="#3BE8FF" strokeWidth="3" />
      {gift(1030, 560, "#FF3B3B", "#FFD23F", 0)}{gift(1094, 560, "#2B59FF", "#FFFFFF", 0.9)}{gift(1158, 560, "#22C55E", "#FF3B3B", 1.7)}
      {gift(250, 560, "#FFD23F", "#FF3B3B", 0.5)}
    </g>
  );
}

// Monochrome: almost nothing. One outlined sun; the header ends in a thin black line (app/skins-more.css).
function MonoSky() {
  return (
    <g className="sc sc-mono" fill="none" stroke="#000" strokeWidth="2">
      <circle cx="1170" cy="170" r="46" />
    </g>
  );
}

export default function Scene({ children, compact = false, slim = false }) {
  const bulbs = Array.from({ length: 19 }, (_, i) => {
    const x = 20 + i * 78, y = 18 + Math.sin((i / 18) * Math.PI * 3) * 4 + 22 * Math.sin(((i % 6) / 6) * Math.PI);
    return { x, y, c: BULB_COLORS[i % BULB_COLORS.length], d: (i % 5) * 0.45 };
  });
  return (
    <header className={"scene" + (compact ? " compact" : "") + (slim ? " slim" : "")}>
      <svg className="sky" viewBox="0 0 1440 620" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* Each skin has its own scenery; the skin's stylesheet shows one group and hides the others. */}
        <NordicSky />
        <FrostSky />
        <PinkSky />
        <ArcadeSky />
        <MonoSky />
        <g className="sc sc-classic">
        {STARS.map((s, i) => <circle key={i} className="star" cx={s.x} cy={s.y} r={s.r} fill="#FFF6DA" style={{ animationDelay: `${s.d}s` }} />)}
        <g className="sky-moon" transform="translate(1180 140)">
          <circle r="62" fill="#FFF3D1" opacity=".12" />
          <mask id="crescent"><rect x="-70" y="-70" width="140" height="140" fill="#fff" /><circle cx="18" cy="-10" r="40" fill="#000" /></mask>
          <circle r="44" fill="#FFF3D1" mask="url(#crescent)" />
        </g>
        {/* garland of lights */}
        <g className="garland-g">
        <path d={`M-20 10 ${bulbs.map(b => `Q${b.x - 39} ${b.y + 26} ${b.x} ${b.y}`).join(" ")}`} stroke="#2E6B4F" strokeWidth="5" fill="none" />
        {bulbs.map((b, i) => <g key={i}>
          <rect x={b.x - 4} y={b.y - 2} width="8" height="7" rx="1.5" fill="#1C3D30" />
          <ellipse className="bulb" cx={b.x} cy={b.y + 13} rx="6" ry="9" fill={b.c} style={{ animationDelay: `${b.d}s` }} />
          <ellipse className="bulb" cx={b.x} cy={b.y + 13} rx="14" ry="16" fill={b.c} opacity=".18" style={{ animationDelay: `${b.d}s` }} />
        </g>)}
        </g>
        {/* hanging ornaments */}
        <Ornament x={120} len={90} delay={0} pitch={1} />
        <Ornament x={260} len={150} kind="star" delay={0.6} pitch={1.33} />
        <Ornament x={1290} len={70} color="hue-rotate(140deg) saturate(.8)" delay={0.3} pitch={1.12} />
        <Ornament x={1380} len={170} kind="cane" delay={1.1} />
        <Ornament x={60} len={210} color="hue-rotate(38deg) saturate(1.2) brightness(1.15)" delay={1.6} pitch={0.84} />
        {/* snowy hills, pines, cottage, presents */}
        <path d="M0 520 Q240 450 480 505 T960 490 T1440 470 L1440 620 L0 620 Z" fill="#163F30" />
        <Pine x={90} base={540} h={190} />
        <Pine x={190} base={550} h={140} />
        <Pine x={1310} base={530} h={210} />
        <Pine x={1210} base={548} h={130} />
        <Pine x={1400} base={545} h={150} />
        <g className="sky-cottage" transform="translate(250 478)">
          <g className="sky-smoke">{[0, 1, 2].map(i => <circle key={i} cx="67" cy="-20" r={6 + i * 3} style={{ animationDelay: `${i * 0.35}s` }} />)}</g>
          <path d="M0 60 L0 18 L45 -16 L90 18 L90 60 Z" fill="#3B1F14" />
          <path d="M-8 22 L45 -24 L98 22" stroke="#F4F7F2" strokeWidth="9" fill="none" strokeLinecap="round" />
          <rect className="sky-win" x="16" y="28" width="20" height="18" fill="#F7C65B" />
          <rect x="54" y="30" width="18" height="30" fill="#C0283C" />
          <rect x="62" y="-14" width="10" height="20" fill="#3B1F14" />
        </g>
        <image className="hop" href="/art/gift.webp" x="1018" y="506" width="60" height="62" style={{ animationDelay: "0s" }} />
        <image className="sky-tree" href="/art/tree.webp" x="1074" y="456" width="68" height="106" />
        <image className="hop" href="/art/gift.webp" x="1136" y="524" width="42" height="44" style={{ animationDelay: "0.9s", filter: "hue-rotate(140deg) saturate(.8)" }} />
        </g>
      </svg>
      <SleighFlight />
      <SkyPlay />
      {FLAKES.map((f, i) => <span key={i} className="flake" aria-hidden="true"
        style={{ left: f.left + "%", fontSize: f.size + "rem", animationDuration: f.dur + "s", animationDelay: f.delay + "s" }}>{f.ch}</span>)}
      <div className="inner">{children}</div>
      <div className="drift" aria-hidden="true">
        <svg viewBox="0 0 1440 70" preserveAspectRatio="none"><path d="M0 40 Q180 0 360 30 T720 28 T1080 20 T1440 34 L1440 70 L0 70 Z" style={{ fill: "var(--page, #0E2A22)" }} /></svg>
      </div>
    </header>
  );
}
