"use client";
// A practice pull of the Daily Spin slot machine (13 Dec 2026), for the home page and /games/daily-spin.
// Only for fun in this browser: nothing is saved and it never touches a real Spin. About 1 pull in 4 lines up.
import { useRef, useState } from "react";
import { bell, burstFrom, calm } from "../delight";

const SYM = ["🎁", "⭐", "🎄", "🔔", "🦌", "❄️"];
const NAMES = { "🎁": "Presents", "⭐": "Stars", "🎄": "Trees", "🔔": "Bells", "🦌": "Reindeer", "❄️": "Snowflakes" };
const pick = () => SYM[Math.floor(Math.random() * SYM.length)];

function Reel({ sym, spinning, delay }) {
  // While spinning, a long strip scrolls past; it settles on the chosen symbol.
  const strip = spinning ? Array.from({ length: 14 }, (_, i) => SYM[(i * 5 + delay) % SYM.length]).concat(sym) : [sym];
  return (
    <span className="sd-reel">
      <span className={"sd-strip" + (spinning ? " go" : "")} style={{ "--n": strip.length - 1, animationDuration: `${0.9 + delay * 0.35}s` }}>
        {strip.map((s, i) => <i key={i}>{s}</i>)}
      </span>
    </span>
  );
}

export default function SlotDemo({ compact = false }) {
  const [reels, setReels] = useState(["🎁", "⭐", "🎄"]);
  const [spin, setSpin] = useState(false);
  const [msg, setMsg] = useState("");
  const [pulls, setPulls] = useState(0);
  const [lever, setLever] = useState(false);
  const box = useRef(null);

  const pull = () => {
    if (spin) return;
    const win = Math.random() < 0.25;
    const a = pick();
    const next = win ? [a, a, a] : (() => { let r; do { r = [pick(), pick(), pick()]; } while (r[0] === r[1] && r[1] === r[2]); return r; })();
    setLever(true); setTimeout(() => setLever(false), 450);
    setMsg(""); setReels(next); setSpin(true); setPulls(p => p + 1);
    bell(1.1);
    const done = calm() ? 60 : 1700;
    setTimeout(() => {
      setSpin(false);
      if (win) { setMsg(`Three ${NAMES[a]}! In a real Spin that's points for you.`); bell(1.5); setTimeout(() => bell(1.8), 150); if (box.current) burstFrom(box.current, 26); }
      else setMsg(pulls >= 2 ? "In a real Spin it's one pull a day, so every pull counts." : "So close. Pull again!");
    }, done);
  };

  return (
    <div className={"sd" + (compact ? " compact" : "")} ref={box}>
      <div className="sd-top"><span className="sd-bulbs" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</span><b>DAILY SPIN</b></div>
      <div className="sd-window" aria-live="polite" aria-label={spin ? "Spinning" : `Reels show ${reels.map(r => NAMES[r]).join(", ")}`}>
        {reels.map((s, i) => <Reel key={i} sym={s} spinning={spin} delay={i} />)}
      </div>
      <button type="button" className={"sd-lever" + (lever ? " down" : "")} onClick={pull} aria-label="Pull the lever"><i /></button>
      <button type="button" className="btn gold sd-pull" onClick={pull} disabled={spin} data-track="slot-demo">{spin ? "Spinning…" : "Pull the lever"}</button>
      <p className="sd-msg" role="status">{msg || "A practice pull. Your family gets one real pull a day."}</p>
    </div>
  );
}
