"use client";
// Christmas Eve games: the screen for each (22 Dec 2026). Same props as PartyScreens.js ({ p, st, N, mv, act }).
// Rules in lib/partyEve.js. Built to the design system: one red button per screen, Lucide icons, emoji only for content.
import { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { createPortal } from "react-dom";
import { Icon } from "../../../components/icons";
import { CameraSheet } from "../../../components/Media";
import "./eve.css";

const People = ({ st, N, me, exclude = [], chosen, onPick, extra }) => (
  <div className="pt-pick">{st.order.filter(id => !exclude.includes(id)).map(id => <button key={id} type="button" className={chosen === id ? "on" : ""} onClick={() => onPick(id)}><span className="ct-av">{N(id).slice(0, 1)}</span>{N(id)}{id === me ? " (you)" : ""}</button>)}{extra}</div>
);
const Wait = ({ done, ids, N, label }) => {
  const left = ids.filter(id => !done.includes(id));
  return <p className="pt-wait">{done.length} {label}{left.length ? ` · waiting for ${left.map(N).join(", ")}` : ""}</p>;
};
// Server time: the view carries the server's "now"; keep the offset so timers agree across phones.
function useClock(st, ms = 250) {
  const off = useRef(0);
  useEffect(() => { if (st && st.now) off.current = st.now - Date.now(); }, [st && st.now]);
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), ms); return () => clearInterval(i); }, [ms]);
  return () => Date.now() + off.current;
}

// ---------- Gift Swap ----------
function Swap({ p, st, N, mv }) {
  const [desc, setDesc] = useState("");
  const myTurn = st.actor === p.me, canAct = myTurn || p.isHost;
  const wrapped = Math.max(0, st.total - st.gifts.length);
  const final = st.phase === "final";
  const who = myTurn ? "Your turn" : `${N(st.actor)}’s turn`;
  const lastSteal = [...st.feed].reverse().find(f => f.a === "steal");
  return <>
    <div className="ev-swap-head">
      <p className="pt-round">{final ? "Final swap" : `${st.gifts.length} of ${st.total} gifts opened`}</p>
      <h3 className="ev-big">{who}{!myTurn && p.isHost ? " (you can tap for them)" : ""}</h3>
      {!final && lastSteal && lastSteal.who !== st.actor && st.actor === lastSteal.from && <p className="ev-note">{N(lastSteal.who)} stole from {N(st.actor)}! {N(st.actor)} opens a new gift or steals a different one.</p>}
      {final && <p className="ev-note">{N(st.actor)} went first, so they get one last chance: swap their gift for any gift that isn’t frozen, or keep it.</p>}
    </div>
    {!final && <div className="ev-pile" aria-label={`${wrapped} wrapped gifts left`}>{Array.from({ length: Math.min(wrapped, 14) }, (_, i) => <span key={i} style={{ "--i": i }}>🎁</span>)}{wrapped > 14 && <b>+{wrapped - 14}</b>}</div>}
    {canAct && !final && wrapped > 0 && <form className="ev-open" onSubmit={e => { e.preventDefault(); mv("open", { desc }); setDesc(""); }}>
      <label htmlFor="ev-desc">Opened a new gift? What’s inside?</label>
      <input id="ev-desc" className="field" value={desc} maxLength={50} onChange={e => setDesc(e.target.value)} placeholder="e.g. Fluffy socks (you can leave this blank)" />
      <button className="btn red wide">{myTurn ? "I opened a new gift" : `${N(st.actor)} opened a new gift`}</button>
    </form>}
    {st.gifts.length > 0 && <>
      <h3 className="g-sub">{canAct ? "…or steal one" : "Opened gifts"}</h3>
      <ul className="ev-gifts">{st.gifts.map(g => {
        const frozen = g.steals >= st.maxSteals, blocked = !final && g.id === st.blocked, mine = g.holder === st.actor;
        return <li key={g.id} className={frozen ? "frozen" : ""}>
          <span className="ev-gico" aria-hidden="true">{frozen ? "❄️" : "🎀"}</span>
          <span className="ev-gt"><b>{g.desc}</b><small>With {g.holder === p.me ? "you" : N(g.holder)} · {frozen ? "frozen" : `stolen ${g.steals} of ${st.maxSteals}`}{blocked ? " · can’t be stolen straight back" : ""}</small></span>
          {canAct && !mine && !frozen && !blocked && <button className="btn sm" onClick={() => mv("steal", { gift: g.id })}>{final ? "Swap" : "Steal"}</button>}
        </li>;
      })}</ul>
    </>}
    {final && canAct && <button className="btn wide" onClick={() => mv("keep")}>Keep my gift and finish</button>}
    <details className="ev-order"><summary>Turn order</summary><ol>{st.queue.map((id, i) => <li key={id} className={i < st.i ? "done" : i === st.i ? "now" : ""}>{N(id)}</li>)}</ol></details>
  </>;
}

