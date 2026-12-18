"use client";
import { useEffect, useRef, useState } from "react";
import { currentLang } from "@/lib/lang";
import "./explainer.css";

// "Watch how to play": a 30-second animated walk-through of a game, played out on a pretend board with a caption
// for each step. It runs in the page (no video file), so it works in every language and on slow connections.
// Pause, replay and step back or forward at any time. With "reduce motion" on, it waits for Next instead.
// Each step's caption is also read aloud (🔊 Sound, on unless turned off).

const Tiles = ({ letters, glow, small }) => <div className={"ex-tiles" + (small ? " sm" : "")}>{letters.split("").map((c, i) => <span key={i} className={glow === i ? "glow" : ""}>{c}</span>)}</div>;
const Finger = ({ style }) => <span className="ex-finger" style={style} aria-hidden="true">👆</span>;
const Pop = ({ children, kind = "good" }) => <span className={"ex-pop " + kind}>{children}</span>;
const typed = (word, p, n = word.length) => word.slice(0, Math.min(n, Math.floor(p * (n + 1.5))));

// A Daily-word row: letters with colour marks (g green, y gold, x grey) that flip in one by one.
function WordRow({ word = "", marks = "", show = 0, focus }) {
  return <div className="ex-wrow">{Array.from({ length: 5 }, (_, i) => {
    const m = i < show ? marks[i] : "";
    return <span key={i} className={(m ? "m-" + m : "") + (word[i] ? " typed" : "") + (focus && focus.includes(i) && m ? " focus" : "")}>{word[i] || ""}</span>;
  })}</div>;
}

