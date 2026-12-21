"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, Msg, Confetti } from "../../components/ui";
import ScoreShare, { Milestone } from "./ScoreShare";
import { TYPES, myTz } from "./common";
import Explainer from "./Explainer";
import "./howto.css";
import "./word-submit.css";
import { useBackClose } from "../../components/useBackClose";

// How to play each game. "goal" is the game in one line; "input" says whether you tap or type. The rules sit at the
// bottom of every game (open before you start, folded while you play), with a 30-second walk-through under them.
export const HOW = {
  trivia: { goal: "Answer 5 quick questions.", input: "Tap an answer", steps: ["Read the question and tap the answer you think is right.", "The next question comes up by itself. Tap Back if you want to change an answer.", "When you’ve answered all 5, tap Submit answers."], points: "20 points for each right answer." },
  odd: { goal: "Spot the one that doesn’t belong, 5 times.", input: "Tap an answer", steps: ["Each set has 4 things. Three of them have something in common.", "Tap the one that doesn’t belong.", "Do all 5 sets, then tap Submit answers."], example: ["Apple, Banana, Carrot, Mango", "Carrot (the others are fruit)"], points: "20 points for each right answer." },
  anagram: { goal: "Unscramble 5 festive words.", input: "Type each word", steps: ["Each row shows the letters of a festive word, mixed up.", "Tap the box under the letters and type the real word. Use every letter once.", "Stuck? Leave that box empty and go on to the next one.", "When you’re done, tap Submit words."], example: ["L N I S E T", "TINSEL"], note: "In games started from 7 December the words are 5 to 7 letters long and the first letter is shown.", points: "20 points for each right word." },
  sudoku: { goal: "Fill the 6×6 grid.", input: "Tap a square, then a number", steps: ["Every row, every column and every 2×3 box must have the numbers 1 to 6, once each.", "Tap an empty square, then tap a number below the grid. ⌫ clears a square.", "A number that clashes turns red. When every square is filled, tap Submit grid."], points: "100 points for a correct grid." },
  number: { goal: "Make the target with four numbers.", input: "Tap numbers and signs", steps: ["Use all four numbers, each once, to make the target.", "Tap a number, then a sign (+ − × ÷), then another number, and so on. Brackets are allowed.", "The total shows as you go. When all four are used, tap Submit."], example: ["Numbers 2, 3, 4, 6 and target 24", "6 × 4 × (3 − 2) = 24"], points: "100 points if exact, 60 if within 2, 30 if within 5." },
  word: { goal: "Find the hidden 5-letter word in 6 tries.", input: "Type a 5-letter word", steps: ["Type any real 5-letter word with the letter keys, then tap the big Submit guess button.", "The tiles change colour. Green: right letter, right spot. Gold: in the word, but in another spot. Grey: not in the word.", "Use the colours for your next guess: keep the greens, move the golds, drop the greys.", "Keep going until you find the word or use all 6 tries."], points: "100 points for one guess, 15 fewer for each extra guess (at least 25 if you find it)." }
};

