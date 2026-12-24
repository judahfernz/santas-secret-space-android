"use client";
import { useEffect, useRef, useState } from "react";
import { Globe, ClaimSpot, callOf, LuckyDraw } from "./Tombola";
import "./tombola-show.css";

// Watching Live Tombola (17 Dec 2026): the show for the TV or a laptop (?watch=1). While the cage turns, a drum roll:
// the numbers race past in the big ball, a ring counts down to the draw and the light behind it spins faster. Then the
// ball shoots out of the cage, lands with a burst of light and sparks, and flips round to show its number, with its
// call underneath. Played in the room, the number only shows once the caller releases it, exactly as on the phones.
// Beside it: the last ten balls, all 90 numbers and who has won what. Nothing here changes the game.
export default function TombolaShow({ g }) {
  const turning = !!g.turning;
  const last = g.last;
  const [shot, setShot] = useState(0);          // a new ball to launch
  const prev = useRef(last), due = useRef(0), seq = useRef(null);
  if (g.turning && seq.current !== g.turning.seq) { seq.current = g.turning.seq; due.current = Date.now() + (g.turning.inMs || 3500); }
  useEffect(() => { if (last && last !== prev.current && !g.readingOut) setShot(k => k + 1); prev.current = last; }, [last, g.readingOut]);
  const callNo = turning ? g.turning.seq : (g.rolled ?? g.calls.length);
  const phase = g.status === "over" ? "over" : turning ? "rolling" : g.readingOut ? "listening" : last ? "shown" : "waiting";
  const called = new Set(g.calls.map(c => c.num));
  const rail = g.calls.slice(-11, -1).reverse();
  const won = g.prizes.filter(p => p.winners.length);
  const ms = Math.max(600, due.current - Date.now());
  return (
    <section className={"ts ts-" + phase} aria-live="polite">
      <div className="ts-stage">
        <div className="ts-rays" aria-hidden="true" />
        <p className="ts-top">
          {phase === "rolling" ? <><b>Rolling</b> call {callNo}</>
            : phase === "over" ? <b>Game over</b>
            : phase === "listening" ? <>Call {callNo}: <b>listen to {g.caller}</b></>
            : callNo ? <>Call <b>{callNo}</b> of 90</> : <>{g.caller} is calling</>}
        </p>
        <div className="ts-row">
          <Globe turning={turning} last={phase === "shown" || phase === "over" ? last : null} className="ts-cage" />
          <div className="ts-center">
            {phase === "rolling" && <div className="ts-roll">
              <svg className="ts-timer" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" style={{ animationDuration: ms + "ms" }} key={seq.current} /></svg>
              <span className="ts-ball ts-blank"><Scramble due={due.current} /></span>
            </div>}
            {phase === "listening" && <span className="ts-ball ts-blank ts-listen" aria-label={`Listen to ${g.caller}`}><span className="ts-bars" aria-hidden="true"><i /><i /><i /><i /><i /></span></span>}
            {(phase === "shown" || phase === "over") && last && <div className="ts-land" key={shot}>
              <span className="ts-wave" aria-hidden="true" /><span className="ts-burst" aria-hidden="true" />
              <span className="ts-sparks" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ "--a": i * 22.5 + "deg", "--d": 5 + (i % 3) * 2.2 + "rem", "--h": ["#FFD86B", "#fff", "#FF6B6B", "#7CE3B0"][i % 4] }} />)}</span>
              <span className={"ts-ball b" + (last % 5) + (shot ? " launch" : "")}><span className="ts-num">{last}</span></span>
            </div>}
            {phase === "waiting" && <span className="ts-ball ts-blank ts-wait">?</span>}
          </div>
        </div>
        <p className="ts-call" key={"c" + shot}>
          {phase === "rolling" ? "Here it comes…" : phase === "listening" ? "The number shows when the next ball is rolled" : phase === "waiting" ? `Waiting for ${g.caller} to roll the first ball` : last ? callOf(last) : ""}
        </p>
        {phase === "over" && g.draw && <div className="ts-drawwrap" key={"d" + g.draw.round + (g.draw.spinning ? "s" : "w")}><LuckyDraw d={g.draw} big /></div>}
        {g.spotlight && <div className="ts-spotwrap" key={g.spotlight.id + g.spotlight.state}><ClaimSpot s={g.spotlight} called={called} big /></div>}
      </div>

      <div className="ts-side">
        {rail.length > 0 && <div className="ts-panel">
          <h3>Before that</h3>
          <div className="ts-rail">{rail.map((c, i) => <i key={c.seq} className={"tb-chip b" + (c.num % 5) + (i === 0 ? " fresh" : "")}>{c.num}</i>)}</div>
        </div>}
        <div className="ts-panel">
          <h3>{called.size} of 90 called</h3>
          <div className="ts-board">{Array.from({ length: 90 }, (_, i) => i + 1).map(n => <span key={n} className={called.has(n) ? (n === last && phase !== "listening" ? "last" : "on") : ""}>{n}</span>)}</div>
        </div>
        <div className="ts-panel">
          <h3>Prizes</h3>
          <ul className="ts-prizes">{g.prizes.map(p => <li key={p.key + p.place} className={p.winners.length ? "won" : ""}>
            <span>{p.winners.length ? "🏆 " : ""}{p.name}</span>
            <b>{p.winners.length ? p.winners.map(w => w.name).join(", ") : "Not won yet"}</b>
          </li>)}</ul>
          {phase === "over" && <p className="ts-over">{won.length ? `${won.length} ${won.length === 1 ? "prize" : "prizes"} won in ${g.calls.length} balls.` : "No prizes were won."}</p>}
        </div>
      </div>
    </section>
  );
}

// The numbers racing past inside the ball while the cage turns. They slow down as the draw gets closer.
// Only for show: the real number is picked on the server and nobody's phone knows it yet.
function Scramble({ due }) {
  const [n, setN] = useState(() => 1 + Math.floor(Math.random() * 90));
  useEffect(() => {
    if (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t = 0;
    const tick = () => {
      setN(1 + Math.floor(Math.random() * 90));
      const left = due - Date.now();
      t = setTimeout(tick, left > 1500 ? 60 : left > 700 ? 110 : 200);
    };
    tick();
    return () => clearTimeout(t);
  }, [due]);
  return <span className="ts-scr">{n}</span>;
}
