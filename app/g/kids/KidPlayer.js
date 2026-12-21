"use client";
// The game player for Santa's Little Helpers (14 Dec 2026). Full screen, locked for small hands: the only way out
// is a grown-up pressing and holding the corner button. Three kinds of game:
//  drop  – carry things somewhere (tidy the sack, decorate the tree, feed the reindeer, sort shelves, recycling).
//          Drag OR tap: little ones tap a thing and it flies home by itself; big ones tap a thing, then its place.
//  rub   – scrub (sugar bugs on Rudolph's teeth, soot on the hearth). Any finger movement counts.
//  order – put picture cards on the routine train in the right order.
// Every game speaks its instructions (the phone's own voice), never says "wrong", and ends in a celebration.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gameById, FACES } from "@/lib/kidgames";
import { MORE_ENGINES } from "./MoreGames";
import "./toybox.css";
import { canUseSantaVoice, loadSantaVoice, voiceReady, unlockAudio, speakSanta, stopSanta, prepSanta } from "../games/santaVoice";
import { useBackClose } from "../../components/useBackClose";

/* ---------------- sound and voice ---------------- */
let actx;
const ac = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); return actx; } catch { return null; } };
function tone(f0, f1, dur, type = "sine", vol = 0.18, delay = 0) {
  const a = ac(); if (!a || muted()) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  pop: () => { tone(520, 900, 0.12, "sine", 0.2); tone(1200, 1500, 0.08, "triangle", 0.06, 0.04); },
  boing: () => tone(420, 160, 0.35, "triangle", 0.16),
  pick: () => tone(660, 760, 0.07, "sine", 0.1),
  scrub: () => tone(1800 + Math.random() * 600, 900, 0.05, "triangle", 0.035),
  chime: () => [880, 1108, 1318, 1760].forEach((f, i) => tone(f, f * 1.01, 0.5, "sine", 0.12, i * 0.09)),
  fanfare: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, f, 0.22, "triangle", 0.12, i * 0.13)),
  toot: () => { tone(330, 330, 0.25, "square", 0.06); tone(392, 392, 0.35, "square", 0.06, 0.28); },
  note: f => { tone(f, f, 0.45, "triangle", 0.16); tone(f * 2, f * 2, 0.3, "sine", 0.04); }
};
const MUTE = "ss-kids-mute";
export const muted = () => { try { return localStorage.getItem(MUTE) === "1"; } catch { return false; } };
// 16 Dec 2026 (Judah): the games used to speak in a high, bright phone voice that grated. They now speak as Santa:
// the same deep Santa voice as Talking Santa (made on the phone, nothing sent anywhere), loaded quietly when the kids'
// corner opens. Until it's ready, or on phones that can't run it, the phone's own voice is used, a man's voice where
// the phone has one, pitched low and a little slower.
let voice, turn = 0;
export function warmSanta() { try { if (canUseSantaVoice("en")) loadSantaVoice(); } catch {} }
function phoneSanta(text) {
  try {
    const s = window.speechSynthesis; if (!s) return; s.cancel();
    if (!voice) {
      const vs = s.getVoices().filter(v => /^en/i.test(v.lang));
      voice = vs.find(v => /\b(male|daniel|alex|fred|david|aaron|arthur|gordon|rishi|thomas|oliver|george|james|ralph|reed|guy)\b/i.test(v.name) && !/female/i.test(v.name))
        || vs.find(v => /en[-_](GB|IN|AU|US)/i.test(v.lang)) || vs[0];
    }
    const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.rate = 0.86; u.pitch = 0.7; s.speak(u);
  } catch {}
}
export function hush() { turn++; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch {} stopSanta(); }
export function say(text) {
  if (muted() || typeof window === "undefined" || !text) return;
  hush(); const my = turn;
  unlockAudio();
  if (!voiceReady()) { phoneSanta(text); return; }
  speakSanta(text, () => my !== turn).then(r => {
    if (my !== turn) return;
    if (r === false) phoneSanta(text);
    else if (typeof r === "string" && r.startsWith("partial:")) phoneSanta(r.slice(8));
  }).catch(() => { if (my === turn) phoneSanta(text); });
}
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/* ---------------- shared stage helpers ---------------- */
function useStageBox(ref) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const up = () => setBox(el.getBoundingClientRect());
    up(); const ro = new ResizeObserver(up); ro.observe(el); window.addEventListener("scroll", up, true);
    return () => { ro.disconnect(); window.removeEventListener("scroll", up, true); };
  }, [ref]);
  return box;
}
const toPct = (box, x, y) => [((x - box.left) / box.width) * 100, ((y - box.top) / box.height) * 100];
const inZone = (z, x, y, pad = 6) => x >= z.x - pad && x <= z.x + z.w + pad && y >= z.y - pad && y <= z.y + z.h + pad;