// The rules, at the bottom of each game.
function Rules({ type, folded, video = true }) {
  const h = HOW[type];
  const t = TYPES[type] || {};
  const [open, setOpen] = useState(!folded);
  if (!h) return null;
  return (
    <section className={"gm-rules" + (open ? " open" : "")} aria-label={`How to play ${t.name || ""}`}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><b>How to play</b><small>{h.goal}</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span>
      </button>
      {open && <div className="gm-rules-body">
        <ol>{h.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
        {h.example && <p className="gm-how-ex"><small>Example</small><span>{h.example[0]}</span><b>→ {h.example[1]}</b></p>}
        {h.note && <p className="gm-rules-note">{h.note}</p>}
        <div className="gm-rules-pts"><b>Points</b><span>{h.points} Up to 20 bonus points for speed, if you score anything.</span></div>
        <ul className="gm-rules-good">
          <li>One go only. The clock starts when you tap Start.</li>
          <li>Everyone in the group gets the same puzzle today.</li>
          <li>Answers are shown tomorrow, after today’s game closes.</li>
        </ul>
        {video && <Explainer type={type} name={t.name} />}
      </div>}
    </section>
  );
}

// One day's game, start to finish. The instructions come first; the clock starts on the server only when you tap Start.
export default function Play({ gameId, day, onClose, onDone, game, kind, shareUrl }) {
  useBackClose(true, onClose);
  const [g, setG] = useState(null);
  const [err, setErr] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [intro, setIntro] = useState(null);   // { type } while showing the instructions, before the clock starts
  const started = useRef(Date.now());
  const [secs, setSecs] = useState(0);
  const begin = () => {
    setIntro(null);
    api(`/api/games/${gameId}`, { body: { action: "start", day, tz: myTz() } })
      .then(r => { if (r.done) setResult(r); else { setG(r); started.current = Date.parse(r.startedAt) || Date.now(); } })
      .catch(e => setErr(e.message));
  };
  // Not started yet: show how to play first. Already started (came back to it): carry straight on.
  useEffect(() => {
    api(`/api/games/${gameId}?tz=${encodeURIComponent(myTz())}`)
      .then(v => { const d = v.days && v.days[day - 1]; if (d && d.state === "playing") begin(); else setIntro({ type: d ? d.type : null }); })
      .catch(() => begin());
  }, [gameId, day]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!g || result) return; const t = setInterval(() => setSecs(Math.floor((Date.now() - started.current) / 1000)), 500); return () => clearInterval(t); }, [g, result]);
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  async function submit(given) {
    setBusy(true); setErr(null);
    try { const r = await api(`/api/games/${gameId}`, { body: { action: "submit", day, given } }); setResult(r); onDone && onDone(); }
    catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }
  const type = (g && g.type) || (result && result.result && result.result.type) || (intro && intro.type);
  const t = TYPES[type] || {};
  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="gm-play-wrap" role="dialog" aria-modal="true" aria-label={`Day ${day}${t.name ? `: ${t.name}` : ""}`}>
      <div className="gm-play">
        <header className="gm-play-top">
          <div><span className="gm-day-pill">Day {day}</span><h2>{t.icon} {t.name || "Loading…"}</h2></div>
          {g && !result && <span className="gm-clock" aria-label="Time so far">⏱ {mm}</span>}
          <button className="gm-x" onClick={onClose} aria-label="Close">×</button>
        </header>
        {err && <p className="msg err">{err}</p>}
        {intro && !result && <div className="gm-intro">
          {HOW[intro.type] && <div className="gm-goal"><span className="gm-goal-ico" aria-hidden="true">{t.icon}</span>
            <span><b>{HOW[intro.type].goal}</b><small>{HOW[intro.type].input}</small></span></div>}
          {/* 11 Dec 2026: Watch how to play sits at the top, before Start, so people see it (it used to be under the rules). */}
          <div className="gm-intro-video"><Explainer type={intro.type} name={t.name} /></div>
          <button className="btn red wide" onClick={begin}>Start {t.name ? t.name.toLowerCase() : "the game"}</button>
          <p className="hint center">The clock starts when you tap Start. One go only.</p>
          <Rules type={intro.type} video={false} />
        </div>}
        {!intro && !g && !result && !err && <p className="muted center" style={{ padding: "2rem 0" }}>Unwrapping today’s puzzle…</p>}
        {g && !result && <>
          {g.type === "trivia" && <Choices items={g.public.questions.map(q => ({ q: q.q, options: q.options }))} busy={busy} onSubmit={submit} />}
          {g.type === "odd" && <Choices items={g.public.sets.map(s => ({ q: "Which one doesn’t belong?", options: s }))} busy={busy} onSubmit={submit} grid />}
          {g.type === "anagram" && <Anagram scrambled={g.public.scrambled} hints={g.public.hints} busy={busy} onSubmit={submit} />}
          {g.type === "sudoku" && <Sudoku givens={g.public.givens} busy={busy} onSubmit={submit} />}
          {g.type === "number" && <NumberGame numbers={g.public.numbers} target={g.public.target} busy={busy} onSubmit={submit} />}
          {g.type === "word" && <Word gameId={gameId} day={day} initial={g.state} onFinish={r => { setResult(r); onDone && onDone(); }} />}
          <p className="hint center" style={{ marginTop: "1rem" }}>One go only. Faster answers earn up to 20 bonus points.</p>
          <Rules type={g.type} folded />
        </>}
        {result && <Result r={result} onClose={onClose} share={{ game, kind, day, url: shareUrl }} />}
      </div>
    </div>
  );
}

