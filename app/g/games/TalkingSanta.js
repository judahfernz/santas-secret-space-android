"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../components/ui";
import { currentLang } from "@/lib/lang";
import Santa3D from "./Santa3D";
import SantaPhoto from "./SantaPhoto";
import { canUseSantaVoice, loadSantaVoice, onVoice, speakSanta, stopSanta, unlockAudio, voiceLevels, voiceReady } from "./santaVoice";
import "./santa.css";

// The talking Santa (Santa's Naughty List). His face is our Higgsfield mascot (SantaPhoto.js, lip-synced live, with
// library clips as reactions); the 3D Santa and then the drawn Santa are the fallbacks. The phone listens (the browser's speech recognition), Claude writes
// Santa's reply on the server, and the phone speaks it in Santa's deep voice (santaVoice.js; the phone's own voice
// for other languages or as a fallback) while the 3D Santa's lips follow (Santa3D.js; the drawn Santa if 3D can't run).
// The loop runs by itself: Santa speaks, then listens, then thinks, then speaks again, until a grown-up holds
// "Grown-ups: hold to finish" or the talk reaches its limit. Without speech recognition, a box to type in is shown.

// Our languages → speech tags the phone understands.
const TAGS = { en: "en-GB", es: "es-ES", fr: "fr-FR", de: "de-DE", pt: "pt-BR", nb: "nb-NO", ru: "ru-RU", ar: "ar-SA", hi: "hi-IN", id: "id-ID", zh: "zh-CN", ja: "ja-JP" };
function speechTag(lang) {
  const nav = (typeof navigator !== "undefined" && navigator.language) || "";
  if (lang === "en" && /^en-/i.test(nav)) return nav;   // the phone's own English (Indian, American, British…)
  return TAGS[lang] || "en-GB";
}

// A deep, friendly voice in the right language, if the phone has one.
function pickVoice(tag) {
  const vs = (typeof speechSynthesis !== "undefined" && speechSynthesis.getVoices()) || [];
  const base = tag.split("-")[0].toLowerCase();
  const same = vs.filter(v => v.lang && v.lang.toLowerCase().replace("_", "-").startsWith(base));
  const male = /male|man|daniel|david|george|arthur|james|thomas|rishi|aaron|fred|ralph|oliver|google uk english male|magnus|henrik/i;
  return same.find(v => male.test(v.name) && !/female/i.test(v.name)) || same.find(v => v.lang.replace("_", "-").toLowerCase() === tag.toLowerCase()) || same[0] || null;
}

export function SantaFace({ state, mouthRef }) {
  return (
    <svg className={"sn-face s-" + state} viewBox="0 0 300 330" aria-hidden="true">
      <defs>
        <radialGradient id="snSkin" cx="50%" cy="45%" r="60%"><stop offset="0" stopColor="#FFE0C8" /><stop offset="1" stopColor="#F4BE9C" /></radialGradient>
        <linearGradient id="snHat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E0343F" /><stop offset="1" stopColor="#9E1622" /></linearGradient>
        <radialGradient id="snFur" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#E6E9EE" /></radialGradient>
      </defs>
      {/* hat */}
      <g className="sn-hat">
        <path d="M70 118 C 80 40, 170 10, 236 52 C 262 70, 268 104, 258 128 L 232 120 C 228 96, 214 80, 196 76 C 210 104, 214 120, 214 128 Z" fill="url(#snHat)" />
        <circle className="sn-pom" cx="258" cy="134" r="20" fill="url(#snFur)" />
        <rect x="56" y="104" width="190" height="40" rx="20" fill="url(#snFur)" />
      </g>
      {/* face */}
      <ellipse cx="150" cy="176" rx="74" ry="66" fill="url(#snSkin)" />
      <ellipse cx="96" cy="186" rx="14" ry="10" fill="#F28B8B" opacity=".55" />
      <ellipse cx="204" cy="186" rx="14" ry="10" fill="#F28B8B" opacity=".55" />
      {/* brows */}
      <path className="sn-brow" d="M100 150 Q 118 136 136 148" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path className="sn-brow" d="M164 148 Q 182 136 200 150" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" />
      {/* eyes */}
      <g className="sn-eyes">
        <ellipse cx="120" cy="166" rx="8" ry="10" fill="#2A1A14" />
        <ellipse cx="180" cy="166" rx="8" ry="10" fill="#2A1A14" />
        <circle cx="123" cy="162" r="2.6" fill="#fff" /><circle cx="183" cy="162" r="2.6" fill="#fff" />
      </g>
      {/* beard */}
      <path d="M68 190 C 64 250, 100 312, 150 318 C 200 312, 236 250, 232 190 C 220 222, 196 236, 150 236 C 104 236, 80 222, 68 190 Z" fill="url(#snFur)" />
      {/* mouth (opens while Santa talks) */}
      <g transform="translate(150 232)">
        <ellipse ref={mouthRef} className="sn-mouth" cx="0" cy="0" rx="17" ry="11" fill="#6B1E1E" style={{ transform: "scaleY(.18)" }} />
      </g>
      {/* moustache and nose */}
      <path d="M150 210 C 134 196, 104 200, 92 216 C 112 216, 128 226, 150 220 C 172 226, 188 216, 208 216 C 196 200, 166 196, 150 210 Z" fill="#fff" />
      <ellipse cx="150" cy="196" rx="14" ry="12" fill="#F3A08A" />
    </svg>
  );
}