const SCRIPTS = {
  anagram: [
    { d: 4500, cap: "Each word’s letters are mixed up in the green tiles.", view: () => <><Tiles letters="LNISET" /><div className="ex-input">Type the word (6 letters)</div></> },
    { d: 5000, cap: "Find a festive word hiding in them. If the first letter is shown, start from it.", view: () => <><span className="ex-chip">Starts with T</span><Tiles letters="LNISET" glow={5} /><div className="ex-input">T _ _ _ _ _</div></> },
    { d: 6500, cap: "Tap the box under the tiles and type the word.", view: p => <><Tiles letters="LNISET" /><div className="ex-input on">{typed("TINSEL", p) || "|"}</div><Finger style={{ right: "18%", top: "62%" }} /></> },
    { d: 4000, cap: "Every right word scores 20 points.", view: () => <><Tiles letters="LNISET" /><div className="ex-input ok">TINSEL ✓</div><Pop>+20</Pop></> },
    { d: 5000, cap: "There are 5 words. Stuck on one? Leave its box empty and go on to the next.", view: () => <div className="ex-list">
      {[["LNISET", "TINSEL"], ["WMOSNNA", "SNOWMAN"], ["HELIGS", ""], ["ERTWAH", "WREATH"], ["NOFETF", "TOFFEE"]].map(([a, b], i) =>
        <div key={i} className="ex-li"><Tiles letters={a} small /><span className={"ex-mini" + (b ? "" : " empty")}>{b || "skip"}</span></div>)}</div> },
    { d: 5000, cap: "Then tap Submit words. Faster answers earn up to 20 bonus points.", view: () => <><div className="ex-btn pulse">Submit words</div><Pop kind="gold">⏱ + speed bonus</Pop><Finger style={{ left: "58%", top: "45%" }} /></> }
  ],
  word: [
    { d: 4000, cap: "Guess the hidden 5-letter word. You get 6 tries.", view: () => <div className="ex-board">{[0, 1, 2].map(i => <WordRow key={i} />)}</div> },
    { d: 4500, cap: "Type any real 5-letter word with the letter keys, then tap Submit guess.", view: p => <div className="ex-board"><WordRow word={typed("SNOWY", p)} /><WordRow /><WordRow /></div> },
    { d: 5000, cap: "The tiles change colour. Grey means that letter isn’t in the word at all.", view: p => <div className="ex-board"><WordRow word="SNOWY" marks="xyxxg" show={Math.ceil(p * 8)} focus={[0, 2, 3]} /><WordRow /><WordRow /></div> },
    { d: 4000, cap: "Gold means the letter is in the word, but in a different spot.", view: () => <div className="ex-board"><WordRow word="SNOWY" marks="xyxxg" show={5} focus={[1]} /><WordRow /><WordRow /></div> },
    { d: 4000, cap: "Green means right letter, right spot.", view: () => <div className="ex-board"><WordRow word="SNOWY" marks="xyxxg" show={5} focus={[4]} /><WordRow /><WordRow /></div> },
    { d: 5500, cap: "Use the colours for your next guess: keep the greens, move the golds, drop the greys.", view: p => <div className="ex-board"><WordRow word="SNOWY" marks="xyxxg" show={5} /><WordRow word={p < .6 ? typed("CANDY", p / .6) : "CANDY"} marks="ggggg" show={p < .6 ? 0 : Math.ceil((p - .6) * 14)} /><WordRow /></div> },
    { d: 3000, cap: "Solved! The fewer guesses you need, the more points: 100 for one guess, 15 fewer for each extra.", view: () => <div className="ex-board"><WordRow word="SNOWY" marks="xyxxg" show={5} /><WordRow word="CANDY" marks="ggggg" show={5} /><Pop>+85</Pop></div> }
  ],
  trivia: [
    { d: 5000, cap: "Five quick questions, one at a time.", view: () => <Quiz grid q="Which planet is known as the red planet?" opts={["Venus", "Mars", "Jupiter", "Saturn"]} /> },
    { d: 6000, cap: "Tap the answer you think is right. The next question comes up by itself.", view: p => <Quiz grid q="Which planet is known as the red planet?" opts={["Venus", "Mars", "Jupiter", "Saturn"]} pick={p > .4 ? 1 : null} finger={1} /> },
    { d: 6000, cap: "Changed your mind? Tap Back to change an answer before you submit.", view: () => <Quiz grid q="How many legs does a spider have?" opts={["6", "8", "10", "12"]} back /> },
    { d: 6000, cap: "After question 5, tap Submit answers.", view: () => <><div className="ex-steps">{[1, 2, 3, 4, 5].map(i => <i key={i} className="done" />)}</div><div className="ex-btn pulse">Submit answers</div></> },
    { d: 7000, cap: "Each right answer scores 20 points, plus up to 20 for speed. Answers show tomorrow.", view: () => <><Pop>4 of 5 right · 80</Pop><Pop kind="gold">+ speed bonus</Pop></> }
  ],
  odd: [
    { d: 5500, cap: "You see 4 things. Three of them have something in common.", view: () => <Quiz grid q="Which one doesn’t belong?" opts={["Apple", "Banana", "Carrot", "Mango"]} /> },
    { d: 6500, cap: "Tap the one that doesn’t belong.", view: p => <Quiz grid q="Which one doesn’t belong?" opts={["Apple", "Banana", "Carrot", "Mango"]} pick={p > .45 ? 2 : null} finger={2} /> },
    { d: 6000, cap: "Here it’s Carrot: the others are all fruit.", view: () => <Quiz grid q="Which one doesn’t belong?" opts={["Apple", "Banana", "Carrot", "Mango"]} pick={2} good /> },
    { d: 6000, cap: "Do all 5 sets, then tap Submit answers.", view: () => <><div className="ex-steps">{[1, 2, 3, 4, 5].map(i => <i key={i} className="done" />)}</div><div className="ex-btn pulse">Submit answers</div></> },
    { d: 6000, cap: "20 points for each right answer, plus up to 20 for speed.", view: () => <Pop>+20 each</Pop> }
  ],
  sudoku: [
    { d: 6000, cap: "Fill the grid so every row, column and 2×3 box has the numbers 1 to 6 once each.", view: () => <MiniSudoku /> },
    { d: 6000, cap: "Tap an empty square, then tap a number below the grid.", view: p => <MiniSudoku sel fill={p > .5 ? 2 : 0} finger /> },
    { d: 6000, cap: "A number that clashes with its row, column or box turns red. Tap ⌫ to clear it.", view: () => <MiniSudoku sel fill={4} bad /> },
    { d: 6000, cap: "Keep going until every square is filled, then tap Submit grid.", view: () => <><MiniSudoku full /><div className="ex-btn pulse">Submit grid</div></> },
    { d: 6000, cap: "A correct grid scores 100 points, plus up to 20 for speed.", view: () => <Pop>+100</Pop> }
  ],
  number: [
    { d: 6000, cap: "You get four numbers and a target. Use all four numbers, each once, to make the target.", view: () => <Sum nums={[2, 3, 4, 6]} target={24} /> },
    { d: 8000, cap: "Tap a number, then a sign (+ − × ÷), then another number. Brackets are allowed.", view: p => <Sum nums={[2, 3, 4, 6]} target={24} expr={["6", " × ", "4", " × ", "(", "3", " − ", "2", ")"].slice(0, Math.ceil(p * 9)).join("")} /> },
    { d: 6000, cap: "The total shows as you go. Here 6 × 4 × (3 − 2) makes exactly 24.", view: () => <Sum nums={[2, 3, 4, 6]} target={24} expr="6 × 4 × (3 − 2)" total={24} /> },
    { d: 4500, cap: "When all four are used, tap Submit.", view: () => <div className="ex-btn pulse">Submit</div> },
    { d: 5500, cap: "Exact scores 100. Within 2 scores 60, within 5 scores 30. Plus up to 20 for speed.", view: () => <><Pop>Exact · 100</Pop><Pop kind="gold">±2 · 60</Pop><Pop kind="gold">±5 · 30</Pop></> }
  ]
};

