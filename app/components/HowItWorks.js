"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./how-it-works.css";
import { playJingle, stopJingle, useJingle } from "./Jingle";

// "How it works": a 40-second animated walkthrough drawn in HTML, so it stays sharp at any size.
// Everything on screen is a function of time, so the same component plays on the landing page and
// can be filmed frame by frame into a video (see /how?film=1).
export const SCENES = [
  { k: "start", d: 5000, title: "Start a Secret Santa", sub: "Name it, set a budget. Two minutes, tops." },
  { k: "join", d: 4500, title: "Share one link", sub: "Family joins with just a name and email." },
  { k: "wish", d: 5000, title: "Wishlists fill themselves", sub: "Paste a shop link. Name, photo and price pop in." },
  { k: "draw", d: 5500, title: "A fair, secret draw", sub: "Nobody gets themselves, and nobody can peek." },
  { k: "elf", d: 5500, title: "Santa’s elf suggests gifts", sub: "Pick a budget and a kind of gift. Five ideas each." },
  { k: "chat", d: 5000, title: "Chat in secret", sub: "Ask about sizes and colours. They’ll never know it’s you." },
  { k: "family", d: 5500, title: "Your family, every year", sub: "Birthdays, a family tree, no repeats next year." },
  { k: "end", d: 4000, title: "Secret Santa, sorted.", sub: "Free, and no app store needed." }
];
export const TOTAL = SCENES.reduce((s, x) => s + x.d, 0);

const clamp = v => Math.max(0, Math.min(1, v));
const easeOut = v => 1 - Math.pow(1 - v, 3);
const prog = (p, a, b) => easeOut(clamp((p - a) / (b - a)));
const show = (p, a, b = a + 0.12, dy = 18) => { const e = prog(p, a, b); return { opacity: e, transform: `translateY(${(1 - e) * dy}px)` }; };
const pop = (p, a, b = a + 0.1) => { const e = prog(p, a, b); return { opacity: e, transform: `scale(${0.6 + 0.4 * e})` }; };
const type = (text, p, a, b) => text.slice(0, Math.round(text.length * clamp((p - a) / (b - a))));

export function sceneAt(t) {
  let at = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (t < at + SCENES[i].d || i === SCENES.length - 1) return { i, p: clamp((t - at) / SCENES[i].d) };
    at += SCENES[i].d;
  }
  return { i: 0, p: 0 };
}
export const startOf = i => SCENES.slice(0, i).reduce((s, x) => s + x.d, 0);

const PEOPLE = [["PD", "Priya", "#C0283C"], ["RD", "Rahul", "#1F5A44"], ["AM", "Meera", "#B8892B"], ["KR", "Kabir", "#2E8A64"], ["AR", "Anita", "#7A3B8F"], ["TD", "Tony", "#9A1F30"]];
const Ava = ({ p: [ini, , c], style, big }) => <span className={"hw-ava" + (big ? " big" : "")} style={{ background: c, ...style }}>{ini}</span>;

function Start({ p }) {
  const name = type("Family Christmas 2026", p, 0.08, 0.4);
  const pressed = p > 0.55 && p < 0.62;
  return (
    <div className="hw-col">
      <div className="hw-card" style={show(p, 0, 0.1)}>
        <label>Name</label>
        <div className="hw-input">{name}<i className="hw-caret" style={{ opacity: p < 0.42 ? 1 : 0 }} /></div>
        <label>Budget</label>
        <div className="hw-chips"><span className="hw-chip" style={pop(p, 0.42)}>₹1,500</span><span className="hw-chip ghost" style={pop(p, 0.46)}>Draw on 15 Dec</span></div>
        <div className={"hw-btn red" + (pressed ? " pressed" : "")} style={show(p, 0.48)}>Create Secret Santa</div>
      </div>
      <div className="hw-toast" style={show(p, 0.66)}>🔗 Invite link ready<b>santassecret.space/c/family-christmas</b></div>
    </div>
  );
}

function Join({ p }) {
  const n = PEOPLE.filter((_, i) => p > 0.22 + i * 0.09).length;
  return (
    <div className="hw-col">
      <div className="hw-wa" style={show(p, 0.02)}>
        <small>Family 🎄</small>
        Join our Secret Santa! Takes 30 seconds 🎁<span className="hw-link">santassecret.space/c/family-christmas</span>
      </div>
      <div className="hw-avas">{PEOPLE.map((x, i) => <Ava key={x[1]} p={x} big style={pop(p, 0.22 + i * 0.09)} />)}</div>
      <div className="hw-count" style={show(p, 0.24)}><b>{n}</b> {n === 1 ? "person is" : "people are"} in</div>
    </div>
  );
}

