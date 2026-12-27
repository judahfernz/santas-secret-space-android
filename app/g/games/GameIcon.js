"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./game-icon.css";
import { EVE_GAMES } from "@/lib/partyEveContent";
import { useBackClose } from "../../components/useBackClose";

// Game icons (21 Dec 2026, Judah): one glossy 3D tile per game, all in one picture (/art/gi-sprite.jpg, 5 across,
// 256 px each, made with Higgsfield). Code adds a light sweep, a gentle float and sparkles. Three games also have a
// short looping video (Hold'em, Tombola, Roulette) that plays only while the icon is on screen. Anyone who has turned
// motion down on their device sees the still tile.
const ORDER = ["holdem", "blackjack", "roulette", "tombola", "sketch", "ten", "wordtiles", "spin", "santa", "mostlikely",
  "never", "hotseat", "fib", "elf", "cards", "higherlower", "charades", "twotruths", "dares"];
const VIDEO = { holdem: "gi-holdem", tombola: "gi-tombola", roulette: "gi-roulette" };
export const hasIcon = k => ORDER.includes(k) || !!EVE_GAMES[k];

export default function GameIcon({ k, big = false, play = true }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false), [still, setStill] = useState(true);
  useEffect(() => { setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (!VIDEO[k] || still || !play || !ref.current || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.4 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [k, still, play]);
  const i = ORDER.indexOf(k);
  // 22 Dec 2026: the Christmas Eve games have no painted tile yet; same frame, with their picture.
  const EMO = { hunt: "🗺️", virar: "🃏" }; // 24 Dec 2026: treasure hunt; 27 Dec 2026: Virar
  if (i < 0 && EMO[k]) return <span className={"gi gi-emo" + (big ? " big" : "")} aria-hidden="true">{EMO[k]}<span className="gi-shine" /></span>;
  if (i < 0) return EVE_GAMES[k] ? <span className={"gi gi-emo" + (big ? " big" : "")} aria-hidden="true">{EVE_GAMES[k].emoji}<span className="gi-shine" /></span> : null;
  const pos = `${(i % 5) * 25}% ${Math.floor(i / 5) * (100 / 3)}%`;
  return (
    <span ref={ref} className={"gi" + (big ? " big" : "") + (still ? " still" : "")} aria-hidden="true" style={{ "--d": `${(i % 7) * -0.6}s` }}>
      <span className="gi-pic" style={{ backgroundPosition: pos }} />
      {on && <video className="gi-vid" src={`/art/${VIDEO[k]}.mp4`} autoPlay muted loop playsInline />}
      <span className="gi-shine" />
      <span className="gi-spark s1" /><span className="gi-spark s2" /><span className="gi-spark s3" />
    </span>
  );
}

// The sheet that opens when you tap a game: the icon large, what it is, players and time, how it plays, and Start.
export function GameInfo({ k, name, line, tags = [], how = [], onClose, children }) {
  useBackClose(true, onClose);
  const [el, setEl] = useState(null);
  useEffect(() => {
    setEl(document.body);
    const key = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  if (!el) return null;
  return createPortal(
    <div className="gs-bg" onClick={onClose}>
      <div className="gs-sheet" role="dialog" aria-label={name} onClick={e => e.stopPropagation()}>
        <button type="button" className="gs-x" onClick={onClose} aria-label="Close">✕</button>
        <div className="gs-head"><GameIcon k={k} big /><div><h2>{name}</h2><p>{line}</p>
          <div className="gs-tags">{tags.filter(Boolean).map(t => <i key={t}>{t}</i>)}</div></div></div>
        {how.length > 0 && <ol className="gs-how">{how.map((h, i) => <li key={i}>{h}</li>)}</ol>}
        {children}
      </div>
    </div>, el);
}