// Progress little ones can read: one slot per thing, filled with a star as each one is done.
function Slots({ n, of, label }) {
  return <div className="kp-progress" aria-live="polite"><span className="sr-only">{label || `${n} of ${of}`}</span>
    <span className="kp-slots" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? "on" : ""}>{i < n ? "⭐" : ""}</i>)}</span></div>;
}

function Sparkles({ at }) {
  // A little burst where something landed.
  return <span className="kp-burst" style={{ left: at[0] + "%", top: at[1] + "%" }} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ "--a": i * 45 + "deg" }} />)}</span>;
}

/* ---------------- drop: carry things home ---------------- */
function DropGame({ game, level, band, onDone, speak }) {
  const L = game.levels[Math.min(level, game.levels.length) - 1];
  const stage = useRef(null);
  const box = useStageBox(stage);
  const little = band === "little";
  // Build the things to carry: scattered in the picture, or waiting on the tray under it.
  const initial = useMemo(() => {
    if (L.items) return L.items.map(([e, x, y], i) => ({ id: i, e, x, y, home: [x, y], kind: "*", where: "stage" }));
    if (L.scatter) { const spots = shuffle(game.floor); return shuffle(L.scatter).map(([e, kind], i) => ({ id: i, e, kind, x: spots[i][0], y: spots[i][1], home: spots[i], where: "stage" })); }
    return shuffle(L.tray).map((t, i) => ({ id: i, e: t.e, bauble: t.bauble, star: t.star, kind: t.kind || (t.star ? "star" : "bauble"), where: "tray", slot: i }));
  }, [L, game.floor]);
  const [items, setItems] = useState(initial);
  const [sel, setSel] = useState(null);
  const [drag, setDrag] = useState(null);
  const [bursts, setBursts] = useState([]);
  const [shake, setShake] = useState(null);
  const filled = useRef({});
  const spots = game.spots ? (L.spots || []).map(i => ({ i, x: game.spots[i][0], y: game.spots[i][1] })) : null;
  const starSpot = L.star ? { x: 50, y: 6 } : null;
  const zones = game.zones || [];
  const goal = items.filter(it => it.kind !== "sweet").length;
  const placed = items.filter(it => it.done).length;

  useEffect(() => { if (goal && placed === goal) { const t = setTimeout(onDone, game.finale ? 1400 : 700); return () => clearTimeout(t); } }, [placed, goal, onDone, game.finale]);

  // Where a finished thing goes inside its zone or spot.
  const landingFor = (it, x, y) => {
    if (spots) {
      if (it.star) return starSpot && Math.hypot(x - starSpot.x, y - starSpot.y) < 14 ? { at: [starSpot.x, starSpot.y], key: "star" } : null;
      const free = spots.filter(s => !filled.current["s" + s.i]);
      let best = null, bd = 1e9;
      for (const s of free) { const d = Math.hypot(x - s.x, y - s.y); if (d < bd) { bd = d; best = s; } }
      return best && bd < (little ? 30 : 14) ? { at: [best.x, best.y], key: "s" + best.i } : null;
    }
    const z = zones.find(z => inZone(z, x, y, little ? 12 : 6));
    if (!z) return null;
    if (z.takes !== "*" && z.takes !== it.kind) return { wrong: z };
    const n = filled.current[z.id] = (filled.current[z.id] || 0) + 1;
    if (z.stack) return { at: z.stack, key: z.id, into: true };
    const per = 6, row = Math.floor((n - 1) / per), col = (n - 1) % per;
    return { at: [z.x + (col + 0.5) * (z.w / per), z.y + z.h * (0.55 - row * 0.3)], key: z.id };
  };
  const autoTarget = it => {
    if (spots) { if (it.star) return starSpot; const s = spots.find(s => !filled.current["s" + s.i]); return s; }
    const z = zones.find(z => z.takes === "*" || z.takes === it.kind);
    return z ? { x: z.x + z.w / 2, y: z.y + z.h / 2 } : null;
  };

  const land = (it, x, y) => {
    if (it.kind === "sweet") { sfx.boing(); speak(game.say.no); setShake("reindeer"); setTimeout(() => setShake(null), 600); return false; }
    const r = landingFor(it, x, y);
    if (!r) return false;
    if (r.wrong) { sfx.boing(); speak(game.say.no || "Hmm, try another place!"); setShake(r.wrong.id); setTimeout(() => setShake(null), 600); return false; }
    if (spots) filled.current[r.key] = true;
    sfx.pop(); if (Math.random() < 0.6) speak(pick(game.say.good));
    setBursts(b => b.concat({ id: Date.now() + Math.random(), at: r.at }));
    setItems(list => list.map(o => o.id === it.id ? { ...o, done: true, into: r.into, x: r.at[0], y: r.at[1], where: "stage" } : o));
    return true;
  };

  // Pointer handling: a short tap selects (or, for little ones, sends it home); a drag carries it.
  const down = (e, it) => {
    if (it.done) return;
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ id: it.id, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false });
    sfx.pick();
  };
  const move = e => { if (!drag) return; const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10; setDrag({ ...drag, x: e.clientX, y: e.clientY, moved }); };
  const up = e => {
    if (!drag) return;
    const it = items.find(o => o.id === drag.id);
    const d = drag; setDrag(null);
    if (!it || !box) return;
    if (!d.moved) {
      if (little || it.kind === "sweet") { const t = autoTarget(it); if (t && land(it, t.x, t.y)) return; if (it.kind === "sweet") return; }
      setSel(sel === it.id ? null : it.id); return;
    }
    const [x, y] = toPct(box, e.clientX, e.clientY);
    if (!land(it, x, y)) { sfx.boing(); setSel(null); }
  };
  const tapStage = e => {
    if (sel == null || !box || drag) return;
    const it = items.find(o => o.id === sel); if (!it || it.done) return;
    const [x, y] = toPct(box, e.clientX, e.clientY);
    if (y > 100) return;
    if (!land(it, x, y)) sfx.boing();
    setSel(null);
  };

  const dragPos = it => { if (!drag || drag.id !== it.id || !box) return null; return toPct(box, drag.x, drag.y); };
  const renderThing = it => it.bauble ? <span className="kp-bauble" style={{ "--c": it.bauble }} /> : <span className="kp-emoji">{it.e}</span>;
  const allLit = game.finale === "lights" && placed === goal;

  return (
    <div className={"kp-drop" + (allLit ? " lit" : "") + (shake === "reindeer" ? " no" : "") + (placed === goal && game.finale === "hop" ? " hop" : "")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="kp-stage" ref={stage} onPointerUp={tapStage} style={{ "--size": little ? "16.5cqw" : "13cqw" }}>
        <img className="kp-bg" src={game.bg} alt="" draggable="false" />
        {zones.map(z => <div key={z.id} className={"kp-zone" + (z.bin ? " bin" : "") + (shake === z.id ? " shake" : "") + (sel != null ? " ready" : "")}
          style={{ left: z.x + "%", top: z.y + "%", width: z.w + "%", height: z.h + "%", "--bin": z.bin }} aria-label={z.label}>
          {z.hint && <span className="kp-hint" aria-hidden="true">{z.hint}</span>}
        </div>)}
        {spots && spots.map(s => <span key={s.i} className={"kp-spot" + (filled.current["s" + s.i] ? " full" : "")} style={{ left: s.x + "%", top: s.y + "%" }} aria-hidden="true" />)}
        {starSpot && !filled.current.star && <span className="kp-spot star" style={{ left: starSpot.x + "%", top: starSpot.y + "%" }} aria-hidden="true" />}
        {allLit && <span className="kp-lights" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ "--i": i, left: 28 + ((i * 37) % 44) + "%", top: 14 + ((i * 53) % 66) + "%" }} />)}</span>}
        {items.filter(it => it.where === "stage" || it.done || dragPos(it)).map(it => {
          const floating = it.where === "tray" && !it.done;
          const p = dragPos(it) || [it.x, it.y];
          return <button type="button" key={it.id} className={"kp-thing" + (it.done ? " done" : "") + (it.into ? " into" : "") + (sel === it.id ? " sel" : "") + (dragPos(it) ? " drag" : "") + (floating ? " float" : "")}
            style={{ left: p[0] + "%", top: p[1] + "%" }} onPointerDown={e => down(e, it)} aria-label={it.e || "bauble"} aria-disabled={it.done || undefined} tabIndex={it.done ? -1 : undefined}>{renderThing(it)}</button>;
        })}
        {bursts.map(b => <Sparkles key={b.id} at={b.at} />)}
      </div>
      {items.some(it => it.where === "tray") && <div className="kp-tray">
        {items.filter(it => it.where === "tray" && !it.done).map(it =>
          <button type="button" key={it.id} className={"kp-thing tray" + (sel === it.id ? " sel" : "") + (dragPos(it) ? " ghost" : "")} onPointerDown={e => down(e, it)} aria-label={it.e || "bauble"}>{renderThing(it)}</button>)}
      </div>}
      <Slots n={placed} of={goal} />
    </div>
  );
}