function Wish({ p }) {
  const url = type("amazon.in/sony-wh1000xm5-headphones", p, 0.05, 0.32);
  const stars = Math.round(5 * clamp((p - 0.66) / 0.18));
  return (
    <div className="hw-col">
      <div className="hw-row" style={show(p, 0)}>
        <div className="hw-input grow">{url || <span className="hw-ph">Paste a link…</span>}</div>
        <div className={"hw-btn red sm" + (p > 0.36 && p < 0.42 ? " pressed" : "")}>Fetch</div>
      </div>
      <div className="hw-product" style={show(p, 0.46)}>
        <div className="hw-thumb">🎧</div>
        <div>
          <b>Sony WH-1000XM5 Wireless Headphones</b>
          <div className="hw-meta"><span className="hw-price">₹26,990</span>
            <span className="hw-stars">{[0, 1, 2, 3, 4].map(i => <i key={i} className={i < stars ? "on" : ""}>★</i>)}</span>
            <span className="hw-top" style={{ opacity: stars === 5 ? 1 : 0 }}>Top wish!</span></div>
        </div>
      </div>
    </div>
  );
}

function Draw({ p }) {
  const spin = prog(p, 0.02, 0.5) * 540;
  const flip = prog(p, 0.56, 0.72) * 180;
  return (
    <div className="hw-draw">
      <div className="hw-ring" style={{ transform: `rotate(${spin}deg)`, opacity: 1 - prog(p, 0.5, 0.58) }}>
        {PEOPLE.map((x, i) => {
          const a = (i / PEOPLE.length) * Math.PI * 2;
          return <span key={x[1]} className="hw-ring-n" style={{ left: `${50 + 40 * Math.cos(a)}%`, top: `${50 + 40 * Math.sin(a)}%`, transform: `translate(-50%,-50%) rotate(${-spin}deg)` }}><Ava p={x} /></span>;
        })}
        <svg viewBox="0 0 100 100" className="hw-ring-line"><circle cx="50" cy="50" r="40" fill="none" stroke="#E3B95A" strokeWidth="1" strokeDasharray="3 3" /></svg>
      </div>
      <div className="hw-tag" style={{ opacity: prog(p, 0.5, 0.56) }}>
        <div className="hw-tag-in" style={{ transform: `rotateY(${flip}deg)` }}>
          <div className="hw-face">🎁<small>Tap to reveal</small></div>
          <div className="hw-face back"><small>You’re the Secret Santa for</small><b>Aunty Meera</b><small>Loves filter coffee</small></div>
        </div>
      </div>
      <div className="hw-lock" style={show(p, 0.78)}>🔒 Not even the organizer can see it</div>
    </div>
  );
}

function Elf({ p }) {
  const ranges = ["Under ₹1,000", "₹1,000–5,000", "₹5,000+"];
  const cats = ["Books", "Tech", "Food & treats", "Experiences"];
  const ideas = [["Filter coffee kit", "₹1,800"], ["Kindle Paperwhite", "₹4,999"], ["South Indian cooking class", "₹2,500"]];
  return (
    <div className="hw-col">
      <div className="hw-card tight" style={show(p, 0)}>
        <b className="hw-q">🧝 What’s your budget?</b>
        <div className="hw-chips">{ranges.map((r, i) => <span key={r} className={"hw-chip" + (i === 1 && p > 0.14 ? " on" : "")}>{r}</span>)}</div>
        <b className="hw-q">What kind of gift?</b>
        <div className="hw-chips">{cats.map((c, i) => <span key={c} className={"hw-chip" + ((i === 0 && p > 0.24) || (i === 2 && p > 0.3) ? " on" : "")}>{c}</span>)}</div>
      </div>
      <div className="hw-ideas tight">{ideas.map(([t, pr], i) => <div key={t} className="hw-idea" style={show(p, 0.42 + i * 0.1)}><b>{t}</b><span>{pr}</span><small>Look on Amazon.in</small></div>)}</div>
    </div>
  );
}