function Result({ r, onClose, share }) {
  const x = r.result || {};
  const [party, setParty] = useState(!!r.milestone);
  useEffect(() => { if (r.milestone) { const t = setTimeout(() => setParty(false), 3500); return () => clearTimeout(t); } }, [r.milestone]);
  const right = Array.isArray(x.right) ? x.right.filter(Boolean).length : null;
  const line = x.type === "sudoku" ? (x.solved ? "Grid solved!" : "The grid wasn’t quite right.")
    : x.type === "word" ? (x.solved ? `Got it in ${x.guesses}!` : "Not this time.")
    : x.type === "number" ? (!x.valid ? "That sum didn’t use all four numbers." : x.base === 100 ? "Bang on target!" : x.base ? `Close: you made ${x.value}.` : `You made ${x.value}. Not close enough this time.`)
    : right != null ? `${right} of ${x.right.length} right` : "";
  return (
    <div className="gm-result">
      <Confetti show={party} />
      <Milestone n={r.milestone} />
      <div className="gm-score"><b>{x.total ?? 0}</b><span>points</span></div>
      <p className="gm-line">{line}</p>
      {right != null && <div className="gm-dots" aria-hidden="true">{x.right.map((ok, i) => <i key={i} className={ok ? "y" : "n"}>{ok ? "✓" : "✗"}</i>)}</div>}
      <p className="muted">{x.base ?? 0} for answers{x.bonus ? ` + ${x.bonus} speed bonus` : ""}, in {Math.floor((x.seconds || 0) / 60)}m {(x.seconds || 0) % 60}s.</p>
      {!r.milestone && r.streak > 1 && <p className="gm-line">🔥 {r.streak} in a row</p>}
      <p className="hint">{r.revealed ? "Answers are on the day’s page." : "Answers are revealed tomorrow, once today’s game has closed. No spoilers at dinner! 🤫"}</p>
      {share && share.game && <ScoreShare game={share.game} kind={share.kind} day={share.day} type={x.type} result={x} streak={r.streak} url={share.url} />}
      <button className="btn red wide" onClick={onClose}>Back to the calendar</button>
    </div>
  );
}

// Trivia and odd one out: one question at a time, then submit all five.
function Choices({ items, busy, onSubmit, grid }) {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState(items.map(() => null));
  const q = items[i];
  const last = i === items.length - 1;
  function pick(k) { const n = [...picks]; n[i] = k; setPicks(n); if (!last) setTimeout(() => setI(i + 1), 220); }
  return (
    <div>
      <div className="gm-steps" aria-hidden="true">{items.map((_, k) => <i key={k} className={k === i ? "on" : picks[k] != null ? "done" : ""} />)}</div>
      <p className="gm-q"><small>{i + 1} of {items.length}</small>{q.q}</p>
      <div className={"gm-opts" + (grid ? " grid" : "")}>
        {q.options.map((o, k) => <button key={k} className={picks[i] === k ? "on" : ""} onClick={() => pick(k)}>{o}</button>)}
      </div>
      <div className="row between" style={{ marginTop: "1rem" }}>
        <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        {last ? <button className="btn red" disabled={busy || picks.some(p => p == null)} onClick={() => onSubmit(picks)}>{busy ? "Checking…" : "Submit answers"}</button>
          : <button className="btn" onClick={() => setI(i + 1)}>Next</button>}
      </div>
    </div>
  );
}

// Anagram race. New games (from 7 Dec 2026) also show each word's first letter as a hint.
function Anagram({ scrambled, hints, busy, onSubmit }) {
  const [v, setV] = useState(scrambled.map(() => ""));
  const done = v.filter(x => x).length;
  return (
    <div className="gm-anagram">
      <p className="hint" style={{ margin: "0 0 .6rem" }}>Unscramble each word and type it in the box under its letters. Leave a box empty to skip it.</p>
      {scrambled.map((s, i) => <div key={i} className={"ga-row" + (v[i].length === s.length ? " full" : "")}>
        <div className="ga-top">
          <span className="ga-n">{i + 1}</span>
          <div className="ga-tiles" aria-label={`Letters: ${s.split("").join(" ")}`}>{s.split("").map((c, k) => <span key={k}>{c}</span>)}</div>
          {hints && hints[i] && <><i className="ga-br" aria-hidden="true" /><span className="ga-hint">Starts with {hints[i]}</span></>}
        </div>
        <input aria-label={`Word ${i + 1}${hints && hints[i] ? `, starts with ${hints[i]}` : ""}`} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={s.length} value={v[i]}
          className={v[i].length === s.length ? "full" : ""} onChange={e => { const n = [...v]; n[i] = e.target.value.replace(/[^a-z]/gi, ""); setV(n); }}
          placeholder={hints && hints[i] ? `${hints[i]} ${"_ ".repeat(s.length - 1).trim()}` : `Type the word (${s.length} letters)`} autoFocus={i === 0} />
      </div>)}
      <button className="btn red wide" disabled={busy || v.every(x => !x)} onClick={() => onSubmit(v)}>{busy ? "Checking…" : `Submit words (${done} of ${scrambled.length})`}</button>
    </div>
  );
}