/* ---------------- rub: scrub it clean ---------------- */
function RubGame({ game, level, band, onDone, speak }) {
  const L = game.levels[Math.min(level, game.levels.length) - 1];
  const stage = useRef(null), canvas = useRef(null);
  const box = useStageBox(stage);
  const little = band === "little";
  const [bugs, setBugs] = useState(() => (L.bugs || []).map(([x, y], i) => ({ i, x, y, hp: 100 })));
  const [tool, setTool] = useState(null);
  const [foam, setFoam] = useState([]);
  const [pct, setPct] = useState(0);
  const [done, setDone] = useState(false);
  const last = useRef(null), lastSound = useRef(0), lastCheck = useRef(0);
  const soot = L.soot;

  // Draw the soot once: a dark, lumpy layer that the brush wipes away.
  useEffect(() => {
    const c = canvas.current; if (!c || !soot) return;
    c.width = 320; c.height = Math.round(320 * (soot[3] / soot[2]) * 0.75);
    const g = c.getContext("2d");
    g.fillStyle = "rgba(40,30,26,.92)"; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${20 + Math.random() * 40},${15 + Math.random() * 25},${12 + Math.random() * 20},${0.3 + Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * c.width, Math.random() * c.height, 4 + Math.random() * 16, 0, 6.3); g.fill(); }
  }, [soot]);

  const finish = useCallback(() => { if (done) return; setDone(true); sfx.chime(); setTimeout(onDone, 1500); }, [done, onDone]);

  const rubAt = (cx, cy) => {
    if (!box || done) return;
    const [x, y] = toPct(box, cx, cy);
    setTool([x, y]);
    const prev = last.current; last.current = [x, y];
    if (!prev) return;
    const dist = Math.hypot(x - prev[0], y - prev[1]);
    if (dist < 0.2) return;
    const now = performance.now();
    if (now - lastSound.current > 90) { sfx.scrub(); lastSound.current = now; }
    if (Math.random() < 0.35) setFoam(f => f.slice(-24).concat({ id: now + Math.random(), x: x + (Math.random() - 0.5) * 4, y: y + (Math.random() - 0.5) * 4 }));
    if (L.bugs) {
      setBugs(list => {
        let popped = false;
        const next = list.map(b => {
          if (b.hp <= 0) return b;
          const d = Math.hypot(b.x - x, (b.y - y) * 0.75);
          if (d > (little ? 11 : 8)) return b;
          const hp = Math.max(0, b.hp - dist * (little ? 9 : 6));
          if (hp === 0) popped = true;
          return { ...b, hp };
        });
        if (popped) { sfx.pop(); speak(pick(game.say.good)); }
        if (next.every(b => b.hp <= 0)) finish();
        return next;
      });
    }
    if (soot && canvas.current) {
      const c = canvas.current, g = c.getContext("2d");
      const sx = (x - soot[0]) / soot[2] * c.width, sy = (y - soot[1]) / soot[3] * c.height;
      const psx = (prev[0] - soot[0]) / soot[2] * c.width, psy = (prev[1] - soot[1]) / soot[3] * c.height;
      g.globalCompositeOperation = "destination-out"; g.lineCap = "round"; g.lineWidth = c.width * (little ? 0.16 : 0.11);
      g.beginPath(); g.moveTo(psx, psy); g.lineTo(sx, sy); g.stroke();
      g.globalCompositeOperation = "source-over";
      if (now - lastCheck.current > 250) {
        lastCheck.current = now;
        const d = g.getImageData(0, 0, c.width, c.height).data; let left = 0, n = 0;
        for (let i = 3; i < d.length; i += 64) { n++; if (d[i] > 60) left++; }
        const cleaned = Math.round((1 - left / n) * 100);
        setPct(cleaned);
        if (cleaned >= (little ? 82 : 90)) { g.clearRect(0, 0, c.width, c.height); setPct(100); speak(pick(game.say.good)); finish(); }
      }
    }
  };
  const down = e => { e.preventDefault(); stage.current.setPointerCapture(e.pointerId); last.current = null; rubAt(e.clientX, e.clientY); };
  const move = e => { if (e.buttons || e.pointerType === "touch") rubAt(e.clientX, e.clientY); };
  const up = () => { last.current = null; };

  const left = L.bugs ? bugs.filter(b => b.hp > 0).length : null;
  return (
    <div className={"kp-rub" + (done ? " clean" : "")}>
      <div className="kp-stage rub" ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: "none" }}>
        <img className="kp-bg" src={game.bg} alt="" draggable="false" />
        {soot && <canvas ref={canvas} className="kp-soot" style={{ left: soot[0] + "%", top: soot[1] + "%", width: soot[2] + "%", height: soot[3] + "%" }} aria-hidden="true" />}
        {bugs.map(b => <span key={b.i} className={"kp-bug" + (b.hp <= 0 ? " gone" : "")} style={{ left: b.x + "%", top: b.y + "%", opacity: b.hp <= 0 ? 0 : 0.35 + (b.hp / 100) * 0.65, "--w": (1 - b.hp / 100) }} aria-hidden="true"><i /><i /></span>)}
        {foam.map(f => <span key={f.id} className="kp-foam" style={{ left: f.x + "%", top: f.y + "%" }} aria-hidden="true" />)}
        {tool && !done && <span className="kp-tool" style={{ left: tool[0] + "%", top: tool[1] + "%" }} aria-hidden="true">{game.tool}</span>}
        {done && game.finale === "stockings" && (game.gifts || []).map(([x, y], i) => <span key={i} className="kp-gift" style={{ left: x + "%", top: y + "%", "--i": i }} aria-hidden="true">🎁</span>)}
        {done && L.bugs && <span className="kp-shine" aria-hidden="true">✨</span>}
      </div>
      {L.bugs ? <Slots n={bugs.length - left} of={bugs.length} label={left ? `${left} sugar ${left === 1 ? "bug" : "bugs"} left` : "Sparkly clean!"} />
        : <div className="kp-progress" aria-live="polite"><span className="sr-only">{pct}% clean</span><span className="kp-bar" aria-hidden="true"><i style={{ width: pct + "%" }} /><b>{pct >= 100 ? "✨" : "🧹"}</b></span></div>}
    </div>
  );
}