export default function TalkingSanta({ slug, kid, onClose }) {
  const lang = currentLang();
  const tag = speechTag(lang);
  const [phase, setPhase] = useState("ready");   // ready, talking, listening, thinking, paused, done
  const [santaSays, setSantaSays] = useState("");
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState("");
  const [stars, setStars] = useState([]);
  const session = useRef(null), rec = useRef(null), mouth = useRef(null), quiet = useRef(0), alive = useRef(true), anim = useRef(0);
  const fake = useRef(0), speakTok = useRef(0);
  const [three, setThree] = useState("loading");   // loading, on, off
  const [photo, setPhoto] = useState("loading");   // our Higgsfield mascot (SantaPhoto.js): loading, on, off
  const [act, setAct] = useState(null);            // a reaction clip to play: { name, key }
  const react = name => name && setAct({ name, key: Date.now() });
  const [voice, setVoice] = useState({ state: "off", pct: 0 });
  const santaVoice = canUseSantaVoice(lang);
  // What Santa's 3D mouth follows: the real sound of his voice, or (phone voice) a beat in time with the words.
  const driver = useRef(() => voiceLevels() || (fake.current > 0.02 ? { level: fake.current, low: 0.5, mid: 0.3, high: 0.2 } : null));
  useEffect(() => { if (!santaVoice) return; loadSantaVoice(); return onVoice(setVoice); }, [santaVoice]);
  const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  const setMouth = v => { if (mouth.current) mouth.current.style.transform = `scaleY(${v})`; };
  useEffect(() => () => { alive.current = false; speakTok.current++; try { rec.current && rec.current.abort(); } catch {} try { speechSynthesis.cancel(); } catch {} stopSanta(); cancelAnimationFrame(anim.current); }, []);

  // The phone's own voice, pitched low, with the mouth moving in time.
  const phoneSpeak = useCallback(text => new Promise(resolve => {
    const t0 = performance.now();
    let bump = 0;
    const wobble = () => { const t = (performance.now() - t0) / 1000; bump *= .86; const m = .25 + Math.abs(Math.sin(t * 11)) * .55 + Math.abs(Math.sin(t * 4.3)) * .2 + bump; setMouth(m); fake.current = Math.min(1, (m - .2) * .8); anim.current = requestAnimationFrame(wobble); };
    const finish = () => { cancelAnimationFrame(anim.current); setMouth(.18); fake.current = 0; resolve(); };
    if (!canSpeak) { wobble(); setTimeout(finish, Math.min(9000, 1200 + text.length * 55)); return; }
    try { speechSynthesis.cancel(); } catch {}
    const u = new SpeechSynthesisUtterance(text);
    u.lang = tag; const v = pickVoice(tag); if (v) u.voice = v;
    u.pitch = .9; u.rate = .92;   // only a little lower (8 Dec 2026): pitch .6 sounded robotic
    u.onboundary = () => { bump = .35; };
    u.onend = finish; u.onerror = finish;
    // Some phones never fire onend: give up waiting after a generous time.
    const guard = setTimeout(finish, 2500 + text.length * 110);
    u.onend = () => { clearTimeout(guard); finish(); };
    wobble();
    speechSynthesis.speak(u);
  }), [tag, canSpeak]);

  const speak = useCallback(async text => {
    setSantaSays(text); setPhase("talking");
    const tok = ++speakTok.current, cancelled = () => !alive.current || tok !== speakTok.current;
    if (santaVoice && voiceReady()) {
      const r = await speakSanta(text, cancelled);
      if (r === true) return;
      if (typeof r === "string") return cancelled() ? undefined : phoneSpeak(r.slice(8));
    }
    if (!cancelled()) return phoneSpeak(text);
  }, [santaVoice, phoneSpeak]);

  const listen = useCallback(() => {
    if (!alive.current) return;
    setHeard("");
    if (!SR) { setPhase("typing"); return; }
    const r = new SR();
    r.lang = tag; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let final = "";
    r.onresult = e => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) final += t; else interim += t; }
      setHeard((final + " " + interim).trim());
    };
    r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { setErr("Santa can’t hear: allow the microphone for this site, or type below."); setPhase("typing"); } };
    r.onend = () => {
      if (!alive.current) return;
      const said = final.trim();
      if (said) { quiet.current = 0; send(said); }
      else if (++quiet.current < 3) listen();
      else { quiet.current = 0; setPhase("paused"); }
    };
    rec.current = r;
    setPhase("listening");
    try { r.start(); } catch { setPhase("paused"); }
  }, [SR, tag]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(text) {
    setPhase("thinking"); setHeard(text);
    try {
      const r = await api(`/api/groups/${slug}/santa`, { body: { action: "say", kid: kid.id, session: session.current, text } });
      if (r.nice && r.nice.length) setStars(s => [...s, ...r.nice.map((t, i) => ({ id: Date.now() + i, t }))].slice(-4));
      await speak(r.say);
      if (r.done) { react("wink"); setPhase("done"); end(); return; }
      react(r.act || (r.nice && r.nice.length ? "thumbs" : null));
      listen();
    } catch (e) { setErr(e.message); setPhase("paused"); }
  }

  async function begin() {
    setErr("");
    // Unlock the phone's sound inside the tap (iPhones only play sound after a tap).
    unlockAudio();
    if (canSpeak) { try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch {} }
    setPhase("thinking");
    try {
      const r = await api(`/api/groups/${slug}/santa`, { body: { action: "start", kid: kid.id, lang } });
      session.current = r.session;
      await speak(r.say);
      react(r.act || "gift");
      listen();
    } catch (e) { setErr(e.message); setPhase("ready"); }
  }
  function end() {
    try { rec.current && rec.current.abort(); } catch {}
    try { speechSynthesis.cancel(); } catch {}
    speakTok.current++; stopSanta();
    if (session.current) api(`/api/groups/${slug}/santa`, { body: { action: "end", kid: kid.id, session: session.current } }).catch(() => {});
  }
  function tapSanta() {
    if (phase === "ready") return begin();
    if (phase === "paused") return listen();
    if (phase === "listening") { try { rec.current && rec.current.stop(); } catch {} }
  }

  // Grown-ups: press and hold to finish (so a tap from small hands doesn't end the talk).
  const hold = useRef(null);
  const [holding, setHolding] = useState(false);
  const down = () => { setHolding(true); hold.current = setTimeout(() => { setHolding(false); end(); onClose(); }, 1200); };
  const up = () => { setHolding(false); clearTimeout(hold.current); };

  const first = kid.name.split(" ")[0];
  const status = { ready: `Hi ${first}! Tap Santa to start`, talking: "Santa is talking…", listening: "Your turn! Tell Santa", thinking: "Santa is thinking…", paused: "Tap Santa when you want to talk", typing: "Type what you want to tell Santa", done: "Santa has to go. What a lovely talk!" }[phase];
  return (
    <div className="sn-stage" role="dialog" aria-modal="true" aria-label="Talking Santa">
      <div className="sn-snow" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * .7) % 8}s`, animationDuration: `${7 + (i % 5)}s` }} />)}</div>
      <button type="button" className={"sn-tap p-" + phase} onClick={tapSanta} aria-label={status}>
        <span className="sn-ring" aria-hidden="true" />
        <span className="sn-portrait">
          {photo !== "on" && three !== "on" && <SantaFace state={phase} mouthRef={mouth} />}
          {photo === "off" && three !== "off" && <Santa3D state={phase} driver={driver} onReady={() => setThree("on")} onFail={() => setThree("off")} />}
          {photo !== "off" && <SantaPhoto state={phase} driver={driver} act={act} onReady={() => setPhoto("on")} onFail={() => setPhoto("off")} />}
        </span>
      </button>
      <p className={"sn-status p-" + phase} aria-live="polite">{phase === "listening" && <span className="sn-mic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" strokeWidth="2" strokeLinecap="round" /></svg></span>}{phase === "thinking" && <span className="sn-dots" aria-hidden="true"><i /><i /><i /></span>}{status}</p>
      {phase === "ready" && voice.state === "loading" && <p className="sn-voice">Getting Santa’s voice ready… {voice.pct}%<span><i style={{ width: voice.pct + "%" }} /></span></p>}
      {santaSays && <p className="sn-says notranslate" lang={lang}>{santaSays}</p>}
      {heard && phase !== "talking" && <p className="sn-heard notranslate">“{heard}”</p>}
      {stars.length > 0 && <div className="sn-stars" aria-live="polite">{stars.map(s => <span key={s.id} className="notranslate">⭐ {s.t}</span>)}</div>}
      {(phase === "typing" || (!SR && phase !== "ready" && phase !== "done")) && <form className="sn-type" onSubmit={e => { e.preventDefault(); const t = typed.trim(); if (t && phase !== "thinking" && phase !== "talking") { setTyped(""); send(t); } }}>
        <input value={typed} maxLength={300} onChange={e => setTyped(e.target.value)} placeholder="Tell Santa…" aria-label="Tell Santa" />
        <button className="btn gold" disabled={!typed.trim() || phase === "thinking" || phase === "talking"}>Send</button>
      </form>}
      {err && <p className="sn-err" role="alert">{err}</p>}
      <button type="button" className={"sn-hold" + (holding ? " on" : "")} onPointerDown={down} onPointerUp={up} onPointerLeave={up} onContextMenu={e => e.preventDefault()}>
        <span className="sn-hold-fill" aria-hidden="true" />Grown-ups: hold to finish
      </button>
    </div>
  );
}
