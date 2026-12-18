"use client";
// Roulette at the live card tables (15 Dec 2026). The European wheel with one zero, drawn in our Christmas colours:
// holly-red and deep pine pockets, a gold-starred hub and an ivory ball. The dealer opens the betting and spins;
// everyone bets from their own phone by tapping spots on the layout. The number is drawn on the server, and every
// phone sees the wheel turn and land together. Chips only. Rules: lib/rouletteEngine.js; storage: lib/cards.js.
import { useEffect, useRef, useState } from "react";
import { Confetti } from "../../../components/ui";
import { Chip, ChipStack, CHIPS } from "./Deck";
import "./roulette.css";

const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const colorOf = n => (n === 0 ? "green" : REDS.has(n) ? "red" : "black");
const STEP = 360 / 37;
const OUT = { red: "Red", black: "Black", odd: "Odd", even: "Even", low: "1 to 18", high: "19 to 36", d1: "1st 12", d2: "2nd 12", d3: "3rd 12", c1: "2 to 1", c2: "2 to 1", c3: "2 to 1" };
const spotName = k => (k[0] === "n" ? k.slice(1) : k[0] === "c" ? `Column ${k[1]}` : OUT[k]);
const COLOR_WORD = { red: "Red", black: "Black", green: "Zero" };

// What a number is, in words: "17 · Black · Odd · 2nd 12".
function describe(n) {
  if (n === 0) return "Zero: the house wins the outside bets";
  return [colorOf(n) === "red" ? "Red" : "Black", n % 2 ? "Odd" : "Even", n <= 18 ? "1 to 18" : "19 to 36", n <= 12 ? "1st 12" : n <= 24 ? "2nd 12" : "3rd 12"].join(" · ");
}

// ---------- The wheel ----------
function Wheel({ h, size = 260 }) {
  // The wheel turns so the winning pocket stops under the marker at the top; the ball runs the other way and settles there.
  const target = h && h.spin ? WHEEL.indexOf(h.spin.result) : null;
  const [rot, setRot] = useState(0), [ball, setBall] = useState(0), [dur, setDur] = useState(0);
  const lastN = useRef(null);
  useEffect(() => {
    if (!h || target == null || lastN.current === h.n) return;
    const first = lastN.current === null;
    lastN.current = h.n;
    const base = -target * STEP;
    const land = (from, extra) => { const f = from + extra; return f + (((base - f) % 360) + 360) % 360; };
    if (h.phase === "spinning" && h.spin.left > 400) {
      // Turn at least 6 times, then stop with the winning pocket under the marker; the ball runs the other way.
      setDur(h.spin.left); setRot(r => land(r, 360 * 6)); setBall(b => b + 360 * 5);
    } else { setDur(0); setRot(r => (first ? base : land(r, 0))); }
  }, [h && h.n, h && h.phase, target]); // eslint-disable-line react-hooks/exhaustive-deps
  const spinning = h && h.phase === "spinning";
  const r1 = 92, r0 = 62;
  const pt = (a, r) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)];
  return (
    <div className="rl-wheel" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={h && h.phase === "result" ? `The ball landed on ${h.spin.result}` : "Roulette wheel"}
        style={{ transform: `rotate(${rot}deg)`, transition: dur ? `transform ${dur}ms cubic-bezier(.12,.62,.1,1)` : "none" }}>
        <circle cx="100" cy="100" r="99" fill="#5A3519" />
        <circle cx="100" cy="100" r="95" fill="#C9A24A" />
        {WHEEL.map((n, i) => {
          const a0 = i * STEP - STEP / 2, a1 = a0 + STEP;
          const [x0, y0] = pt(a0, r1), [x1, y1] = pt(a1, r1), [x2, y2] = pt(a1, r0), [x3, y3] = pt(a0, r0);
          const [tx, ty] = pt(i * STEP, 82);
          const fill = n === 0 ? "#1F7A45" : REDS.has(n) ? "#B3122E" : "#13261D";
          const won = h && h.phase === "result" && h.spin.result === n;
          return <g key={n}>
            <path d={`M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`} fill={fill} stroke="#E9C978" strokeWidth=".6" className={won ? "rl-hit" : ""} />
            <text x={tx} y={ty} fill="#FFF8E7" fontSize="7.2" fontWeight="700" textAnchor="middle" dominantBaseline="central" transform={`rotate(${i * STEP} ${tx} ${ty})`}>{n}</text>
          </g>;
        })}
        <circle cx="100" cy="100" r="62" fill="#3B2412" />
        <circle cx="100" cy="100" r="54" fill="url(#rl-cone)" />
        <defs><radialGradient id="rl-cone" cx="40%" cy="35%"><stop offset="0" stopColor="#F6DE95" /><stop offset=".6" stopColor="#C9A24A" /><stop offset="1" stopColor="#7A5A1E" /></radialGradient></defs>
        {[0, 45, 90, 135].map(a => <rect key={a} x="97" y="52" width="6" height="96" rx="3" fill="#8C6A24" transform={`rotate(${a} 100 100)`} />)}
        <path d="M100 82l4.2 9 9.9 1.1-7.4 6.7 2.1 9.7L100 103.6l-8.8 4.9 2.1-9.7-7.4-6.7 9.9-1.1z" fill="#FFF6DA" stroke="#9A7210" strokeWidth="1" />
      </svg>
      <div className="rl-ballring" style={{ transform: `rotate(${-ball}deg)`, transition: dur ? `transform ${dur}ms cubic-bezier(.2,.55,.15,1)` : "none" }}><i className={"rl-ball" + (spinning ? " rolling" : "")} /></div>
      <span className="rl-marker" aria-hidden="true" />
    </div>
  );
}