// ---------- Odd One Out ----------
function OddOne({ p, st, N, mv }) {
  const [g, setG] = useState("");
  return <>
    <p className="pt-round">Round {st.round} of {st.settings.rounds}</p>
    {(st.phase === "clue" || st.phase === "vote") && p.joined && <div className="pt-secret"><small>Your word</small><b>{st.myWord}</b><small>One person has a slightly different word. It might be you!</small></div>}
    {st.phase === "clue" && <>
      <h3 className="g-sub">Clue order</h3>
      <ol className="ev-speak">{st.speakers.map(id => <li key={id}>{N(id)}{id === p.me ? " (you)" : ""}</li>)}</ol>
      <p className="muted">Go round twice. Each person says one word about their secret word, out loud. Too obvious and the odd one out works it out; too vague and you look suspicious!</p>
    </>}
    {st.phase === "vote" && p.joined && <><h3 className="g-sub">Who’s the odd one out?</h3><People st={st} N={N} me={p.me} exclude={[p.me]} chosen={st.myVote} onPick={id => mv("accuse", { target: id })} /></>}
    {st.phase === "vote" && <Wait done={st.voted} ids={st.order} N={N} label="voted" />}
    {st.phase === "oddguess" && <>
      <h3 className="ev-big">Caught! {N(st.odd)} was the odd one out.</h3>
      <p>Their word was <b>{st.oddWord}</b>.</p>
      {st.amOddGuessing ? <form className="ev-open" onSubmit={e => { e.preventDefault(); mv("guess", { text: g }); }}>
        <label htmlFor="ev-g">Guess everyone else’s word for 2 points</label>
        <input id="ev-g" className="field" value={g} maxLength={40} onChange={e => setG(e.target.value)} autoFocus />
        <button className="btn red wide" disabled={!g.trim()}>Guess</button></form>
        : <p className="muted">Waiting for {N(st.odd)} to guess everyone else’s word…</p>}
    </>}
    {st.phase === "reveal" && st.result && <>
      <h3 className="ev-big">{st.result.caught ? `Caught: ${N(st.odd)}!` : `${N(st.odd)} got away! +3`}</h3>
      <p>Everyone had <b>{st.word}</b>. {N(st.odd)} had <b>{st.oddWord}</b>.</p>
      {st.result.caught && <p>{st.guess ? (st.result.guessRight ? `And they guessed it: ${st.guess}! +2` : `They guessed “${st.guess}”.`) : "No guess."}</p>}
      <ul className="pt-tally">{Object.entries(st.result.tally || {}).sort((a, b) => b[1] - a[1]).map(([id, n]) => <li key={id}><b>{N(id)}</b><span style={{ width: `${Math.min(100, n * 25)}%` }} /><i>{n}</i></li>)}</ul>
    </>}
  </>;
}