function Quiz({ q, opts, pick, finger, grid, back, good }) {
  return <div className="ex-quiz"><p>{q}</p><div className={"ex-opts" + (grid ? " grid" : "")}>{opts.map((o, i) =>
    <span key={i} className={(pick === i ? "on" : "") + (good && pick === i ? " good" : "")}>{o}{finger === i && pick == null && <Finger style={{ right: "-.4rem", top: ".3rem" }} />}</span>)}</div>
    {back && <div className="ex-row"><span className="ex-btn sm pulse">Back</span><span className="ex-btn sm ghost">Next</span></div>}</div>;
}
const SOL = [[1, 2, 3, 4, 5, 6], [4, 5, 6, 1, 2, 3], [2, 3, 1, 5, 6, 4], [5, 6, 4, 2, 3, 1], [3, 1, 2, 6, 4, 5], [6, 4, 5, 3, 1, 2]];
const GRID = [[1, 0, 3, 4, 0, 6], [0, 5, 0, 1, 2, 0], [2, 0, 1, 0, 6, 4], [5, 6, 0, 2, 0, 1], [0, 1, 2, 0, 4, 0], [6, 0, 5, 3, 0, 2]];
function MiniSudoku({ sel, fill, bad, finger, full }) {
  return <div className="ex-sud">{GRID.map((row, i) => row.map((v, j) => {
    const at = i === 0 && j === 1;
    const shown = full ? SOL[i][j] : v || (at && fill) || "";
    return <span key={i + "-" + j} className={(v ? "giv" : "") + (sel && at ? " sel" : "") + (bad && at ? " bad" : "") + (j === 2 ? " br" : "") + (i % 2 === 1 ? " bb" : "")}>{shown}{finger && at && !fill && <Finger style={{ right: "-.6rem", top: ".5rem" }} />}</span>;
  }))}</div>;
}
function Sum({ nums, target, expr = "", total }) {
  return <div className="ex-sum"><div className="ex-target"><small>Target</small><b>{target}</b></div>
    <div className="ex-nums">{nums.map(n => <span key={n} className={expr.includes(String(n)) ? "used" : ""}>{n}</span>)}</div>
    <div className="ex-expr">{expr || "Tap a number to start"}</div>{total != null && <Pop>= {total} ✓</Pop>}</div>;
}

export const hasExplainer = type => !!SCRIPTS[type];

// The button and the player. Starts playing when opened; closes back to the rules.
export default function Explainer({ type, name }) {
  const script = SCRIPTS[type];
  const [open, setOpen] = useState(false);
  if (!script) return null;
  const secs = Math.round(script.reduce((s, x) => s + x.d, 0) / 1000);
  if (!open) return (
    <button type="button" className="ex-open" onClick={() => setOpen(true)}>
      <span className="ex-play" aria-hidden="true">▶</span>
      <span><b>Watch how to play</b><small>{secs}-second walk-through{name ? ` of ${name}` : ""}</small></span>
    </button>
  );
  return <Player script={script} name={name} onClose={() => setOpen(false)} />;
}

// Voice-over (8 Dec 2026): each step's caption is read aloud by the phone's own voice, in the language the page is
// shown in (it reads the caption as it appears on screen, so translated captions are read in that language).
// 🔊 Sound turns it on or off and is remembered on the phone. The walk-through waits for each line to finish.
const VOICE_TAGS = { en: "en-GB", es: "es-ES", fr: "fr-FR", de: "de-DE", pt: "pt-BR", nb: "nb-NO", ru: "ru-RU", ar: "ar-SA", hi: "hi-IN", id: "id-ID", zh: "zh-CN", ja: "ja-JP" };
const canTalk = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
function voiceFor(tag) {
  const vs = (canTalk() && speechSynthesis.getVoices()) || [];
  const base = tag.split("-")[0];
  const same = vs.filter(v => (v.lang || "").toLowerCase().replace("_", "-").startsWith(base));
  const nice = /natural|neural|premium|enhanced|google|samantha|daniel|serena|karen|moira|aria|jenny|libby|sonia/i;
  return same.find(v => v.lang.replace("_", "-") === tag && nice.test(v.name)) || same.find(v => nice.test(v.name)) || same.find(v => v.lang.replace("_", "-") === tag) || same[0] || null;
}
function soundPref() { try { return localStorage.getItem("ss-ex-sound") !== "off"; } catch { return true; } }

