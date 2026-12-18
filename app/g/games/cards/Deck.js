"use client";
// Christmas playing cards and chips for the live card tables (9 Dec 2026). Our own designs: ivory cards with holly-red
// hearts and diamonds and pine-green spades and clubs, a crimson back with a gold snowflake lattice, and chips that each
// carry a Christmas decoration. No brands or characters.

const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
const RANK = { T: "10", J: "J", Q: "Q", K: "K", A: "A" };
const FACE = { J: "bell", Q: "snow", K: "star", A: "holly" };

function Sprig({ kind }) {
  if (kind === "holly") return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 22c-6-1-11 2-14 7 3 0 4 2 4 4 3-2 7-3 10-3M20 22c6-1 11 2 14 7-3 0-4 2-4 4-3-2-7-3-10-3" fill="#1F6B3E" /><circle cx="17" cy="20" r="3.2" fill="#C8102E" /><circle cx="23" cy="20" r="3.2" fill="#C8102E" /><circle cx="20" cy="15.5" r="3.2" fill="#C8102E" /></svg>;
  if (kind === "bell") return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 8c-6 0-9 5-9 11v6l-3 4h24l-3-4v-6c0-6-3-11-9-11z" fill="#D4A017" stroke="#9A7210" strokeWidth="1.2" /><circle cx="20" cy="31" r="3" fill="#9A7210" /><path d="M14 8l6 3 6-3" stroke="#C8102E" strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>;
  if (kind === "snow") return <svg viewBox="0 0 40 40" aria-hidden="true" stroke="#2D6CA8" strokeWidth="2.2" strokeLinecap="round" fill="none"><path d="M20 6v28M8 13l24 14M8 27l24-14" /><path d="M16 8l4 3 4-3M16 32l4-3 4 3M8 18l4-1-1-4M32 22l-4 1 1 4M8 22l4 1-1 4M32 18l-4-1 1-4" /></svg>;
  return <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 5l4.4 9.6 10.4 1.1-7.8 7 2.3 10.3L20 27.7l-9.3 5.3L13 22.7l-7.8-7 10.4-1.1z" fill="#D4A017" stroke="#9A7210" strokeWidth="1.2" strokeLinejoin="round" /></svg>;
}

// c: "Ah" style code, or null for a face-down card.
export function PlayingCard({ c, size = "md", glow = false, delay = 0 }) {
  if (!c) return <span className={`pc pc-${size} pc-back`} style={{ animationDelay: `${delay}ms` }} aria-label="Face-down card"><span className="pc-back-in" /></span>;
  const r = c[0], s = c[1];
  const red = s === "h" || s === "d";
  const label = `${RANK[r] || r} of ${{ s: "spades", h: "hearts", d: "diamonds", c: "clubs" }[s]}`;
  return (
    <span className={`pc pc-${size} ${red ? "pc-red" : "pc-green"}${glow ? " pc-glow" : ""}`} style={{ animationDelay: `${delay}ms` }} role="img" aria-label={label}>
      <span className="pc-ix pc-tl"><b>{RANK[r] || r}</b><i>{SUIT[s]}</i></span>
      <span className="pc-mid">{FACE[r] ? <><Sprig kind={FACE[r]} /><i>{SUIT[s]}</i></> : <i className="pc-big">{SUIT[s]}</i>}</span>
      <span className="pc-ix pc-br"><b>{RANK[r] || r}</b><i>{SUIT[s]}</i></span>
    </span>
  );
}