// ---------- Forehead Guess and Hum the Carol ----------
function useTilt(on, onDown, onUp, flip) {
  const state = useRef({ armed: true, last: 0 });
  useEffect(() => {
    if (!on) return;
    const h = e => {
      const g = e.accelerationIncludingGravity; if (!g || g.z == null) return;
      let z = g.z * (flip ? -1 : 1); const t = Date.now(), s = state.current;
      if (Math.abs(z) < 3) { s.armed = true; return; }
      if (!s.armed || t - s.last < 900) return;
      if (z < -6.5) { s.armed = false; s.last = t; onDown(); }
      else if (z > 6.5) { s.armed = false; s.last = t; onUp(); }
    };
    window.addEventListener("devicemotion", h);
    return () => window.removeEventListener("devicemotion", h);
  }, [on, onDown, onUp, flip]);
}
async function askMotion() {
  try { if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") return (await DeviceMotionEvent.requestPermission()) === "granted"; } catch { return false; }
  return typeof window !== "undefined" && "DeviceMotionEvent" in window;
}
function WordTurn({ p, st, N, mv }) {
  const now = useClock(st, 250);
  const carol = st.game === "carol", mine = st.actor === p.me;
  const [by, setBy] = useState(""), [tilt, setTilt] = useState(false), [flip, setFlip] = useState(false), [flash, setFlash] = useState("");
  const left = st.endsAt ? Math.max(0, Math.ceil((st.endsAt - now()) / 1000)) : null;
  const acting = st.phase === "acting" && !st.timeUp && left > 0;
  const got = useCallback(() => { setFlash("got"); setTimeout(() => setFlash(""), 600); if (navigator.vibrate) navigator.vibrate(60); mv("got", { by: by || null }); setBy(""); }, [mv, by]);
  const pass = useCallback(() => { setFlash("pass"); setTimeout(() => setFlash(""), 600); mv("pass"); }, [mv]);
  useTilt(!carol && mine && acting && tilt, got, pass, flip);
  const n = st.got.filter(g => !g.skipped).length;
  return <>
    <p className="pt-round">{carol ? "🎵" : "🤔"} {mine ? "Your turn!" : `${N(st.actor)}’s turn`} · {st.turnsLeft} {st.turnsLeft === 1 ? "turn" : "turns"} left</p>
    {st.phase === "ready" && (mine || p.isHost ? <>
      <p className="muted">{carol ? "A song title appears only on your phone. Hum it (no words!) and the room races to name it. Tap who got it first: you both score."
        : "Hold the phone to your forehead with the screen facing the room. Everyone shouts clues. Tilt the phone down when you get it, up to pass. Or tap the bottom half for got it, the top half to pass."}</p>
      <button className="btn red big wide" onClick={async () => { if (!carol && mine) setTilt(await askMotion()); mv("begin"); }}>{mine ? (carol ? "Show my song" : "Start: phone on forehead") : `Start ${N(st.actor)}’s turn`}</button>
    </> : <p className="muted center">Get ready! {N(st.actor)} is up.</p>)}
    {st.phase === "acting" && <p className={"pt-timer" + (left <= 10 ? " hurry" : "")}>{left > 0 ? `${left}s` : "Time’s up!"}</p>}
    {acting && !carol && mine && typeof document !== "undefined" && createPortal(<div className={"ev-forehead" + (flash ? " " + flash : "")} role="group" aria-label="Your word, facing the room">
      <button type="button" className="ev-zone up" onClick={pass} aria-label="Pass">Pass</button>
      <div className="ev-fword"><b>{st.word}</b><small>{left}s · {n} got</small></div>
      <button type="button" className="ev-zone down" onClick={got} aria-label="Got it">Got it</button>
      {tilt && <button type="button" className="ev-flip" onClick={() => setFlip(!flip)}>Tilt backwards? Swap</button>}
    </div>, document.body)}
    {acting && !carol && !mine && <><div className="pt-word"><small>{N(st.actor)}’s word</small><b>{st.word}</b></div><p className="pt-hint">Shout clues! Don’t say the word itself. {n} got so far.</p></>}
    {acting && carol && mine && <><div className="pt-word"><small>Hum this</small><b>{st.word}</b></div>
      <p className="muted small">Who named it first?</p>
      <div className="pt-pick">{st.order.filter(id => id !== p.me).map(id => <button key={id} type="button" className={by === id ? "on" : ""} onClick={() => setBy(by === id ? "" : id)}>{N(id)}</button>)}</div>
      <div className="ct-act-row"><button className="btn red" onClick={got}>Got it</button><button className="btn" disabled={!st.skips} onClick={pass}>Skip ({st.skips})</button></div></>}
    {acting && carol && !mine && <p className="pt-hint ev-listen">🎶 Listen to {N(st.actor)} hum… shout the name of the song!</p>}
    {st.phase === "acting" && !acting && <><ul className="pt-got">{st.got.map((g, i) => <li key={i} className={g.skipped ? "skip" : ""}>{g.word}{g.by ? ` · ${N(g.by)}` : ""}{g.skipped ? " (passed)" : ""}</li>)}</ul>
      {mine && !p.isHost && <button className="btn red wide" onClick={() => mv("next")}>Next player</button>}</>}
  </>;
}

// ---------- Secret Missions ----------
function Missions({ p, st, N, mv }) {
  const now = useClock(st, 1000);
  const [show, setShow] = useState(false), [call, setCall] = useState(false);
  const left = Math.max(0, Math.round((st.endsAt - now()) / 1000));
  const m = st.myMission, txt = t => (t.text || "").replace("{name}", t.target ? N(t.target) : "someone");
  return <>
    <p className={"pt-timer" + (left < 300 ? " hurry" : "")}>{left > 0 ? `${Math.floor(left / 3600) ? Math.floor(left / 3600) + ":" : ""}${String(Math.floor(left / 60) % 60).padStart(Math.floor(left / 3600) ? 2 : 1, "0")}:${String(left % 60).padStart(2, "0")} left` : "Time’s up!"}</p>
    {st.claimsOnMe.map(c => <div key={c.id} className="panel ev-claim"><p><b>{N(c.by)}</b> says they caught you doing your mission. Did they?</p>
      <div className="row" style={{ gap: 8 }}><button className="btn sm" onClick={() => mv("answer", { claim: c.id, yes: false })}>No, they didn’t</button><button className="btn red sm" onClick={() => mv("answer", { claim: c.id, yes: true })}>Yes, caught</button></div></div>)}
    {p.joined && m && !st.timeUp && <div className={"ev-mission" + (show ? " open" : "")}>
      <small><Icon name="lock" size={14} /> Your secret mission</small>
      <button type="button" className="ev-mtext" onClick={() => setShow(!show)} aria-pressed={show}>{show ? txt(m) : "Tap to peek (cover your screen!)"}</button>
      <div className="ev-mrow"><button className="btn red" onClick={() => { mv("complete"); setShow(false); }}>I did it! +2</button>
        {st.canSwap && <button className="btn sm" onClick={() => { mv("swap"); setShow(true); }}>Swap it (once)</button>}</div>
    </div>}
    {p.joined && !st.timeUp && <>
      <button className="btn wide ev-call" aria-expanded={call} onClick={() => setCall(!call)}><Icon name="eye" size={18} />Caught someone doing their mission?</button>
      {call && <><People st={st} N={N} me={p.me} exclude={[p.me]} onPick={id => { mv("accuse", { target: id }); setCall(false); }} /><p className="hint">They’ll be asked if you’re right. Right calls score 1, and they get a new mission.</p></>}
      {st.myClaims.length > 0 && <p className="pt-wait">Waiting for {st.myClaims.map(c => N(c.target)).join(", ")} to answer your call-out</p>}
    </>}
    {st.feed.length > 0 && <><h3 className="g-sub">What’s happened</h3><ul className="ev-feed">{[...st.feed].reverse().map((f, i) => <li key={i}>
      {f.a === "done" ? <>✅ <b>{N(f.who)}</b> pulled off: {txt(f)}</> : f.a === "caught" ? <>🕵️ <b>{N(f.who)}</b> caught {N(f.of)}{f.text ? `, whose mission was: ${txt(f)}` : ""}</> : <>❌ {N(f.who)} wrongly called out {N(f.of)}</>}
    </li>)}</ul></>}
  </>;
}

// ---------- Sketch Telephone ----------
const PALETTE = ["#1c2b25", "#c0283c", "#1f5a44", "#e3b95a", "#2f6fb0", "#8a5a2b"];
export function DrawView({ strokes, className = "" }) {
  return <svg className={"ev-draw " + className} viewBox="0 0 1000 1000" role="img" aria-label="A drawing">
    <rect width="1000" height="1000" fill="#fff" />
    {(strokes || []).map((s, i) => { const pts = []; for (let j = 0; j < s.p.length; j += 2) pts.push(s.p[j] + "," + s.p[j + 1]);
      return pts.length === 1 ? <circle key={i} cx={s.p[0]} cy={s.p[1]} r={s.w * 5} fill={s.c} /> : <polyline key={i} points={pts.join(" ")} fill="none" stroke={s.c} strokeWidth={s.w * 9} strokeLinecap="round" strokeLinejoin="round" />; })}
  </svg>;
}
function DrawPad({ onDone, busy }) {
  const ref = useRef(null), strokes = useRef([]), cur = useRef(null);
  const [color, setColor] = useState(PALETTE[0]), [w, setW] = useState(2), [, redraw] = useState(0);
  const paint = useCallback(() => {
    const c = ref.current; if (!c) return; const ctx = c.getContext("2d"), k = c.width / 1000;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const s of [...strokes.current, ...(cur.current ? [cur.current] : [])]) {
      ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = s.w * 9 * k;
      if (s.p.length === 2) { ctx.beginPath(); ctx.arc(s.p[0] * k, s.p[1] * k, s.w * 5 * k, 0, 7); ctx.fill(); continue; }
      ctx.beginPath(); ctx.moveTo(s.p[0] * k, s.p[1] * k); for (let i = 2; i < s.p.length; i += 2) ctx.lineTo(s.p[i] * k, s.p[i + 1] * k); ctx.stroke();
    }
  }, []);
  useEffect(() => {
    const c = ref.current, fit = () => { const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; c.width = Math.round(r.width * d); c.height = Math.round(r.width * d); paint(); };
    fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit);
  }, [paint]);
  const at = e => { const r = ref.current.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 1000)]; };
  const down = e => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); cur.current = { c: color, w, p: at(e) }; paint(); };
  const move = e => { if (!cur.current) return; const [x, y] = at(e), p = cur.current.p; if (Math.abs(p[p.length - 2] - x) + Math.abs(p[p.length - 1] - y) < 6) return; p.push(x, y); paint(); };
  const up = () => { if (!cur.current) return; strokes.current.push(cur.current); cur.current = null; redraw(x => x + 1); paint(); };
  return <div className="ev-pad">
    <canvas ref={ref} className="ev-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Drawing area" />
    <div className="ev-tools">
      {PALETTE.map(c => <button key={c} type="button" className={"ev-col" + (color === c ? " on" : "")} style={{ background: c }} onClick={() => setColor(c)} aria-label={"Colour " + c} aria-pressed={color === c} />)}
      <button type="button" className={"ev-col eraser" + (color === "#ffffff" ? " on" : "")} onClick={() => setColor("#ffffff")} aria-label="Eraser" aria-pressed={color === "#ffffff"}>⌫</button>
      <span className="ev-sp" />
      {[1, 2, 3].map(n => <button key={n} type="button" className={"ev-w" + (w === n ? " on" : "")} onClick={() => setW(n)} aria-label={["Thin", "Medium", "Thick"][n - 1]} aria-pressed={w === n}><i style={{ width: n * 5, height: n * 5 }} /></button>)}
      <button type="button" className="ic-btn on-light" onClick={() => { strokes.current.pop(); redraw(x => x + 1); paint(); }} aria-label="Undo" title="Undo"><Icon name="back" /></button>
    </div>
    <button className="btn red wide" disabled={busy || !strokes.current.length} onClick={() => onDone(strokes.current)}>Send my drawing</button>
  </div>;
}
function Telephone({ p, st, N, mv }) {
  const [t, setT] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setT(""); setBusy(false); }, [st.step]);
  const send = async data => { setBusy(true); await mv("submit", data); setBusy(false); };
  if (st.phase === "reveal" && st.show) {
    const ch = st.show.chain;
    return <>
      <p className="pt-round">Chain {st.show.index + 1} of {st.show.of}: started by {N(ch.by)}</p>
      <ol className="ev-chain">{ch.items.map((it, i) => <li key={i} className={it.kind}>
        <small>{i === 0 ? `${N(it.by)} wrote` : it.kind === "draw" ? `${N(it.by)} drew` : `${N(it.by)} guessed`}</small>
        {it.kind === "draw" ? <DrawView strokes={it.strokes} /> : <p>{it.text}</p>}
        {!it.skipped && it.by !== p.me && p.joined && <button type="button" className={"ev-like" + (st.show.likes[i] && st.show.likes[i].mine ? " on" : "")} onClick={() => mv("like", { step: i })} aria-label="Like this"><Icon name="heart" size={16} />{st.show.likes[i] ? st.show.likes[i].n : ""}</button>}
      </li>)}</ol>
      <p className="hint">Like your favourites: each like is a point for whoever made it.</p>
    </>;
  }
  if (!st.inChain) return <p className="muted center">You joined after the chains were made. Watch the reveal at the end!</p>;
  return <>
    <p className="pt-round">Step {st.step + 1} of {st.steps}</p>
    {st.mineDone ? <><p className="ev-big center">Sent! ✓</p><Wait done={st.done} ids={st.players} N={N} label="done" /></>
      : st.task === "write" ? <form className="ev-open" onSubmit={e => { e.preventDefault(); send({ text: t.trim() || st.sugg }); }}>
        <label htmlFor="ev-ph">Write a phrase for the next person to draw</label>
        <input id="ev-ph" className="field" value={t} maxLength={60} onChange={e => setT(e.target.value)} placeholder={st.sugg} />
        <button className="btn red wide" disabled={busy}>{t.trim() ? "Send my phrase" : "Use this one"}</button>
      </form>
      : st.task === "draw" ? <><div className="pt-word"><small>Draw this</small><b>{st.prev && st.prev.text}</b></div><DrawPad busy={busy} onDone={s => send({ strokes: s })} /></>
      : <form className="ev-open" onSubmit={e => { e.preventDefault(); if (t.trim()) send({ text: t }); }}>
        <DrawView strokes={st.prev && st.prev.strokes} className="ev-guess" />
        <label htmlFor="ev-gs">What is this drawing?</label>
        <input id="ev-gs" className="field" value={t} maxLength={60} onChange={e => setT(e.target.value)} />
        <button className="btn red wide" disabled={busy || !t.trim()}>Send my guess</button>
      </form>}
  </>;
}

