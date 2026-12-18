"use client";
// Pieces shared by the kids' corner pages (14 Dec 2026): the grown-up gate, the Nice List card, the reindeer friend
// who grows with every card, the present that unwraps, and the face picker.
import { useEffect, useRef, useState } from "react";
import { FACES, LEVELS } from "@/lib/kidgames";
import { sfx, say } from "./KidPlayer";

// Grown-ups only: a sum small children can't do yet. Keeps little fingers from giving themselves stars.
// The Toybox round font (Fredoka) for the kids' corner and its games (18 Dec 2026).
if (typeof document !== "undefined" && !document.getElementById("ty-font")) { const l = document.createElement("link"); l.id = "ty-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap"; document.head.appendChild(l); }

export function ParentGate({ onPass, onCancel, why }) {
  const [q] = useState(() => { const a = 6 + Math.floor(Math.random() * 4), b = 5 + Math.floor(Math.random() * 5); return { a, b }; });
  const [v, setV] = useState("");
  const [bad, setBad] = useState(false);
  const ref = useRef(null);
  useEffect(() => { ref.current && ref.current.focus(); }, []);
  const check = e => { e.preventDefault(); if (Number(v) === q.a + q.b) onPass(); else { setBad(true); setV(""); } };
  return (
    <div className="kg-gate" role="dialog" aria-label="Grown-ups only">
      <form className="kg-gate-card" onSubmit={check}>
        <small>Grown-ups only</small>
        <h3>{why || "Check it's a grown-up"}</h3>
        <label htmlFor="kg-sum">What is {q.a} + {q.b}?</label>
        <input id="kg-sum" ref={ref} inputMode="numeric" pattern="[0-9]*" value={v} onChange={e => { setV(e.target.value.replace(/\D/g, "").slice(0, 3)); setBad(false); }} autoComplete="off" />
        {bad && <p className="msg err">Not quite. Try again.</p>}
        <div className="kg-gate-row"><button type="button" className="btn ghost" onClick={onCancel}>Cancel</button><button className="btn red" disabled={!v}>Continue</button></div>
      </form>
    </div>
  );
}

export function useGate() {
  const [ask, setAsk] = useState(null);
  const passed = useRef(0);
  const guard = (why, fn) => { if (Date.now() - passed.current < 5 * 60e3) return fn(); setAsk({ why, fn }); };
  const gate = ask ? <ParentGate why={ask.why} onCancel={() => setAsk(null)} onPass={() => { passed.current = Date.now(); const f = ask.fn; setAsk(null); f(); }} /> : null;
  return [guard, gate];
}

// The Nice List card: a ribbon of star spaces leading to a present. Little ones read progress as stars lighting up.
export function StarCard({ card, name, compact }) {
  const spaces = Array.from({ length: card.size }, (_, i) => i < card.have);
  return (
    <div className={"kg-card" + (compact ? " compact" : "")} aria-label={`Nice List card ${card.card}: ${card.have} of ${card.size} stars`}>
      <div className="kg-card-head"><b>{name ? `${name}'s ` : ""}Nice List</b><span>Card {card.card} · {card.have}/{card.size} ⭐</span></div>
      <div className="kg-path">
        {spaces.map((on, i) => <span key={i} className={"kg-dot" + (on ? " on" : "")} style={{ "--i": i }}>{on ? "★" : ""}</span>)}
        <span className="kg-goal" aria-hidden="true">🎁</span>
      </div>
    </div>
  );
}

// The reindeer friend. Every full card is a new level, and the friend gets something new.
const GEAR = ["", "🎀", "🔔", "✨", "🎩", "🌟"];
export function Buddy({ level, done, face, small }) {
  const lv = Math.min(done, LEVELS.length - 1);
  return (
    <div className={"kg-buddy lv" + lv + (small ? " small" : "")} aria-label={`Reindeer friend, level ${lv + 1}: ${level}`}>
      <img src="/art/kid-buddy.webp" alt="" width="400" height="400" />
      {lv >= 1 && <span className="kg-gear g1" aria-hidden="true">{GEAR[1]}</span>}
      {lv >= 2 && <span className="kg-gear g2" aria-hidden="true">{GEAR[2]}</span>}
      {lv >= 4 && <span className="kg-gear g4" aria-hidden="true">{GEAR[4]}</span>}
      {lv >= 3 && <span className="kg-glow" aria-hidden="true" />}
      {face && <span className="kg-badge" aria-hidden="true">{FACES[face]}</span>}
    </div>
  );
}

// A full card's present. Tapping it shakes, rips the paper and shows what the grown-ups put inside.
export function Present({ ready, onOpen, kidName }) {
  const [state, setState] = useState("closed");
  const [inside, setInside] = useState(null);
  const open = async () => {
    if (state !== "closed") return;
    setState("shaking"); sfx.pick();
    setTimeout(async () => {
      let r = null; try { r = await onOpen(ready.card); } catch {}
      setInside(r && r.reward ? r.reward : { text: ready.text });
      setState("open"); sfx.fanfare();
      say(r && r.reward && r.reward.text ? `Surprise! ${r.reward.text}!` : `Hooray! Santa is still choosing your present, ${kidName}. Ask a grown-up!`);
    }, 1100);
  };
  return (
    <div className={"kg-present " + state}>
      {state !== "open" ? <button type="button" className="kg-box" onClick={open} aria-label="Open your present">
        <span className="kg-lid" aria-hidden="true" /><span className="kg-boxbody" aria-hidden="true" /><span className="kg-bow" aria-hidden="true">🎀</span>
      </button> : <div className="kg-reveal">
        <span className="kg-rays" aria-hidden="true" />
        {inside && inside.text ? <><small>Card {ready.card} present</small><b>{inside.text}</b>{inside.url && <a href={inside.url} target="_blank" rel="noopener noreferrer">See it</a>}</>
          : <><small>Card {ready.card} present</small><b>Santa is still choosing!</b><span>Ask a grown-up what's inside.</span></>}
      </div>}
      {state === "closed" && <p>Your card is full! Tap the present!</p>}
    </div>
  );
}

export function FacePicker({ value, onChange }) {
  return (
    <div className="kg-faces" role="radiogroup" aria-label="Pick a friend">
      {Object.entries(FACES).map(([k, e]) => <button type="button" key={k} role="radio" aria-checked={value === k} className={value === k ? "on" : ""} onClick={() => onChange(k)}><span aria-hidden="true">{e}</span><small>{k}</small></button>)}
    </div>
  );
}
