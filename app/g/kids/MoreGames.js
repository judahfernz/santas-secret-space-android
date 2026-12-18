"use client";
// More game kinds for Santa's Little Helpers (18 Dec 2026). Each is a small engine that reads its words and pictures
// from the game's entry in lib/kidgames.js, so a new game is a few lines of data, not new code.
// No pictures to download (big emoji on toy-like tiles), no wrong-answer buzzers: a miss gets a wiggle and a hint.
//   memory  – flip two cards, find the pairs
//   move    – move your body: Santa counts the jumps, stretches and hops out loud
//   hunt    – go and find something real in the house or garden, then tap "I found it!"
//   chores  – a real job in small steps; tick each step when it's done
//   name    – what's this? say it out loud (little ones) or pick the right word (big ones)
//   count   – count the things (little ones tap each one and Santa counts with them)
//   simon   – listen to the bells, then play the same tune back
//   pop     – pop the snowflakes (or only the ones of one colour)
//   odd     – which one is different? / find the twin / match the shadow
//   breathe – breathe in, blow out the candles (a calm-down game)
import { useEffect, useMemo, useRef, useState } from "react";

const shuffle = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const pick = (a, n) => shuffle(a).slice(0, n);
const one = a => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);
const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];
const big = band => band !== "little";

function Dots({ n, of }) {
  return <div className="ty-dots" aria-label={`${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</div>;
}

/* ---------------- memory ---------------- */
function MemoryGame({ game, level, band, onDone, speak, fx }) {
  const pairs = big(band) ? [4, 6, 8][Math.min(level, 3) - 1] : 3;
  const deck = useMemo(() => shuffle(pick(game.items, pairs).flatMap((e, i) => [{ k: i + "a", e }, { k: i + "b", e }])), [game.items, pairs]);
  const [open, setOpen] = useState([]);
  const [found, setFound] = useState(new Set());
  const lock = useRef(false);
  const flip = c => {
    if (lock.current || open.includes(c.k) || found.has(c.e)) return;
    fx.pick();
    const now = [...open, c.k];
    setOpen(now);
    if (now.length === 2) {
      lock.current = true;
      const [a, b] = now.map(k => deck.find(d => d.k === k));
      setTimeout(() => {
        if (a.e === b.e) {
          fx.pop(); const f = new Set(found); f.add(a.e); setFound(f);
          if (f.size === pairs) onDone(); else speak(one(game.say.good));
        } else fx.boing();
        setOpen([]); lock.current = false;
      }, a.e === b.e ? 450 : 900);
    }
  };
  const cols = pairs <= 3 ? 3 : 4;
  return (
    <div className="ty-stage">
      <Dots n={found.size} of={pairs} />
      <div className="ty-mem" style={{ "--cols": cols }}>{deck.map(c => {
        const up = open.includes(c.k) || found.has(c.e);
        return <button key={c.k} type="button" className={"ty-card" + (up ? " up" : "") + (found.has(c.e) ? " done" : "")} onClick={() => flip(c)} aria-label={up ? c.e : "Hidden card"}>
          <span className="ty-back" aria-hidden="true">🎁</span><span className="ty-front" aria-hidden="true">{c.e}</span></button>;
      })}</div>
    </div>
  );
}

/* ---------------- move (exercise) ---------------- */
function MoveGame({ game, level, band, onDone, speak, fx }) {
  const moves = useMemo(() => game.moves.slice(0, big(band) ? (level >= 2 ? game.moves.length : Math.min(4, game.moves.length)) : 3), [game.moves, band, level]);
  const [i, setI] = useState(0);
  const [c, setC] = useState(0);
  const [run, setRun] = useState(false);
  const m = moves[i];
  const target = big(band) ? m.n : Math.max(3, Math.ceil(m.n / 2));
  useEffect(() => { setC(0); setRun(false); const t = setTimeout(() => { speak(m.text); }, 300); return () => clearTimeout(t); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!run) return;
    if (c >= target) { fx.chime(); setRun(false); return; }
    const t = setTimeout(() => { const n = c + 1; setC(n); fx.pick(); speak(m.hold ? (n === target ? "Done!" : "") : WORDS[n] || String(n)); }, m.hold ? 1000 : (m.pace || 1300));
    return () => clearTimeout(t);
  }, [run, c]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { if (i + 1 >= moves.length) onDone(); else { speak(one(game.say.good)); setI(i + 1); } };
  const finished = c >= target;
  return (
    <div className="ty-stage">
      <Dots n={i + (finished ? 1 : 0)} of={moves.length} />
      <div className={"ty-move" + (run ? " go" : "")} style={{ "--anim": m.anim || "hop" }}>
        <span className="ty-move-e" aria-hidden="true">{m.e}</span>
        <b>{m.text}</b>
        <span className="ty-count" aria-live="polite">{m.hold ? `${Math.max(0, target - c)} s` : `${c} / ${target}`}</span>
      </div>
      {!run && !finished && <button type="button" className="ty-btn sun" onClick={() => { setRun(true); speak(m.hold ? "Hold it!" : "Ready? Go!"); }}>{c ? "Keep going" : "Start"}</button>}
      {run && <button type="button" className="ty-btn ghost" onClick={() => setRun(false)}>Pause</button>}
      {finished && <button type="button" className="ty-btn mint" onClick={next}>{i + 1 >= moves.length ? "All done!" : "Next move"}</button>}
    </div>
  );
}

/* ---------------- hunt (find real things) ---------------- */
function HuntGame({ game, level, band, onDone, speak, fx }) {
  const list = useMemo(() => pick(game.items, big(band) ? Math.min(game.items.length, 2 + level) : 2), [game.items, band, level]);
  const [i, setI] = useState(0);
  const [got, setGot] = useState(false);
  const it = list[i];
  useEffect(() => { setGot(false); const t = setTimeout(() => speak(it.text), 300); return () => clearTimeout(t); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = () => { fx.pop(); setGot(true); speak(one(game.say.good)); setTimeout(() => { if (i + 1 >= list.length) onDone(); else setI(i + 1); }, 1400); };
  return (
    <div className="ty-stage">
      <Dots n={i + (got ? 1 : 0)} of={list.length} />
      <div className={"ty-hunt" + (got ? " got" : "")} style={{ "--c": it.c || "#4DA3FF" }}>
        <span className="ty-hunt-e" aria-hidden="true">{it.e}</span>
        <b>{it.text}</b>
        {got && <span className="ty-stamp" aria-hidden="true">✓</span>}
      </div>
      <button type="button" className="ty-btn mint" disabled={got} onClick={found}>I found it!</button>
      <button type="button" className="ty-link" disabled={got} onClick={() => { if (i + 1 >= list.length) onDone(); else setI(i + 1); }}>Try a different one</button>
    </div>
  );
}

/* ---------------- chores (real job in steps) ---------------- */
function ChoresGame({ game, band, onDone, speak, fx }) {
  const steps = useMemo(() => (big(band) ? game.steps : game.steps.slice(0, 3)), [game.steps, band]);
  const [done, setDone] = useState(new Set());
  const tick = s => {
    if (done.has(s.t)) return;
    fx.pop(); const d = new Set(done); d.add(s.t); setDone(d);
    if (d.size === steps.length) setTimeout(onDone, 500); else speak(one(game.say.good));
  };
  return (
    <div className="ty-stage">
      <Dots n={done.size} of={steps.length} />
      <ul className="ty-steps">{steps.map((s, n) => <li key={s.t}>
        <button type="button" className={"ty-step" + (done.has(s.t) ? " done" : "")} onClick={() => tick(s)} aria-pressed={done.has(s.t)}>
          <span className="ty-step-e" aria-hidden="true">{s.e}</span><span className="ty-step-t">{s.t}</span>
          <span className="ty-tick" aria-hidden="true">{done.has(s.t) ? "✓" : n + 1}</span></button>
        <button type="button" className="ty-hear" onClick={() => speak(s.t)} aria-label={`Hear: ${s.t}`}>🔊</button>
      </li>)}</ul>
      <p className="ty-note">Do each step for real, then tap it.</p>
    </div>
  );
}

/* ---------------- name it ---------------- */
function NameGame({ game, level, band, onDone, speak, fx }) {
  const rounds = useMemo(() => pick(game.items, big(band) ? 4 + Math.min(level, 2) : 4), [game.items, band, level]);
  const [i, setI] = useState(0);
  const [shake, setShake] = useState("");
  const [ok, setOk] = useState(false);
  const it = rounds[i];
  const choices = useMemo(() => shuffle([it, ...pick(game.items.filter(x => x.name !== it.name), 2)]), [it, game.items]);
  useEffect(() => { setOk(false); const t = setTimeout(() => speak(big(band) ? (game.ask || "What is this?") : `This is ${it.say || "a " + it.name}. Can you say it?`), 300); return () => clearTimeout(t); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const right = () => { fx.pop(); setOk(true); speak(`${one(game.say.good)} ${it.say || it.name}!`); setTimeout(() => { if (i + 1 >= rounds.length) onDone(); else setI(i + 1); }, 1500); };
  return (
    <div className="ty-stage">
      <Dots n={i + (ok ? 1 : 0)} of={rounds.length} />
      <button type="button" className={"ty-pic" + (ok ? " ok" : "")} onClick={() => (big(band) ? speak(game.ask || "What is this?") : right())} aria-label={big(band) ? "Hear the question" : it.name}>
        <span aria-hidden="true">{it.e}</span>{(ok || !big(band)) && <b>{it.name}</b>}</button>
      {big(band) && <div className="ty-choices">{choices.map(c => <button key={c.name} type="button" disabled={ok}
        className={"ty-btn word" + (shake === c.name ? " wiggle" : "") + (ok && c === it ? " mint" : "")}
        onClick={() => { if (c === it) right(); else { fx.boing(); setShake(c.name); speak(`Not ${c.name}. Look again!`); setTimeout(() => setShake(""), 500); } }}>{c.name}</button>)}</div>}
      {!big(band) && <p className="ty-note">Say it out loud, then tap the picture.</p>}
    </div>
  );
}

/* ---------------- count ---------------- */
function CountGame({ game, level, band, onDone, speak, fx }) {
  const max = big(band) ? [6, 9, 12][Math.min(level, 3) - 1] : 4;
  const rounds = useMemo(() => Array.from({ length: 4 }, () => { const n = 2 + Math.floor(Math.random() * (max - 1)); return { n, e: one(game.items), spots: Array.from({ length: n }, (_, k) => ({ k, x: 8 + Math.random() * 78, y: 8 + Math.random() * 70, r: Math.random() * 30 - 15 })) }; }), [max, game.items]);
  const [i, setI] = useState(0);
  const [tapped, setTapped] = useState(new Set());
  const [ok, setOk] = useState(false);
  const [shake, setShake] = useState(0);
  const r = rounds[i];
  useEffect(() => { setTapped(new Set()); setOk(false); const t = setTimeout(() => speak(game.say.start), 250); return () => clearTimeout(t); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const win = () => { fx.pop(); setOk(true); speak(`${WORDS[r.n] || r.n}! ${one(game.say.good)}`); setTimeout(() => { if (i + 1 >= rounds.length) onDone(); else setI(i + 1); }, 1500); };
  const tap = s => { if (ok || tapped.has(s.k)) return; const t = new Set(tapped); t.add(s.k); setTapped(t); fx.pick(); speak(WORDS[t.size] || String(t.size)); if (!big(band) && t.size === r.n) setTimeout(win, 600); };
  const opt3 = useMemo(() => shuffle([r.n, r.n + 1, r.n > 1 ? r.n - 1 : r.n + 2]), [r.n]);
  return (
    <div className="ty-stage">
      <Dots n={i + (ok ? 1 : 0)} of={rounds.length} />
      <div className="ty-field">{r.spots.map(s => <button key={s.k} type="button" className={"ty-obj" + (tapped.has(s.k) ? " on" : "")} style={{ left: s.x + "%", top: s.y + "%", "--r": s.r + "deg" }} onClick={() => tap(s)} aria-label="One thing">
        <span aria-hidden="true">{r.e}</span>{tapped.has(s.k) && <i>{[...tapped].indexOf(s.k) + 1}</i>}</button>)}</div>
      {big(band) && <div className="ty-choices nums">{opt3.map(v => <button key={v} type="button" disabled={ok}
        className={"ty-btn num" + (shake === v ? " wiggle" : "") + (ok && v === r.n ? " mint" : "")}
        onClick={() => { if (v === r.n) win(); else { fx.boing(); setShake(v); speak("Let's count again. Tap each one!"); setTimeout(() => setShake(0), 500); } }}>{v}</button>)}</div>}
      {!big(band) && <p className="ty-note">Tap each one and count with Santa.</p>}
    </div>
  );
}

/* ---------------- simon (bells) ---------------- */
const BELLS = [["#FF5A5F", 523], ["#FFC93C", 659], ["#3DD6A0", 784], ["#4DA3FF", 1046]];
function SimonGame({ game, level, band, onDone, speak, fx }) {
  const goal = big(band) ? 3 + Math.min(level, 3) : 3;
  const [seq, setSeq] = useState(() => [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)]);
  const [lit, setLit] = useState(-1);
  const [pos, setPos] = useState(0);
  const [mode, setMode] = useState("wait");
  const ring = k => { setLit(k); fx.note(BELLS[k][1]); setTimeout(() => setLit(-1), 380); };
  const playSeq = s => { setMode("show"); s.forEach((k, n) => setTimeout(() => ring(k), 600 + n * 650)); setTimeout(() => { setMode("you"); setPos(0); }, 600 + s.length * 650); };
  useEffect(() => { const t = setTimeout(() => playSeq(seq), 900); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = k => {
    if (mode !== "you") return;
    ring(k);
    if (k !== seq[pos]) { fx.boing(); speak("Listen again!"); setTimeout(() => playSeq(seq), 700); return; }
    if (pos + 1 < seq.length) { setPos(pos + 1); return; }
    if (seq.length >= goal) { setMode("done"); setTimeout(onDone, 600); return; }
    speak(one(game.say.good)); const n = [...seq, Math.floor(Math.random() * 4)]; setSeq(n); setTimeout(() => playSeq(n), 900);
  };
  return (
    <div className="ty-stage">
      <Dots n={Math.max(0, seq.length - 2 + (mode === "done" ? 1 : 0))} of={goal - 1} />
      <p className="ty-note big">{mode === "show" ? "Listen…" : mode === "you" ? "Your turn!" : mode === "done" ? "Perfect!" : "Get ready…"}</p>
      <div className="ty-bells">{BELLS.map(([c], k) => <button key={k} type="button" className={"ty-bell" + (lit === k ? " lit" : "")} style={{ "--c": c }} onClick={() => tap(k)} aria-label={`Bell ${k + 1}`}><span aria-hidden="true">🔔</span></button>)}</div>
    </div>
  );
}

/* ---------------- pop ---------------- */
function PopGame({ game, level, band, onDone, speak, fx }) {
  const goal = big(band) ? 8 + level * 2 : 6;
  const only = big(band) && game.only ? game.only : null;
  const [items, setItems] = useState([]);
  const [n, setN] = useState(0);
  const seq = useRef(0);
  useEffect(() => {
    const add = () => setItems(xs => [...xs.filter(x => Date.now() - x.t < 7000), { id: ++seq.current, t: Date.now(), x: 6 + Math.random() * 80, e: only && Math.random() < 0.45 ? one(game.other) : one(game.items), s: 0.8 + Math.random() * 0.6, d: 5 + Math.random() * 2.5 }]);
    add(); const t = setInterval(add, big(band) ? 700 : 900); return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pop = it => {
    if (only && !game.items.includes(it.e)) { fx.boing(); speak(game.say.no || "Not that one!"); return; }
    fx.pop(); setItems(xs => xs.filter(x => x.id !== it.id));
    const c = n + 1; setN(c); if (c >= goal) onDone(); else if (c % 4 === 0) speak(one(game.say.good));
  };
  return (
    <div className="ty-stage">
      <Dots n={Math.min(n, goal)} of={goal} />
      <div className="ty-sky">{items.map(it => <button key={it.id} type="button" className="ty-float" style={{ left: it.x + "%", "--s": it.s, "--d": it.d + "s" }} onClick={() => pop(it)} aria-label="Pop"><span aria-hidden="true">{it.e}</span></button>)}</div>
    </div>
  );
}

/* ---------------- odd one out / twin / shadow ---------------- */
function OddGame({ game, level, band, onDone, speak, fx }) {
  const rounds = useMemo(() => pick(game.sets, big(band) ? 4 + Math.min(level, 2) : 3), [game.sets, band, level]);
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(false);
  const [shake, setShake] = useState(-1);
  const set = rounds[i];
  // A set is [answer, ...others]. "odd": the answer is the different one. "shadow": the answer's silhouette is the match.
  const tiles = useMemo(() => shuffle(set.map((e, k) => ({ e, k }))), [set]);
  useEffect(() => { setOk(false); const t = setTimeout(() => speak(game.say.start), 250); return () => clearTimeout(t); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = t => {
    if (ok) return;
    if (t.k === 0) { fx.pop(); setOk(true); speak(one(game.say.good)); setTimeout(() => { if (i + 1 >= rounds.length) onDone(); else setI(i + 1); }, 1300); }
    else { fx.boing(); setShake(t.k); setTimeout(() => setShake(-1), 500); speak("Look again!"); }
  };
  return (
    <div className="ty-stage">
      <Dots n={i + (ok ? 1 : 0)} of={rounds.length} />
      {game.kind === "shadow" && <div className={"ty-shadow" + (game.twin ? " twin" : "")} aria-label={game.twin ? "Find the same picture" : "Which picture makes this shadow?"}><span aria-hidden="true">{set[0]}</span></div>}
      <div className={"ty-odd" + (tiles.length > 4 ? " six" : tiles.length === 3 ? " three" : "")}>{tiles.map(t => <button key={t.k + t.e} type="button"
        className={"ty-tile" + (shake === t.k ? " wiggle" : "") + (ok && t.k === 0 ? " ok" : "")} onClick={() => tap(t)} aria-label="Pick this one">
        <span aria-hidden="true">{t.e}</span></button>)}</div>
    </div>
  );
}

/* ---------------- breathe ---------------- */
function BreatheGame({ game, band, onDone, speak, fx }) {
  const total = big(band) ? 5 : 3;
  const [left, setLeft] = useState(total);
  const [ph, setPh] = useState("ready");
  const go = () => {
    setPh("in"); speak("Breathe in… smell the cookies.");
    setTimeout(() => { setPh("hold"); }, 3000);
    setTimeout(() => { setPh("out"); speak("Now blow!"); }, 4200);
  };
  const blow = () => {
    if (ph !== "out") return;
    fx.chime(); const l = left - 1; setLeft(l); setPh("ready");
    if (l <= 0) setTimeout(onDone, 600); else speak(one(game.say.good));
  };
  return (
    <div className="ty-stage">
      <Dots n={total - left} of={total} />
      <div className={"ty-breath " + ph}><span>{ph === "in" ? "Breathe in" : ph === "hold" ? "Hold" : ph === "out" ? "Blow!" : ""}</span></div>
      <div className="ty-candles">{Array.from({ length: total }, (_, k) => <button key={k} type="button" className={"ty-candle" + (k < total - left ? " out" : "")} onClick={blow} aria-label="Candle"><i aria-hidden="true" /></button>)}</div>
      {ph === "ready" && left > 0 && <button type="button" className="ty-btn sun" onClick={go}>{left === total ? "Start" : "Next candle"}</button>}
      {ph === "out" && <p className="ty-note big">Blow, then tap a candle!</p>}
    </div>
  );
}

export const MORE_ENGINES = { memory: MemoryGame, move: MoveGame, hunt: HuntGame, chores: ChoresGame, name: NameGame, count: CountGame, simon: SimonGame, pop: PopGame, odd: OddGame, breathe: BreatheGame };