// ---------- Pass the Parcel ----------
// A traditional tune (Jingle Bells, 1857) played by the phone itself.
const TUNE = "E4 E4 E2 E4 E4 E2 E4 G4 C4 D4 E1 F4 F4 F4 F4 F4 E4 E4 E8 E8 E4 D4 D4 E4 D2 G2 E4 E4 E2 E4 E4 E2 E4 G4 C4 D4 E1 F4 F4 F4 F4 F4 E4 E4 E8 E8 G4 G4 F4 D4 C1";
const FREQ = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
function useTune(on) {
  useEffect(() => {
    if (!on) return;
    let ac; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const notes = TUNE.split(" "), beat = 0.42; let t = ac.currentTime + 0.05, stop = false, timer;
    const sched = () => {
      if (stop) return;
      const start = t;
      for (const n of notes) {
        const f = FREQ[n[0]], d = beat * 4 / Number(n.slice(1));
        const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 0.95);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
        t += d;
      }
      timer = setTimeout(sched, (t - start - 0.5) * 1000);
    };
    sched();
    return () => { stop = true; clearTimeout(timer); ac.close().catch(() => {}); };
  }, [on]);
}
function Parcel({ p, st, N, mv }) {
  const now = useClock(st, 200);
  const [here, setHere] = useState(false);
  const playing = st.phase === "music" && now() < st.stopAt;
  const stopped = st.phase === "music" && !playing;
  useTune(playing && here);
  useEffect(() => { if (stopped && here && navigator.vibrate) navigator.vibrate([200, 100, 200]); }, [stopped, here]);
  const layersLeft = Math.max(0, st.layers - st.round);
  return <>
    <div className={"ev-parcel" + (playing ? " playing" : "") + (stopped ? " stopped" : "")} aria-hidden="true">
      {Array.from({ length: Math.min(layersLeft, 8) }, (_, i) => <i key={i} style={{ "--i": i }} />)}<span>🎁</span>
      {playing && <><em className="n1">♪</em><em className="n2">♫</em><em className="n3">♪</em></>}
    </div>
    <p className="pt-round">{layersLeft} {layersLeft === 1 ? "layer" : "layers"} left</p>
    {st.phase === "ready" && <><p className="muted center">Pass this phone (or a real parcel) round the room while the music plays. When it stops, whoever’s holding it unwraps a layer and does the forfeit.</p>
      <button className="btn red big wide" onClick={() => { setHere(true); mv("play"); }}><Icon name="play" size={20} />Play the music</button>
      <p className="hint center">The music plays on the phone you tap this on.</p></>}
    {playing && <h3 className="ev-big center">Keep passing!</h3>}
    {stopped && <><h3 className="ev-big center ev-stop">STOP! Who’s holding it?</h3>
      <People st={st} N={N} me={p.me} onPick={id => mv("holder", { target: id })} extra={<button type="button" onClick={() => mv("holder", { target: "other" })}>Someone else</button>} /></>}
    {st.phase === "forfeit" && <>
      {st.prize ? <h3 className="ev-big center">🎉 Last layer! {st.holder === "other" ? "They win" : `${N(st.holder)} wins`} the prize!</h3>
        : <div className="pt-word ev-forfeit"><small>{st.holder === "other" ? "Your forfeit" : `${N(st.holder)}’s forfeit`}</small><b>{st.forfeit}</b></div>}
      <button className="btn red big wide" onClick={() => mv("done")}>{st.prize ? "Finish the game" : "Done! Next layer"}</button>
    </>}
  </>;
}