const CHAT = [[true, "Quick question 🤫 dark or milk chocolate?"], [false, "Dark, always! Who is this?? 😄"], [true, "Just a friendly elf. Favourite colour?"], [false, "Emerald green 💚"]];
function Chat({ p }) {
  return (
    <div className="hw-chat" style={show(p, 0)}>
      <div className="hw-chat-head"><Ava p={PEOPLE[2]} /><b>Meera</b><small>You appear as “Your Secret Santa”</small></div>
      <div className="hw-msgs">{CHAT.map(([mine, t], i) => <div key={i} className={"hw-msg" + (mine ? " mine" : "")} style={show(p, 0.1 + i * 0.17, 0.2 + i * 0.17, 10)}>{t}</div>)}</div>
      <div className="hw-bought" style={show(p, 0.82)}>🎁 Marked as bought. Meera’s been told (not by whom!)</div>
    </div>
  );
}

function Family({ p }) {
  const node = (x, a) => <span className="hw-fnode" style={pop(p, a)}><Ava p={x} />{x[1]}</span>;
  return (
    <div className="hw-col tight">
      <div className="hw-tree" style={show(p, 0)}>
        <div className="hw-gen">{node(["GJ", "Grandpa", "#8A7F6A"], 0.05)}<i className="hw-heart" style={pop(p, 0.1)}>♥</i>{node(["GL", "Grandma", "#8A7F6A"], 0.08)}</div>
        <svg viewBox="0 0 300 28" className="hw-branch" style={{ opacity: prog(p, 0.12, 0.2) }}><path d="M150 0 C150 14 80 14 80 28 M150 0 C150 14 220 14 220 28" fill="none" stroke="#C9B48A" strokeWidth="2" /></svg>
        <div className="hw-gen wide">{node(PEOPLE[0], 0.18)}<i className="hw-heart" style={pop(p, 0.22)}>♥</i>{node(PEOPLE[5], 0.2)}<span className="hw-gap" />{node(PEOPLE[4], 0.24)}</div>
      </div>
      <div className="hw-row" style={show(p, 0.42)}>
        <div className="hw-cal"><small>December</small><div><span className="hw-day hot">9</span>Priya</div><div><span className="hw-day">18</span>Tony</div></div>
        <div className="hw-cal"><small>Next year</small><div>🎁 No repeat pairs</div><div>👫 Couples kept apart</div></div>
      </div>
      <div className="hw-toast" style={show(p, 0.66)}>🎂 Priya’s birthday is in 8 days<b>See her wishlist</b></div>
    </div>
  );
}

function End({ p }) {
  return (
    <div className="hw-end">
      <div className="hw-gift" style={pop(p, 0.02, 0.2)}>🎁</div>
      <div className="hw-url" style={show(p, 0.2)}>santassecret.space</div>
      <div className="hw-btn gold big" style={show(p, 0.3)}>Start yours free</div>
    </div>
  );
}

const VIEWS = { start: Start, join: Join, wish: Wish, draw: Draw, elf: Elf, chat: Chat, family: Family, end: End };

// The stage at a moment in time. Designed on a 600×600 canvas and scaled to fit its box.
export function Stage({ t, size }) {
  const { i, p } = sceneAt(t);
  const s = SCENES[i];
  const View = VIEWS[s.k];
  const fade = Math.min(clamp(p * s.d / 350), clamp((1 - p) * s.d / 350));
  return (
    <div className="hw-stage" style={{ "--k": size / 600 }}>
      <div className="hw-canvas">
        <div className="hw-snow" aria-hidden="true">{Array.from({ length: 18 }, (_, n) =>
          <i key={n} style={{ left: `${(n * 53) % 100}%`, top: `${((n * 37 + t / (40 + (n % 5) * 12)) % 110) - 5}%`, opacity: 0.25 + (n % 3) * 0.15 }}>❄</i>)}</div>
        <div className="hw-head" style={{ opacity: fade }}>
          {s.k !== "end" && <span className="hw-step">{i + 1} of {SCENES.length - 1}</span>}
          <h3>{s.title}</h3>
          <p>{s.sub}</p>
        </div>
        <div className="hw-body" style={{ opacity: fade }}><View p={p} /></div>
      </div>
    </div>
  );
}

