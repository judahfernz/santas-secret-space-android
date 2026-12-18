"use client";
import { useState } from "react";
import { api, Msg } from "../../components/ui";
import "./spin.css";

// The slot cabinet with its lever, used on the group's Home, the Games tab and the Daily Spin page.
// The server decides the result first; the reels then spin and land on it. "compact" is the smaller Home version.
export default function SpinMachine({ g, slug, setG, compact = false }) {
  const [spinning, setSpinning] = useState(false);
  const [shown, setShown] = useState(g.today.pull ? g.today.pull.reels : null);
  const [stopped, setStopped] = useState(3);
  const [msg, setMsg] = useState(null);
  const [party, setParty] = useState(false);
  const p = g.today.pull;
  const live = g.status === "live";
  async function pull() {
    if (spinning || g.today.pulled || !live) return;
    setMsg(null); setSpinning(true); setStopped(0); setParty(false);
    let r;
    try { r = await api(`/api/groups/${slug}/spin`, { body: { action: "pull" } }); }
    catch (e) { setMsg({ text: e.message, err: true }); setSpinning(false); setStopped(3); return; }
    const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const res = r.game.today.pull;
    setShown(res.reels);
    const steps = reduce ? [0, 0, 0] : [900, 1400, 1900];
    steps.forEach((ms, i) => setTimeout(() => { setStopped(i + 1); try { navigator.vibrate && navigator.vibrate(i === 2 && res.result !== "none" ? [30, 40, 60] : 15); } catch {} }, ms));
    setTimeout(() => { setSpinning(false); setG(r.game); if (res.result === "jackpot") setParty(true); }, steps[2] + 250);
  }
  // Drag the lever down (or tap it).
  function grab(e) {
    if (g.today.pulled || spinning || !live) return;
    const y0 = e.clientY; let done = false;
    const move = ev => { if (!done && ev.clientY - y0 > 36) { done = true; up(); pull(); } };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  const reels = shown || g.reels.symbols.slice(0, 3);
  const result = !spinning && p ? p : null;
  return (
    <>
      {g.me.goldenNext && !g.today.pulled && live && <p className="sp-golden">✨ {g.me.streak} days in a row: today’s pull counts double</p>}
      <div className={"sp-cab" + (compact ? " compact" : "") + (result && result.result === "jackpot" ? " win" : result && result.result === "pair" ? " pair" : "")}>
        <div className="sp-bulbs" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i }} />)}</div>
        <div className="sp-marquee">{compact ? g.name : "Daily Spin"}</div>
        <div className="sp-window" role="img" aria-label={result ? `Result: ${reels.map(r => (typeof r === "string" ? r : r.face)).join(", ")}` : "Three reels"}>
          {reels.map((r, i) => (
            <div key={i} className={"sp-reel" + (typeof r !== "string" ? " face" : "")}>
              {spinning && stopped <= i
                ? <span className="sp-strip" aria-hidden="true">{[...g.reels.symbols, ...g.reels.symbols].map((x, k) => <b key={k}>{x}</b>)}</span>
                : <span className="sp-sym">{typeof r === "string" ? r : <em title={r.face}>{r.initials}</em>}</span>}
            </div>))}
        </div>
        <button type="button" className={"sp-lever" + (spinning ? " down" : "")} onPointerDown={grab} onClick={pull} disabled={spinning || g.today.pulled || !live}
          aria-label={g.today.pulled ? "You’ve pulled today" : "Pull the lever"}><span className="sp-knob" /></button>
      </div>
      {party && <div className="sp-party" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ "--i": i }}>{g.reels.symbols[i % 6]}</i>)}</div>}
      <div className="sp-result" aria-live="polite">
        {spinning ? <b>Spinning…</b>
          : result ? <>
              <b>{result.result === "jackpot" ? (result.luckyFor ? `Three ${result.luckyFor}s! Jackpot!` : "Jackpot! Three of a kind!") : result.result === "pair" ? "A pair! Nice one." : "No match today."}</b>
              <span>{result.points ? `+${result.points} points${result.golden ? " (golden, doubled)" : ""}. ` : ""}{result.tickets} {result.tickets === 1 ? "ticket" : "tickets"} for the big draw.{result.luckyFor ? ` ${result.luckyFor} gets 10 points too.` : ""} Come back tomorrow!</span>
            </>
          : g.status === "upcoming" ? <b>Starts soon</b>
          : <><b>{g.me.goldenNext ? "Your golden pull is ready" : "Pull the lever!"}</b><span>Drag it down or tap it. One pull a day.</span></>}
      </div>
      <Msg m={msg} />
    </>
  );
}