/* ---------------- order: the routine train ---------------- */
function OrderGame({ game, level, onDone, speak }) {
  const L = game.levels[Math.min(level, game.levels.length) - 1];
  const [cards] = useState(() => { let s; do { s = shuffle(L.steps.map((x, i) => ({ i, e: x[0], t: x[1] }))); } while (s.every((c, k) => c.i === k)); return s; });
  const [n, setN] = useState(0);
  const [wrong, setWrong] = useState(null);
  const [go, setGo] = useState(false);
  const tap = c => {
    if (c.i < n || go) return;
    if (c.i === n) {
      sfx.pop(); speak(c.t);
      const next = n + 1; setN(next);
      if (next === L.steps.length) { setTimeout(() => { setGo(true); sfx.toot(); }, 500); setTimeout(onDone, 2600); }
    } else { sfx.boing(); setWrong(c.i); speak(game.say.no); setTimeout(() => setWrong(null), 600); }
  };
  return (
    <div className={"kp-order" + (game.night ? " night" : "")}>
      <div className="kp-scene">
        <div className={"kp-train" + (go ? " go" : "")}>
          <span className="kp-engine" aria-hidden="true">🚂</span>
          {L.steps.map((s, i) => <span key={i} className={"kp-car" + (i < n ? " full" : "") + (i === n ? " next" : "")}>
            {i < n ? <><b aria-hidden="true">{s[0]}</b><small>{s[1]}</small></> : <em>{i + 1}</em>}
          </span>)}
        </div>
        <span className="kp-track" aria-hidden="true" />
      </div>
      <div className="kp-cards">
        {cards.map(c => <button type="button" key={c.i} className={"kp-card" + (c.i < n ? " used" : "") + (wrong === c.i ? " shake" : "")} onClick={() => tap(c)} disabled={c.i < n}>
          <b aria-hidden="true">{c.e}</b><small>{c.t}</small>
        </button>)}
      </div>
      <Slots n={n} of={L.steps.length} label={`${n} of ${L.steps.length} on the train`} />
    </div>
  );
}

