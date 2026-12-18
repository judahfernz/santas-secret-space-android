"use client";
import { useEffect, useRef, useState } from "react";
import "./phone-demo.css";

// A looping preview of the big moment: the gift tag flips, then a Secret Santa Chat plays out live.
const MESSAGES = [
  { mine: true, text: "Hi Meera! Quick question 🤫 dark or milk chocolate? 🍫" },
  { mine: false, text: "Dark, always! Who is this?? 😄" },
  { mine: true, text: "Just a friendly elf. And what's your favourite colour?" },
  { mine: false, text: "Emerald green 💚 Now I'm curious…" },
  { mine: true, text: "No peeking until Christmas! 🎄" }
];

// [time in ms, step]. Steps: 0 closed tag, 1 open tag, then typing / message pairs, then the gift chip.
const TIMELINE = (() => {
  const t = [[0, 0], [1300, 1]];
  let at = 2300;
  MESSAGES.forEach((m, i) => {
    t.push([at, { typing: m.mine ? "santa" : "giftee", shown: i }]);
    at += m.mine ? 1300 : 1600;
    t.push([at, { shown: i + 1 }]);
    at += 700;
  });
  t.push([at + 300, { shown: MESSAGES.length, gift: true }]);
  t.push([at + 5200, "reset"]);
  return t;
})();

const FINAL = { open: true, shown: MESSAGES.length, typing: null, gift: true };
const START = { open: false, shown: 0, typing: null, gift: false };

export default function PhoneDemo() {
  const [s, setS] = useState(START);
  const ref = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setS(FINAL); return; }
    let timers = [];
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const run = () => {
      clear();
      setS(START);
      for (const [at, step] of TIMELINE) {
        timers.push(setTimeout(() => {
          if (step === "reset") return run();
          if (step === 0) return setS(START);
          if (step === 1) return setS(x => ({ ...x, open: true }));
          setS(x => ({ ...x, open: true, shown: step.shown, typing: step.typing || null, gift: !!step.gift }));
        }, at));
      }
    };
    // Only play while the phone is on screen.
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) run(); else clear(); }, { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);
    return () => { io.disconnect(); clear(); };
  }, []);

  useEffect(() => { const el = listRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }, [s.shown, s.typing]);

  return (
    <div className="phone" ref={ref} aria-hidden="true">
      <div className="screen">
        <div className="demo-tagwrap">
          <div className={"demo-tag" + (s.open ? " open" : "")}>
            <div className="demo-face demo-front"><span>🎁</span><small>Tap to open</small></div>
            <div className="demo-face demo-back">
              <small>You’re the Secret Santa for</small>
              <b>Aunty Meera</b>
              <small>Loves filter coffee, hates clutter</small>
            </div>
          </div>
        </div>

        <div className="demo-chat">
          <div className="demo-head">
            <span className="demo-ava">M</span>
            <span className="demo-who"><b>Meera</b><small>{s.typing === "giftee" ? "typing…" : <><i className="live" /> online</>}</small></span>
          </div>
          <div className="demo-list" ref={listRef}>
            {MESSAGES.slice(0, s.shown).map((m, i) =>
              <div key={i} className={"demo-msg" + (m.mine ? " mine" : "")}>{m.text}</div>)}
            {s.typing && <div className={"demo-msg typing" + (s.typing === "santa" ? " mine" : "")}><i /><i /><i /></div>}
          </div>
          <div className="demo-input"><span className={s.typing === "santa" ? "busy" : ""}>{s.typing === "santa" ? "Typing…" : "Message Meera…"}</span><b>➤</b></div>
        </div>

        <div className={"demo-gift" + (s.gift ? " on" : "")}>🎁 Marked as bought. Meera’s been told (not by whom!)</div>
      </div>
    </div>
  );
}