// ---------- Baby Photo Guess ----------
function BabyPhoto({ p, st, N, mv }) {
  const { slug } = useParams();
  const [cam, setCam] = useState(false);
  if (st.phase === "collect") return <>
    <p className="muted">Add a photo of yourself as a child. Nobody sees whose is whose until each one is guessed.</p>
    {p.joined && (st.myPhoto ? <div className="ev-mine"><img src={`/api/media/${st.myPhoto}`} alt="Your photo" /><span><b>Your photo is in</b><button className="linkbtn" onClick={() => setCam(true)}>Change it</button></span></div>
      : <button className="btn red big wide" onClick={() => setCam(true)}><Icon name="camera" size={20} />Add my childhood photo</button>)}
    <Wait done={st.uploaded} ids={st.order} N={N} label="added" />
    {cam && <CameraSheet slug={slug} purpose="game" title="A photo of you as a child" allowPhoto
      onSent={async m => { await mv("photo", { media: m.id }); }} onClose={() => setCam(false)} />}
  </>;
  const show = st.phase === "reveal" || st.over;
  return <>
    <p className="pt-round">Photo {st.round} · {st.left} more after this</p>
    {st.photo && <img className="ev-baby" src={`/api/media/${st.photo}`} alt="A childhood photo" />}
    {st.phase === "guess" && (st.amOwner ? <p className="ev-big center">This is you! Keep a straight face 🤫</p>
      : p.joined && <><h3 className="g-sub">Who is this?</h3><People st={st} N={N} me={p.me} chosen={st.myPick} onPick={id => mv("pick", { target: id })} /></>)}
    {st.phase === "guess" && <Wait done={st.picked} ids={st.order.filter(id => id !== st.owner)} N={N} label="guessed" />}
    {show && st.result && <><h3 className="ev-big center">It’s {N(st.owner)}!</h3>
      <p className="center">{st.result.right.length ? `${st.result.right.map(N).join(", ")} got it.` : "Nobody got it!"} {st.result.fooled.length ? `${N(st.owner)} fooled ${st.result.fooled.length}.` : ""}</p></>}
  </>;
}