// ---------- The felt: wheel, what's happening, recent numbers ----------
export function RouletteFelt({ t }) {
  const h = t.hand;
  const recent = t.history.filter(x => x.num != null);
  const me = t.players.find(p => p.me);
  const mine = h && me && h.players.find(p => p.id === me.id);
  const [party, setParty] = useState(false);
  useEffect(() => { if (h && h.phase === "result" && mine && mine.won > 0) { setParty(true); const i = setTimeout(() => setParty(false), 3500); return () => clearTimeout(i); } }, [h && h.n, h && h.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const winners = h && h.phase === "result" ? h.players.filter(p => p.won > 0).sort((a, b) => b.won - a.won) : [];
  return (
    <section className="ct-felt rl-felt">
      <span className="ct-felt-ring" />
      <Confetti show={party} />
      <div className="ct-felt-top"><span className="ct-street">{!h ? "Waiting for the first spin" : h.cancelled ? "Stopped" : h.phase === "betting" ? "Place your bets" : h.phase === "spinning" ? "No more bets" : "The ball has landed"}</span>{h && <span className="ct-hand">Spin {h.n}</span>}</div>
      <Wheel h={h} />
      {h && h.phase === "result" && <div className={"rl-result " + h.spin.color} role="status">
        <b>{h.spin.result}</b><span><strong>{COLOR_WORD[h.spin.color]}</strong><small>{describe(h.spin.result)}</small></span>
      </div>}
      {h && h.phase === "result" && <div className="ct-result">{winners.length ? winners.slice(0, 6).map(p => <p key={p.id}>🏆 <b>{p.name}</b> wins {p.won.toLocaleString()}</p>) : <p>The house keeps the chips this time.</p>}
        {mine && mine.staked > 0 && <p className="rl-mine-line">{mine.won > 0 ? `You won ${mine.won.toLocaleString()} (you bet ${mine.staked.toLocaleString()})` : `You lost ${mine.staked.toLocaleString()}`}</p>}</div>}
      {h && h.phase === "spinning" && <p className="ct-wait-text">The ball is rolling…</p>}
      {(!h || h.done) && h?.phase !== "result" && <p className="ct-wait-text">{t.isDealer ? "Tap Open bets when everyone’s sitting down." : `Waiting for ${t.dealerName} to open the betting.`}</p>}
      {recent.length > 0 && <div className="rl-recent" aria-label="Last numbers">{recent.map(x => <i key={x.n} className={x.color}>{x.num}</i>)}</div>}
    </section>
  );
}

// ---------- My bets: the layout, the chip tray and the buttons ----------
export function RouletteMine({ t, run }) {
  const h = t.hand;
  const me = t.players.find(p => p.me);
  const mine = h && h.players.find(p => p.id === me.id);
  const betting = h && h.phase === "betting";
  const values = CHIPS.map(c => c.v).filter(v => v <= Math.max(t.maxBet, 1) && v >= Math.min(t.minBet, 1000)).sort((a, b) => a - b);
  const chipVals = values.length ? values.slice(0, 6) : [1];
  const [chip, setChip] = useState(chipVals[Math.min(1, chipVals.length - 1)]);
  const [busy, setBusy] = useState(false);
  const myBets = Object.fromEntries(((mine && mine.bets) || []).map(b => [b.k, b]));
  const staked = mine ? mine.staked : 0;
  const stack = mine ? mine.stack : me.chips;
  const put = async k => { if (!betting || busy) return; setBusy(true); await run({ action: "move", move: "bet", spot: k, amount: chip }); setBusy(false); };
  const Spot = ({ k, label, cls = "" }) => {
    const b = myBets[k], all = h && h.spots[k];
    const others = all ? all.total - (b ? b.a : 0) : 0;
    const won = b && b.won != null ? (b.won > 0 ? " won" : " lost") : "";
    return <button type="button" className={"rl-spot " + cls + (b ? " mine" : "") + won} disabled={!betting} onClick={() => put(k)}
      aria-label={`${spotName(k)}${b ? `, your bet ${b.a}` : ""}${others ? `, others ${others}` : ""}`}>
      <span className="rl-lab">{label}</span>
      {b && <span className="rl-chip"><Chip value={[...CHIPS].reverse().reduce((v, c) => (b.a >= c.v ? c.v : v), 1)} size={22} /><b>{b.a}</b></span>}
      {others > 0 && <span className="rl-others" title={all.names.join(", ")}>{others}</span>}
    </button>;
  };
  const rows = Array.from({ length: 12 }, (_, r) => [3 * r + 1, 3 * r + 2, 3 * r + 3]);
  return (
    <section className={"card ct-mine rl-mine" + (betting ? " myturn" : "")}>
      <div className="ct-mine-top">
        <div className="ct-mine-info"><ChipStack amount={stack} max={6} size={24} /><small>Your chips</small></div>
        <div className="bj-betshow"><small>On the table</small><ChipStack amount={staked} max={5} size={24} /></div>
      </div>
      {!h && <p className="muted small">The betting opens when {t.isDealer ? "you tap Open bets" : `${t.dealerName} opens it`}.</p>}
      {h && h.phase === "spinning" && <p className="rl-nomore" role="status">No more bets. Watch the wheel!</p>}
      {h && h.done && <p className="muted small">The next spin’s betting opens when {t.isDealer ? "you tap Open bets" : `${t.dealerName} opens it`}. Your bets from this spin stay on the layout to look at.</p>}
      <div className="rl-tray" role="radiogroup" aria-label="Chip to bet with">{chipVals.map(v => <button key={v} type="button" role="radio" aria-checked={chip === v} className={chip === v ? "on" : ""} onClick={() => setChip(v)}><Chip value={v} size={40} /><small>{v}</small></button>)}</div>
      <div className={"rl-layout" + (betting ? "" : " closed")}>
        <Spot k="n0" label="0" cls="zero green" />
        <div className="rl-grid">{rows.map(r => r.map(n => <Spot key={n} k={"n" + n} label={n} cls={colorOf(n)} />))}</div>
        <div className="rl-cols"><Spot k="c1" label="2 to 1" /><Spot k="c2" label="2 to 1" /><Spot k="c3" label="2 to 1" /></div>
        <div className="rl-dozens"><Spot k="d1" label="1st 12" /><Spot k="d2" label="2nd 12" /><Spot k="d3" label="3rd 12" /></div>
        <div className="rl-even"><Spot k="low" label="1 to 18" /><Spot k="even" label="Even" /><Spot k="red" label="Red" cls="red" /><Spot k="black" label="Black" cls="black" /><Spot k="odd" label="Odd" /><Spot k="high" label="19 to 36" /></div>
      </div>
      {betting && <div className="ct-act-row three">
        <button className="btn" disabled={!staked || busy} onClick={() => run({ action: "move", move: "undo" })}>Undo</button>
        <button className="btn" disabled={!staked || busy} onClick={() => run({ action: "move", move: "clear" })}>Clear</button>
        <button className="btn green" disabled={busy} onClick={() => run({ action: "move", move: "again" })}>Same again</button>
      </div>}
      <p className="muted small">Tap a chip, then tap where to put it. Smallest bet on a spot {t.minBet}, at most {t.maxBet.toLocaleString()} on the table each spin. A number pays 35 to 1, a dozen or column 2 to 1, red, black, odd, even, 1 to 18 and 19 to 36 pay 1 to 1. Zero loses all the outside bets.</p>
    </section>
  );
}

// How many people have chips down (for the dealer's Spin button).
export const betCount = h => (h && h.players ? h.players.filter(p => p.staked > 0).length : 0);