/* ---------------- the grown-up exit ---------------- */
function HoldToExit({ onExit }) {
  const [p, setP] = useState(0);
  const t = useRef(null);
  const start = e => { e.preventDefault(); const t0 = Date.now(); clearInterval(t.current); t.current = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / 1500); setP(k); if (k >= 1) { clearInterval(t.current); onExit(); } }, 40); };
  const stop = () => { clearInterval(t.current); setP(0); };
  useEffect(() => () => clearInterval(t.current), []);
  return <button type="button" className="kp-exit" onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={e => e.preventDefault()}
    aria-label="Grown-ups: press and hold to leave" style={{ "--p": p }}><span>✕</span><small>Hold</small></button>;
}

/* ---------------- the player ---------------- */
export default function KidPlayer({ kid, gameId, level, isToday, onClose, onPlayed }) {
  useBackClose(true, onClose);
  const game = gameById(gameId);
  const [phase, setPhase] = useState("intro");
  const [result, setResult] = useState(null);
  const [mute, setMute] = useState(false);
  const speak = useCallback(t => say(t), []);
  useEffect(() => {
    setMute(muted()); warmSanta();
    // The Toybox look's round font (Fredoka), loaded once (18 Dec 2026).
    if (!document.getElementById("ty-font")) { const l = document.createElement("link"); l.id = "ty-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap"; document.head.appendChild(l); }
    if (game && game.say) { const g = game.say; setTimeout(() => prepSanta([].concat(g.good || [], g.no || [], g.done || [])), 600); }
    document.documentElement.classList.add("kp-open");
    const el = document.documentElement;
    try { if (el.requestFullscreen && !document.fullscreenElement && window.matchMedia("(pointer: coarse)").matches) el.requestFullscreen().catch(() => {}); } catch {}
    const onPop = () => onClose();
    window.history.pushState({ kp: 1 }, "");
    window.addEventListener("popstate", onPop);
    return () => {
      document.documentElement.classList.remove("kp-open");
      window.removeEventListener("popstate", onPop);
      hush();
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch {}
    };
  }, [onClose]);

  const begin = () => { ac(); sfx.pick(); setPhase("play"); setTimeout(() => say(game.say.start), 250); };
  const done = useCallback(async () => {
    setPhase("party"); sfx.fanfare(); say(`${game.say.done} Well done, ${kid.name}!`);
    try { const r = await onPlayed(game.id); setResult(r); } catch { setResult({ stars: 0, offline: true }); }
  }, [game, kid.name, onPlayed]);
  const exit = () => { if (window.history.state && window.history.state.kp) window.history.back(); else onClose(); };
  const toggleMute = () => { const m = !mute; setMute(m); try { localStorage.setItem(MUTE, m ? "1" : "0"); } catch {} if (m) hush(); };

  if (!game) return null;
  const Engine = MORE_ENGINES[game.engine] || (game.engine === "drop" ? DropGame : game.engine === "rub" ? RubGame : OrderGame);
  const earned = result ? (result.stars || 0) + (result.bonus || 0) : 0;
  return (
    <div className={"kp ty" + (game.night ? " night" : "") + (MORE_ENGINES[game.engine] ? " ty-new" : "")} role="dialog" aria-label={game.name}>
      <header className="kp-top">
        <HoldToExit onExit={exit} />
        <b className="kp-title"><span aria-hidden="true">{game.icon}</span> {game.name}</b>
        <button type="button" className="kp-say" onClick={() => say(phase === "party" ? game.say.done : game.say.start)} aria-label="Say it again">🔊</button>
        <button type="button" className="kp-mute" onClick={toggleMute} aria-label={mute ? "Sound on" : "Sound off"}>{mute ? "🔇" : "🎵"}</button>
      </header>

      {phase === "intro" && <div className="kp-intro">
        <span className="kp-face" aria-hidden="true">{FACES[kid.face] || "🦌"}</span>
        <h2>{kid.name}, ready to help?</h2>
        <p>{game.say.start}</p>
        <button type="button" className="kp-go" onClick={begin}><span aria-hidden="true">▶</span> Let's go!</button>
      </div>}

      {phase === "play" && <button type="button" className="kp-bubble" onClick={() => say(game.say.start)} aria-label="Hear it again">
        <span className="kp-bubble-face" aria-hidden="true">{FACES[kid.face] || "🦌"}</span><span className="kp-bubble-text">{game.say.start}</span></button>}
      {phase === "play" && <Engine game={game} level={level || 1} band={kid.band} onDone={done} speak={speak} fx={sfx} />}

      {phase === "party" && <div className="kp-party">
        <div className="kp-confetti" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ "--i": i, "--x": (i * 29) % 100 + "%", "--c": ["#D62839", "#F2B53A", "#2E8A64", "#3A7BD5", "#fff"][i % 5] }} />)}</div>
        <span className="kp-face big" aria-hidden="true">{FACES[kid.face] || "🦌"}</span>
        <h2>Well done, {kid.name}!</h2>
        {!result && <p className="kp-wait">Counting your stars…</p>}
        {result && earned > 0 && <div className="kp-stars" aria-label={`${earned} stars`}>{Array.from({ length: earned }, (_, i) => <span key={i} style={{ "--i": i }}>⭐</span>)}<b>+{earned}</b></div>}
        {result && result.bonus > 0 && <p className="kp-bonus">Bonus for helping {result.bonus >= 3 ? "a whole week" : "3 days"} in a row!</p>}
        {result && !earned && <p className="kp-fun">{isToday && !result.isToday ? "" : "That was just for fun. Today's stars are already in your card!"}</p>}
        {result && (result.stickers || []).length > 0 && <p className="kp-sticker">New sticker for your book! <span aria-hidden="true">{result.stickers.map(s => (gameById(s) || { icon: "🏅" }).icon).join(" ")}</span></p>}
        {result && result.cardDone && <p className="kp-card-done">🎁 Your Nice List card is full! A present is waiting!</p>}
        <div className="kp-mission">
          <small>For the grown-up to read</small>
          <p>{game.mission}</p>
          <button type="button" className="kp-read" onClick={() => say(game.mission)}>🔊 Read it out</button>
          <span>Doing it for real earns 2 more stars. A grown-up can tick it on {kid.name}'s page.</span>
        </div>
        <p className="kp-bye">Time to go and play! 🎈</p>
        <button type="button" className="kp-go" onClick={exit}>Back to {kid.name}'s workshop</button>
      </div>}
    </div>
  );
}