// ---------- Reindeer Race ----------
function Race({ p, st, N, mv, act }) {
  const now = useClock(st, 100);
  const pending = useRef(0), mine = useRef(0);
  const [, bump] = useState(0);
  const t = now(), count = st.startAt ? Math.ceil((st.startAt - t) / 1000) : null;
  const go = st.phase === "race" && count <= 0;
  useEffect(() => { mine.current = 0; pending.current = 0; }, [st.round]);
  useEffect(() => {
    if (st.phase !== "race") return;
    const i = setInterval(async () => {
      const n = pending.current; if (!n) return; pending.current = 0;
      try { await act({ action: "move", move: "tap", data: { n } }); } catch { pending.current += n; }
    }, 450);
    return () => clearInterval(i);
  }, [st.phase, act]);
  const tap = () => { if (!go) return; pending.current++; mine.current++; bump(x => x + 1); if (navigator.vibrate) navigator.vibrate(8); };
  const pos = id => id === p.me && st.phase === "race" ? Math.min(st.goal, Math.max(st.pos[id] || 0, mine.current)) : (st.pos[id] || 0);
  // 24 Dec 2026 (Judah): while racing, the phone shows the race full screen and nothing can scroll, so fast tapping
  // never moves the page. It closes by itself when the race ends.
  // 24 Dec 2026 (Judah): the whole Reindeer Race is full screen for players (ready, racing and results), so fast tapping
  // never scrolls the page. The phone goes truly full screen on the first touch where it can. ✕ shrinks it back.
  const [small, setSmall] = useState(false);
  const arena = p.joined && !small && ["ready", "race", "result"].includes(st.phase);
  useEffect(() => {
    if (!arena) return;
    const el = document.documentElement, b = document.body, keep = [el.style.overflow, b.style.overflow, b.style.overscrollBehavior];
    el.style.overflow = "hidden"; b.style.overflow = "hidden"; b.style.overscrollBehavior = "none";
    return () => { el.style.overflow = keep[0]; b.style.overflow = keep[1]; b.style.overscrollBehavior = keep[2]; };
  }, [arena]);
  const goFull = () => { try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: "hide" }).catch(() => {}); } catch {} };
  const shrink = () => { try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch {} setSmall(true); };
  useEffect(() => { if (st.phase === "race") setSmall(false); }, [st.round, st.phase]);
  const lanes = <div className="ev-track" role="img" aria-label="The race">{st.order.map(id => <div key={id} className={"ev-lane" + (id === p.me ? " me" : "")}>
      <span className="ev-ln">{N(id)}</span><div className="ev-run"><span className="ev-deer" style={{ left: `calc(${pos(id) / st.goal * 100}% - ${pos(id) / st.goal * 34}px)` }}>🦌</span><i className="ev-flag" aria-hidden="true">🏁</i></div>
      {st.finish.includes(id) && <b className="ev-place">#{st.finish.indexOf(id) + 1}</b>}
    </div>)}</div>;
  const step = p.isHost ? eveStep(p, st, mv) : null;
  if (arena && typeof document !== "undefined") return createPortal(<div className="ev-arena" role="dialog" aria-modal="true" aria-label={`Reindeer race ${Math.max(1, st.round)} of ${st.rounds}`} onPointerDownCapture={goFull}>
    <div className="ev-arena-top"><b>🦌 Race {Math.max(1, st.round)} of {st.rounds}</b>
      <button type="button" className="ev-arena-x" onClick={shrink} aria-label="Leave full screen"><Icon name="close" size={22} /></button></div>
    <div className="ev-arena-lanes">{lanes}</div>
    {st.phase === "race" ? <button type="button" className={"ev-tap ev-arena-tap" + (go ? " go" : "")} onPointerDown={e => { e.preventDefault(); tap(); }} onContextMenu={e => e.preventDefault()} disabled={!go || st.finish.includes(p.me)}>
      {st.finish.includes(p.me) ? `Finished #${st.finish.indexOf(p.me) + 1}!` : go ? "TAP!" : <span className="ev-arena-count" aria-live="assertive">{count > 0 ? count : "Get ready…"}</span>}
    </button> : <div className="ev-arena-mid">
      {st.phase === "ready" && <p>{p.isHost ? "Start the race when everyone’s ready." : `Waiting for ${p.hostName} to start the race.`}<br />Then tap as fast as you can!</p>}
      {st.phase === "result" && st.result && <ol className="ev-podium">{st.result.placing.slice(0, 3).map((id, i) => <li key={id}><span>{["🥇", "🥈", "🥉"][i]}</span><b>{N(id)}</b><i>+{3 - i}</i></li>)}</ol>}
    </div>}
    {step && <button type="button" className={st.phase === "race" ? "ev-arena-stop" : "btn red big wide"} onClick={step[1]}>{step[0]}</button>}
  </div>, document.body);
  const reopen = p.joined && small && ["ready", "race", "result"].includes(st.phase) && <p className="center"><button type="button" className="btn" onClick={() => { setSmall(false); goFull(); }}><Icon name="expand" size={18} /> Full screen</button></p>;
  return <>
    {reopen}
    <p className="pt-round">Race {Math.max(1, st.round)} of {st.rounds}</p>
    <div className="ev-track" role="img" aria-label="The race">{st.order.map(id => <div key={id} className={"ev-lane" + (id === p.me ? " me" : "")}>
      <span className="ev-ln">{N(id)}</span><div className="ev-run"><span className="ev-deer" style={{ left: `calc(${pos(id) / st.goal * 100}% - ${pos(id) / st.goal * 34}px)` }}>🦌</span><i className="ev-flag" aria-hidden="true">🏁</i></div>
      {st.finish.includes(id) && <b className="ev-place">#{st.finish.indexOf(id) + 1}</b>}
    </div>)}</div>
    {st.phase === "ready" && <p className="muted center">{p.isHost ? "Start the race when everyone’s ready." : `Waiting for ${p.hostName} to start the race.`} Then tap as fast as you can!</p>}
    {st.phase === "race" && !go && <p className="ev-count" aria-live="assertive">{count}</p>}
    {st.phase === "race" && p.joined && <button type="button" className={"ev-tap" + (go ? " go" : "")} onPointerDown={e => { e.preventDefault(); tap(); }} disabled={!go || st.finish.includes(p.me)}>{st.finish.includes(p.me) ? "Finished!" : go ? "TAP!" : "Get ready…"}</button>}
    {st.phase === "result" && st.result && <ol className="ev-podium">{st.result.placing.slice(0, 3).map((id, i) => <li key={id}><span>{["🥇", "🥈", "🥉"][i]}</span><b>{N(id)}</b><i>+{3 - i}</i></li>)}</ol>}
  </>;
}

export const EVE_SCREENS = {
  swap: props => <Swap {...props} />, oddone: props => <OddOne {...props} />, forehead: props => <WordTurn {...props} />, carol: props => <WordTurn {...props} />,
  missions: props => <Missions {...props} />, telephone: props => <Telephone {...props} />, parcel: props => <Parcel {...props} />,
  babyphoto: props => <BabyPhoto {...props} />, race: props => <Race {...props} />
};

// The host's main button for this moment, if any (shown in the host bar).
export function eveStep(p, st, mv) {
  if (p.status !== "live") return null;
  switch (p.game) {
    case "oddone": return st.phase === "clue" ? ["Time to vote", () => mv("vote")] : st.phase === "vote" ? ["Reveal now", () => mv("reveal")] : st.phase === "oddguess" ? ["Skip their guess", () => mv("next")] : st.phase === "reveal" ? ["Next round", () => mv("next")] : null;
    case "babyphoto": return st.phase === "collect" ? [`Start guessing (${st.uploaded.length} photos)`, () => mv("begin"), st.uploaded.length < 2] : st.phase === "guess" ? ["Reveal now", () => mv("reveal")] : st.phase === "reveal" ? [st.left ? "Next photo" : "See the results", () => mv("next")] : null;
    case "race": return st.phase === "ready" ? ["Start the race", () => mv("go")] : st.phase === "race" ? ["Stop the race", () => mv("stop")] : st.phase === "result" ? [st.round >= st.rounds ? "See the results" : "Next race", () => mv("next")] : null;
    case "telephone": return st.phase === "reveal" ? [st.show && st.show.index + 1 >= st.show.of ? "See the results" : "Next chain", () => mv("next")] : null;
    case "forehead": case "carol": return st.phase === "acting" && st.timeUp ? ["Next player", () => mv("next")] : null;
    case "missions": return ["Show the results", () => mv("stop")];
  }
  return null;
}
// Things that only the host can do, in the ⋯ More panel.
export function EveMore({ p, st, mv }) {
  if (p.game === "telephone" && st.phase !== "reveal") return <button className="btn sm" onClick={() => mv("skip")}>Move on without the rest</button>;
  return null;
}

// What the end screen adds for some games.
export function EveOver({ p, st, N }) {
  if (p.game === "swap") return <ul className="ev-gifts">{st.gifts.map(g => <li key={g.id}><span className="ev-gico" aria-hidden="true">🎁</span><span className="ev-gt"><b>{g.desc}</b><small>{g.holder === p.me ? "Yours!" : `${N(g.holder)} takes it home`}{g.steals ? ` · stolen ${g.steals} ${g.steals === 1 ? "time" : "times"}` : ""}</small></span></li>)}</ul>;
  if (p.game === "telephone" && st.chains) return <div className="ev-allchains">{st.chains.map((ch, c) => <details key={c}><summary>{N(ch.by)}’s chain: “{ch.items[0] && ch.items[0].text}” → “{ch.items[ch.items.length - 1] && (ch.items[ch.items.length - 1].text || "a drawing")}”</summary>
    <ol className="ev-chain">{ch.items.map((it, i) => <li key={i} className={it.kind}><small>{N(it.by)}</small>{it.kind === "draw" ? <DrawView strokes={it.strokes} /> : <p>{it.text}</p>}</li>)}</ol></details>)}</div>;
  if (p.game === "missions" && st.all) return <><h3 className="g-sub">Everyone’s last mission</h3><ul className="ev-feed">{Object.entries(st.all).map(([id, m]) => <li key={id}><b>{N(id)}</b>: {(m.text || "").replace("{name}", m.target ? N(m.target) : "someone")}</li>)}</ul></>;
  if (p.game === "babyphoto" && st.seen) return <div className="ev-gallery">{st.seen.map(x => <figure key={x.owner}><img src={`/api/media/${x.media}`} alt={`${N(x.owner)} as a child`} /><figcaption>{N(x.owner)}</figcaption></figure>)}</div>;
  return null;
}

// How each plays: the three steps, a hook, time and what you do.
export const EVE_HOW = {
  swap: ["Everyone brings one wrapped gift to the pile. The app picks a fair turn order.", "On your turn, open a new gift from the pile (type what it is) or steal one somebody already opened. If yours is stolen, you open or steal again.", "A gift freezes after a few steals. At the end, the first person gets one last swap."],
  oddone: ["Everyone gets the same secret word, except one person, who gets a close one (like Reindeer and Moose). Nobody knows who.", "Go round twice: each person says one word about their word, out loud.", "Vote for the odd one out. Catch them for a point each; if they get away, +3. If caught, they can still guess the real word for +2."],
  forehead: ["Hold the phone to your forehead, screen facing the room. You can’t see the word, but everyone else can.", "The room shouts clues without saying the word. Tilt the phone down when you get it, up to pass (or tap the screen).", "A point for every word in the time. Add your own family words when you start."],
  missions: ["Everyone gets a secret mission, like “Get Gran to say reindeer” or “Make a toast to the cook”.", "Pull it off during the evening without anyone noticing, then tap I did it for 2 points and get a new one.", "Think someone’s on a mission? Call them out. If you’re right, you score and they get a new mission."],
  telephone: ["Everyone writes a phrase (or uses the one suggested).", "Your phrase goes to the next person to draw; their drawing goes to the next to guess; and so on round the room.", "Then the chains are revealed one by one. Like your favourites: every like is a point."],
  parcel: ["Pass this phone (or a real parcel) round the room while the music plays.", "When the music stops, whoever’s holding it does the forfeit on screen.", "The last layer wins the prize. Every forfeit done is a point."],
  babyphoto: ["Everyone adds a photo of themselves as a child, from their phone or by snapping an old print.", "The photos come up one by one, best on the TV. Everyone guesses who it is.", "A point for every right guess; the person in the photo scores for everyone they fool."],
  race: ["Everyone’s reindeer lines up on the screen. Put the game on the TV for the best view.", "On GO, tap your phone as fast as you can.", "First three over the line score 3, 2 and 1. Several races, highest total wins."],
  carol: ["On your turn, a song title appears on your phone only: carols, or simple songs for the little ones.", "Hum it (no words!) and the room races to name it.", "Tap who named it first: you both score. You can skip three songs a turn."]
};
export const EVE_SHORT = {
  swap: { hook: "Open a gift or steal one. Fair turns, no arguments.", time: "20–40 min", does: ["Open", "Steal"] },
  oddone: { hook: "One person has a different word. Find them.", time: "10 min", does: ["Talk", "Vote"] },
  forehead: { hook: "Phone on your forehead, the room shouts clues.", time: "10 min", does: ["Guess", "Shout"] },
  missions: { hook: "Secret missions all evening. Don’t get caught!", time: "All evening", does: ["Sneak", "Catch"] },
  telephone: { hook: "Write, draw, guess… see how far it drifts.", time: "15 min", does: ["Draw", "Guess"] },
  parcel: { hook: "Music stops, you do the forfeit.", time: "10 min", does: ["Pass", "Do it"] },
  babyphoto: { hook: "Childhood photos. Who’s who?", time: "15 min", does: ["Add a photo", "Guess"] },
  race: { hook: "Tap as fast as you can to win.", time: "5 min", does: ["Tap!"] },
  carol: { hook: "Hum the song. No words!", time: "10 min", does: ["Hum", "Shout"] }
};
export const EVE_ORDER = ["swap", "oddone", "forehead", "missions", "telephone", "parcel", "babyphoto", "race", "carol"];