function Player({ script, name, onClose }) {
  const total = script.reduce((s, x) => s + x.d, 0);
  const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(() => canTalk() && soundPref());
  const last = useRef(null);
  const box = useRef(null);
  const cap = useRef(null);
  const talking = useRef(false);   // while a line is being read, the step holds at its end
  useEffect(() => { box.current && box.current.focus(); }, []);
  useEffect(() => {
    if (paused || t >= total) return;
    let raf;
    const tick = now => {
      if (last.current == null) last.current = now;
      const dt = now - last.current; last.current = now;
      setT(x => {
        const n = x + dt;
        // Reduced motion: hold each step at its end until Next is tapped.
        if (reduce || talking.current) { let acc = 0; for (const s of script) { acc += s.d; if (x < acc) return Math.min(n, acc - 1); } }
        return Math.min(n, total);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); last.current = null; };
  }, [paused, t >= total]); // eslint-disable-line react-hooks/exhaustive-deps
  let acc = 0, idx = 0;
  for (let i = 0; i < script.length; i++) { if (t < acc + script[i].d || i === script.length - 1) { idx = i; break; } acc += script[i].d; }
  const scene = script[idx];
  const p = Math.max(0, Math.min(1, (t - acc) / scene.d));
  const startOf = i => script.slice(0, i).reduce((s, x) => s + x.d, 0);
  const go = i => { setT(startOf(Math.max(0, Math.min(script.length - 1, i)))); };
  const done = t >= total;
  // Read the caption aloud whenever the step changes (and stop when paused, closed or muted).
  useEffect(() => {
    if (!canTalk()) return;
    speechSynthesis.cancel(); talking.current = false;
    if (!sound || paused) return;
    let gone = false, guard = 0;
    const timer = setTimeout(() => {   // a moment for the caption to be translated on screen
      if (gone || !cap.current) return;
      const text = cap.current.innerText.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").trim();
      if (!text) return;
      const tag = VOICE_TAGS[currentLang()] || "en-GB";
      const u = new SpeechSynthesisUtterance(text);
      u.lang = tag; const v = voiceFor(tag); if (v) u.voice = v;
      u.rate = 1; u.pitch = 1;
      const end = () => { talking.current = false; };
      u.onend = end; u.onerror = end;
      talking.current = !done;
      // Some phones never say they've finished: let the walk-through carry on after a generous wait.
      guard = setTimeout(end, 1500 + text.length * 90);
      speechSynthesis.speak(u);
    }, 180);
    return () => { gone = true; clearTimeout(timer); clearTimeout(guard); };
  }, [idx, done, sound, paused]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (canTalk()) speechSynthesis.cancel(); }, []);
  const flipSound = () => { const v = !sound; setSound(v); try { localStorage.setItem("ss-ex-sound", v ? "on" : "off"); } catch {} };
  return (
    <section className="ex-player" aria-label={`How to play${name ? ` ${name}` : ""}`} tabIndex={-1} ref={box}
      onKeyDown={e => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") go(idx + 1); if (e.key === "ArrowLeft") go(idx - 1); }}>
      <div className="ex-stage" aria-hidden="true">
        <div className="ex-snow" />
        <div className="ex-scene" key={idx}>{scene.view(p)}</div>
        <span className="ex-step">{idx + 1} / {script.length}</span>
      </div>
      <p className="ex-cap" aria-live="polite" ref={cap}>{done ? "That’s it! Tap Start when you’re ready. Good luck! 🎄" : scene.cap}</p>
      <div className="ex-bar" aria-hidden="true">{script.map((s, i) => <i key={i} style={{ flex: s.d }}><b style={{ width: i < idx ? "100%" : i === idx ? `${(done ? 1 : p) * 100}%` : 0 }} /></i>)}</div>
      <div className="ex-ctl">
        <button type="button" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous step">‹ Back</button>
        {done ? <button type="button" className="main" onClick={() => setT(0)}>↻ Watch again</button>
          : <button type="button" className="main" onClick={() => setPaused(!paused)}>{paused ? "▶ Play" : "❚❚ Pause"}</button>}
        <button type="button" onClick={() => (idx === script.length - 1 ? setT(total) : go(idx + 1))} disabled={done} aria-label="Next step">Next ›</button>
        {canTalk() && <button type="button" className={"ex-sound" + (sound ? " on" : "")} onClick={flipSound} aria-pressed={sound} aria-label={sound ? "Sound on: tap to mute the voice" : "Sound off: tap to hear the voice"}>{sound ? "🔊 Sound" : "🔇 Sound"}</button>}
        <button type="button" className="close" onClick={onClose}>Close</button>
      </div>
    </section>
  );
}