// The player on the landing page: plays while on screen, loops, can be paused or jumped by chapter.
export default function HowItWorks() {
  const box = useRef(null);
  const [size, setSize] = useState(600);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const last = useRef(0);
  const [sound, setSound] = useState(false);
  const [big, setBigState] = useState(false);
  const spot = useRef(null);
  // Before popping out, remember the player's height so the page underneath keeps its place.
  const setBig = v => setBigState(prev => {
    const next = typeof v === "function" ? v(prev) : v;
    if (next && !prev && spot.current) spot.current.style.setProperty("--hw-h", spot.current.offsetHeight + "px");
    return next;
  });
  const [jingling] = useJingle();

  useEffect(() => {
    const r = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(r);
    if (!r) setPlaying(true); else setT(startOf(0) + SCENES[0].d - 1);
  }, []);
  // Watch the box's size and whether it's on screen. The box moves when the big view opens or closes.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize(e.contentRect.width));
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, [big]);

  useEffect(() => {
    if (!playing || !visible) return;
    let raf;
    last.current = performance.now();
    const tick = now => {
      const dt = now - last.current; last.current = now;
      setT(x => (x + dt) % TOTAL);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, visible]);

  // The jingle is the soundtrack. Browsers only allow sound after a tap, so it starts muted.
  useEffect(() => {
    const live = sound && playing && visible;
    if (live && !jingling) playJingle(); // loops the jingle while it plays
    if (!live && jingling && sound) stopJingle();
  }, [sound, playing, visible, jingling]);
  useEffect(() => () => { if (sound) stopJingle(); }, [sound]);
  // "Watch how it works" elsewhere on the page starts it from the top, with sound.
  useEffect(() => {
    const go = () => { setT(0); setPlaying(true); setSound(true); setBig(true); playJingle(); }; // inside the tap, so phones allow sound
    window.addEventListener("hw-play", go);
    return () => window.removeEventListener("hw-play", go);
  }, []);
  // The big view: the same player, filling the screen. Esc or ✕ closes it; the page behind doesn't scroll.
  useEffect(() => {
    if (!big) return;
    const key = e => { if (e.key === "Escape") setBig(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", key); };
  }, [big]);
  const toggleSound = () => { if (sound) { setSound(false); stopJingle(); } else { setSound(true); setPlaying(true); playJingle(); } };

  const jump = useCallback(i => setT(startOf(i) + (reduced ? SCENES[i].d - 1 : 0)), [reduced]);
  const { i } = sceneAt(t);

  const player = (
    <div className={"hw-player" + (big ? " big" : "")} role={big ? "dialog" : undefined} aria-modal={big ? "true" : undefined} aria-label={big ? "How it works" : undefined}>
      {big && <button className="hw-close" onClick={() => setBig(false)} aria-label="Close the big view" autoFocus>✕</button>}
      <div className="hw-box" ref={box} role="img" aria-label="How Secret Santa works: start one, share a link, add wishlists, draw names in secret, get gift ideas from the elf, chat anonymously, and keep your family group year after year.">
        <Stage t={t} size={size} />
      </div>
      <div className="hw-controls">
        <button className="hw-play" onClick={() => setPlaying(x => !x)} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "▶"}</button>
        <div className="hw-chapters" role="group" aria-label="Chapters">
          {SCENES.map((s, n) => {
            const fill = n < i ? 1 : n > i ? 0 : clamp((t - startOf(n)) / s.d);
            return <button key={s.k} onClick={() => jump(n)} aria-label={s.title} aria-current={n === i ? "step" : undefined} title={s.title}>
              <i style={{ transform: `scaleX(${fill})` }} /></button>;
          })}
        </div>
        <button className="hw-expand" onClick={() => setBig(x => !x)} aria-label={big ? "Smaller view" : "Bigger view"} title={big ? "Smaller view" : "Bigger view"}>
          {big ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
            : <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>}
        </button>
        <button className={"hw-sound" + (sound ? " on" : "")} onClick={toggleSound} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"} title={sound ? "Sound off" : "Sound on"}>
          {sound ? <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a4.5 4.5 0 010 7M18.5 6a8 8 0 010 12" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round"/></svg>
            : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>}
        </button>
      </div>
      {!sound && <p className="hw-hint">Tap 🔊 for the jingle</p>}
    </div>
  );
  // The big view is placed at the end of the page, so it sits above the top bar and everything else.
  return (
    <div ref={spot} className={"hw-spot" + (big ? " open" : "")}>
      {big ? createPortal(<><div className="hw-scrim" onClick={() => setBig(false)} aria-hidden="true" />{player}</>, document.body) : player}
    </div>
  );
}