// 6×6 Sudoku with 2×3 boxes. Clashes are highlighted; the answer itself is never sent to the phone.
function Sudoku({ givens, busy, onSubmit }) {
  const [g, setG] = useState(givens.map(r => [...r]));
  const [sel, setSel] = useState(null);
  const clash = useMemo(() => {
    const bad = new Set();
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const v = g[i][j]; if (!v) continue;
      for (let k = 0; k < 6; k++) {
        if (k !== j && g[i][k] === v) bad.add(`${i},${j}`);
        if (k !== i && g[k][j] === v) bad.add(`${i},${j}`);
      }
      const bi = Math.floor(i / 2) * 2, bj = Math.floor(j / 3) * 3;
      for (let a = bi; a < bi + 2; a++) for (let b = bj; b < bj + 3; b++) if ((a !== i || b !== j) && g[a][b] === v) bad.add(`${i},${j}`);
    }
    return bad;
  }, [g]);
  const set = v => { if (!sel) return; const [i, j] = sel; if (givens[i][j]) return; const n = g.map(r => [...r]); n[i][j] = v; setG(n); };
  useEffect(() => {
    const k = e => { if (/^[1-6]$/.test(e.key)) set(Number(e.key)); if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") set(0); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const full = g.every(r => r.every(Boolean));
  return (
    <div className="gm-sudoku">
      <p className="hint center" style={{ marginTop: 0 }}>Every row, column and 2×3 box needs 1 to 6 once each.</p>
      <div className="gs-grid" role="grid" aria-label="Sudoku grid">
        {g.map((row, i) => row.map((v, j) => {
          const given = !!givens[i][j], on = sel && sel[0] === i && sel[1] === j;
          return <button key={`${i}${j}`} role="gridcell" aria-label={`Row ${i + 1}, column ${j + 1}${v ? `: ${v}` : ", empty"}`}
            className={(given ? "given " : "") + (on ? "on " : "") + (clash.has(`${i},${j}`) ? "bad " : "") + (j === 2 ? "br " : "") + (i % 2 === 1 && i < 5 ? "bb" : "")}
            onClick={() => setSel([i, j])}>{v || ""}</button>;
        }))}
      </div>
      <div className="gs-pad">{[1, 2, 3, 4, 5, 6].map(n => <button key={n} onClick={() => set(n)} disabled={!sel}>{n}</button>)}<button onClick={() => set(0)} disabled={!sel} aria-label="Clear">⌫</button></div>
      <button className="btn red wide" disabled={busy || !full} onClick={() => onSubmit(g)}>{busy ? "Checking…" : full ? "Submit grid" : "Fill every square to submit"}</button>
    </div>
  );
}

// Make the number: tap numbers and signs to build a sum that uses all four numbers.
function evalSum(text) {
  const s = text.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s+/g, "");
  if (!s || /[^0-9+\-*/()]/.test(s)) return null;
  let i = 0;
  const num = () => { if (s[i] === "(") { i++; const v = ex(); if (s[i++] !== ")") throw 0; return v; } const j = i; while (/[0-9]/.test(s[i] || "")) i++; if (j === i) throw 0; return Number(s.slice(j, i)); };
  const term = () => { let v = num(); while (s[i] === "*" || s[i] === "/") { const o = s[i++]; const b = num(); if (o === "/" && !b) throw 0; v = o === "*" ? v * b : v / b; } return v; };
  const ex = () => { let v = term(); while (s[i] === "+" || s[i] === "-") { const o = s[i++]; const b = term(); v = o === "+" ? v + b : v - b; } return v; };
  try { const v = ex(); return i === s.length ? v : null; } catch { return null; }
}
function NumberGame({ numbers, target, busy, onSubmit }) {
  const [parts, setParts] = useState([]); // { t: "n", i } or { t: "op", v }
  const used = new Set(parts.filter(p => p.t === "n").map(p => p.i));
  const text = parts.map(p => (p.t === "n" ? numbers[p.i] : p.v)).join(" ");
  const value = evalSum(text);
  const all = used.size === 4;
  const show = value == null ? "…" : Number.isInteger(value) ? value : Math.round(value * 100) / 100;
  return (
    <div className="gm-number">
      <div className="gn-target"><span>Target</span><b>{target}</b></div>
      <div className="gn-expr" aria-live="polite">{text || <span className="muted">Tap numbers and signs below</span>}<em>= {show}</em></div>
      <div className="gn-nums">{numbers.map((n, i) => <button key={i} disabled={used.has(i)} onClick={() => setParts([...parts, { t: "n", i }])}>{n}</button>)}</div>
      <div className="gn-ops">{["+", "−", "×", "÷", "(", ")"].map(o => <button key={o} onClick={() => setParts([...parts, { t: "op", v: o }])}>{o}</button>)}
        <button onClick={() => setParts(parts.slice(0, -1))} aria-label="Undo">⌫</button><button onClick={() => setParts([])}>Clear</button></div>
      <button className="btn red wide" disabled={busy || !all || value == null} onClick={() => onSubmit(text)}>{busy ? "Checking…" : !all ? "Use all four numbers" : value == null ? "Finish the sum" : `Submit ${show}`}</button>
      <p className="hint center">Exact earns 100. Within 2 earns 60, within 5 earns 30.</p>
    </div>
  );
}

// Daily word: 6 tries, colours after each guess. Each guess is checked on the server.
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
function Word({ gameId, day, initial, onFinish }) {
  const [guesses, setGuesses] = useState((initial && initial.guesses) || []);
  const [marks, setMarks] = useState((initial && initial.marks) || []);
  const [cur, setCur] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const keyState = {};
  const rank = { x: 1, y: 2, g: 3 };
  guesses.forEach((g, r) => g.split("").forEach((c, k) => { const m = (marks[r] || "")[k]; if (m && (rank[m] > (rank[keyState[c]] || 0))) keyState[c] = m; }));
  async function go() {
    if (cur.length !== 5) { setMsg({ text: "Five letters, please.", err: true }); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await api(`/api/games/${gameId}`, { body: { action: "guess", day, guess: cur } });
      const g = [...guesses, cur], m = r.marks || [...marks];
      setGuesses(g); setMarks(m); setCur("");
      if (r.done) setTimeout(() => onFinish(r), 900);
    } catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  const press = k => { if (busy) return; if (k === "enter") return go(); if (k === "del") return setCur(cur.slice(0, -1)); if (cur.length < 5) setCur(cur + k); };
  useEffect(() => {
    const h = e => { if (e.metaKey || e.ctrlKey) return; if (e.key === "Enter") press("enter"); else if (e.key === "Backspace") press("del"); else if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase()); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  });
  const rows = Array.from({ length: 6 }, (_, r) => (r < guesses.length ? guesses[r] : r === guesses.length ? cur : ""));
  return (
    <div className="gm-word">
      <div className="gw-board" aria-label="Your guesses">
        {rows.map((w, r) => <div key={r} className="gw-row">{Array.from({ length: 5 }, (_, k) => {
          const m = r < guesses.length ? marks[r][k] : "";
          return <span key={k} className={(m ? "m-" + m : "") + (w[k] ? " typed" : "")} style={m ? { transitionDelay: `${k * 90}ms` } : null}>{w[k] || ""}</span>;
        })}</div>)}
      </div>
      <Msg m={msg} />
      {/* A big Submit button (8 Dec 2026): people didn't know to press Enter and left, thinking the game was stuck. */}
      <button type="button" className={"gw-submit" + (cur.length === 5 ? " ready" : "")} onClick={() => press("enter")} disabled={busy || cur.length !== 5}>
        {busy ? "Checking…" : cur.length === 5 ? "Submit guess ✓" : `Type ${5 - cur.length} more letter${5 - cur.length === 1 ? "" : "s"}`}
      </button>
      <p className="hint center" style={{ margin: ".2rem 0 .4rem" }}>{guesses.length ? `${6 - guesses.length} ${6 - guesses.length === 1 ? "try" : "tries"} left. ` : ""}Tap 5 letters, then Submit guess.</p>
      <div className="gw-keys">{ROWS.map((row, i) => <div key={i}>
        {i === 2 && <button className="wide" onClick={() => press("enter")} disabled={busy}>Submit</button>}
        {row.split("").map(c => <button key={c} className={keyState[c] ? "m-" + keyState[c] : ""} onClick={() => press(c)}>{c}</button>)}
        {i === 2 && <button className="wide" onClick={() => press("del")} aria-label="Delete">⌫</button>}
      </div>)}</div>
      <p className="hint center">Green: right letter, right place. Gold: in the word, other place. Grey: not in the word.</p>
    </div>
  );
}