// Each chip value has its own colour and decoration.
export const CHIPS = [
  { v: 5000, fill: "#123B2A", edge: "#E9D9A6", deco: "tree", name: "Christmas tree" },
  { v: 1000, fill: "#C9971E", edge: "#FFF6DA", deco: "bell", name: "Gold bell" },
  { v: 500, fill: "#5B2A86", edge: "#F3E8FF", deco: "cane", name: "Candy cane" },
  { v: 100, fill: "#1F3F7A", edge: "#E6F0FF", deco: "star", name: "Star" },
  { v: 25, fill: "#1F7A45", edge: "#F2FFF6", deco: "holly", name: "Holly" },
  { v: 5, fill: "#B3122E", edge: "#FFF1F1", deco: "bauble", name: "Bauble" },
  { v: 1, fill: "#E9EEF2", edge: "#7A8A96", deco: "flake", name: "Snowflake" }
];
function Deco({ kind, color }) {
  switch (kind) {
    case "tree": return <path d="M50 30l12 16h-7l10 13h-8l9 12H34l9-12h-8l10-13h-7z" fill="#3FAA5C" stroke="#E9D9A6" strokeWidth="1.5" />;
    case "bell": return <g><path d="M50 32c-9 0-13 7-13 15v8l-4 6h34l-4-6v-8c0-8-4-15-13-15z" fill="#FFF6DA" /><circle cx="50" cy="65" r="4" fill="#FFF6DA" /></g>;
    case "cane": return <path d="M44 70V44c0-7 5-11 10-11s10 4 10 10" stroke="#FFFFFF" strokeWidth="8" fill="none" strokeLinecap="round" />;
    case "star": return <path d="M50 30l5.9 12.6 13.8 1.5-10.3 9.4 3 13.6L50 60l-12.4 7.1 3-13.6-10.3-9.4 13.8-1.5z" fill="#F4D35E" />;
    case "holly": return <g><path d="M50 52c-8-2-14 2-18 8 4 0 5 3 5 5 4-3 9-4 13-4M50 52c8-2 14 2 18 8-4 0-5 3-5 5-4-3-9-4-13-4" fill="#BFF0CF" /><circle cx="46" cy="47" r="4" fill="#FF4A5A" /><circle cx="54" cy="47" r="4" fill="#FF4A5A" /><circle cx="50" cy="41" r="4" fill="#FF4A5A" /></g>;
    case "bauble": return <g><circle cx="50" cy="53" r="13" fill="#FFF1F1" /><rect x="46" y="36" width="8" height="5" rx="1.5" fill="#F4D35E" /><path d="M39 53h22" stroke="#B3122E" strokeWidth="2.5" /></g>;
    default: return <g stroke={color} strokeWidth="3.5" strokeLinecap="round"><path d="M50 33v34M35 41.5l30 17M35 58.5l30-17" /></g>;
  }
}
export function Chip({ value, size = 34 }) {
  const c = CHIPS.find(x => x.v === value) || CHIPS[CHIPS.length - 1];
  return (
    <svg className="xchip" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${value} chip (${c.name})`}>
      <circle cx="50" cy="50" r="48" fill={c.fill} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <rect key={a} x="45" y="2" width="10" height="15" rx="2" fill={c.edge} transform={`rotate(${a} 50 50)`} />)}
      <circle cx="50" cy="50" r="33" fill={c.fill} stroke={c.edge} strokeWidth="2.5" strokeDasharray="4 3" />
      <Deco kind={c.deco} color={c.v === 1 ? "#2D6CA8" : c.edge} />
    </svg>
  );
}
// A small stack of chips showing an amount (biggest chips first), with the number beside it.
export function ChipStack({ amount, max = 5, size = 26, label = true }) {
  const out = []; let left = Math.max(0, Math.floor(amount || 0));
  for (const c of CHIPS) { while (left >= c.v && out.length < max) { out.push(c.v); left -= c.v; } }
  return (
    <span className="chipstack" aria-label={`${amount} chips`}>
      <span className="chipstack-pile" style={{ width: size + (out.length - 1) * 6 }}>{out.map((v, i) => <span key={i} style={{ left: i * 6, zIndex: i }}><Chip value={v} size={size} /></span>)}</span>
      {label && <b>{Number(amount || 0).toLocaleString()}</b>}
    </span>
  );
}
