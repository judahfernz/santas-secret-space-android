"use client";
// The home page's snow globe (13 Dec 2026). A visitor names their group, adds the people (each one lights a window
// in the village), shakes the globe and sees how the gift tags fall. "Make it real" turns the same names into a real
// Secret Santa: one email code if they're signed out, then a personal invite for each person (WhatsApp or a copied link).
// The practice shake is only for fun; the real draw happens later, once everyone has joined.
// What they type is kept in this browser (localStorage "ss-globe") so nothing is lost if they leave and come back.
import { useEffect, useRef, useState } from "react";
import { EmailVerify, api } from "../ui";
import { bell, burstFrom, calm, giftBurst } from "../delight";
import "./snowglobe.css";

const KEY = "ss-globe";
// Window centres in the picture (% of its width and height), in the order they light up.
const WIN = [[19, 47.1], [46, 46.6], [83.4, 47.4], [32, 44.2], [67.5, 48], [58.5, 48.2], [16.5, 52.5], [48.2, 51], [86, 53], [30, 48.2], [65.5, 52.4], [61.2, 52.3], [21.8, 52.5], [43.8, 51], [80.9, 53], [34.2, 48.2]];
const MAX = 16;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const clean = s => String(s || "").replace(/\s+/g, " ").trim().slice(0, 30);

function derange(names) {
  for (let k = 0; k < 300; k++) {
    const p = names.slice();
    for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    if (p.every((x, i) => x !== names[i])) return p;
  }
  return names.map((_, i) => names[(i + 1) % names.length]);
}

// Falling snow inside the glass, drawn on a canvas clipped to the sphere. A shake whips it into a blizzard.
function useSnow(canvasRef, boxRef, stormRef) {
  useEffect(() => {
    const c = canvasRef.current, box = boxRef.current;
    if (!c || !box) return;
    const ctx = c.getContext("2d");
    const still = calm();
    let w = 0, h = 0, dpr = 1, raf = 0, on = true, parts = [];
    const geo = () => ({ cx: w * 0.502, cy: h * 0.383, R: w * 0.455, ground: h * 0.6 });
    const spawn = (top) => {
      const { cx, cy, R } = geo();
      const x = cx + (Math.random() * 2 - 1) * R * 0.92;
      const span = Math.sqrt(Math.max(0, R * R - (x - cx) ** 2));
      return { x, y: top ? cy - span + 4 : cy - span + Math.random() * span * 1.6, vx: 0, vy: 0.2 + Math.random() * 0.4, r: 0.6 + Math.random() * 1.6, a: 0.55 + Math.random() * 0.45 };
    };
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = box.clientWidth; h = box.clientHeight;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = Array.from({ length: Math.round(Math.min(170, w / 3)) }, () => spawn(false));
    };
    const draw = () => {
      const { cx, cy, R } = geo();
      ctx.clearRect(0, 0, w, h);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
      for (const p of parts) { ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (w / 420), 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
    };
    const step = () => {
      const { cx, cy, R, ground } = geo();
      const s = stormRef.current;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (s > 0.02) { p.vx += (Math.random() - 0.5) * 1.4 * s; p.vy += (Math.random() - 0.5) * 1.4 * s - 0.12 * s; }
        p.vx *= 0.965; p.vy = p.vy * 0.965 + 0.02;
        if (s < 0.3 && p.vy > 0.75) p.vy = 0.75;
        p.x += p.vx + Math.sin((p.y + i) / 40) * 0.12; p.y += p.vy;
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d > R - 2) { p.x = cx + dx / d * (R - 2); p.y = cy + dy / d * (R - 2); p.vx *= -0.4; p.vy *= -0.4; }
        if (p.y > ground && s < 0.25) parts[i] = spawn(true);
      }
      stormRef.current = s * 0.982;
      draw();
      if (on) raf = requestAnimationFrame(step);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(box);
    if (still) { draw(); return () => ro.disconnect(); }
    const io = new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !on) { on = true; raf = requestAnimationFrame(step); } if (!v) { on = false; cancelAnimationFrame(raf); } });
    io.observe(box);
    raf = requestAnimationFrame(step);
    return () => { on = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [canvasRef, boxRef, stormRef]);
}

function Invites({ st, onReset }) {
  const [copied, setCopied] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "https://santassecret.space";
  const link = n => `${origin}/c/${st.created.slug}?for=${encodeURIComponent(n)}`;
  const text = n => `Hi ${n}! 🎄 You're in our Secret Santa, "${st.group}". Your window in the snow globe is already lit. Join here and you'll get your own gift tag when names are drawn: ${link(n)}`;
  const copy = async n => { try { await navigator.clipboard.writeText(text(n)); setCopied(n); setTimeout(() => setCopied(""), 1800); } catch {} };
  return (
    <div className="sg-done">
      <h2>{st.group} is live 🎄</h2>
      <p>Two things left. Join it yourself, then send each person their own invite. Names are drawn once everyone's in, and each person only ever sees their own tag.</p>
      <a className="btn gold wide" href={link(st.me)} data-track="globe-join-self">Join it myself as {st.me}</a>
      <ul className="sg-inv">
        {st.others.map(n => <li key={n}>
          <span className="sg-inv-n">{n}</span>
          <a className="btn sm sg-wa" href={`https://wa.me/?text=${encodeURIComponent(text(n))}`} target="_blank" rel="noopener" data-track="globe-invite-wa">WhatsApp</a>
          <button type="button" className="btn sm" onClick={() => copy(n)}>{copied === n ? "Copied" : "Copy invite"}</button>
        </li>)}
      </ul>
      <p className="sg-small"><a href={`/organizer/${st.created.id}?new=1`}>Open the organizer page</a> to set the budget, the exchange day and couples who shouldn't draw each other. <button type="button" className="linkbtn" onClick={onReset}>Start another one</button></p>
    </div>
  );
}

export default function SnowGlobe({ signedIn }) {
  const [st, setSt] = useState({ group: "", me: "", others: [], phase: "build", pairs: null, created: null });
  const [draft, setDraft] = useState("");
  const [peek, setPeek] = useState(null); // which tag is turned over
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [shaking, setShaking] = useState(false);
  const canvasRef = useRef(null), boxRef = useRef(null), stormRef = useRef(0.2), panelRef = useRef(null), motionOn = useRef(false);
  useSnow(canvasRef, boxRef, stormRef);

  useEffect(() => { const v = load(); if (v && typeof v === "object") setSt(s => ({ ...s, ...v, phase: v.created ? "done" : "build", pairs: null })); }, []);
  const put = patch => setSt(s => { const n = { ...s, ...patch }; save({ group: n.group, me: n.me, others: n.others, created: n.created }); return n; });

  const names = [st.me, ...st.others].map(clean).filter(Boolean);
  const total = names.length;
  const lit = Math.max(total, 0);

  const addName = e => {
    e && e.preventDefault();
    const n = clean(draft);
    if (!n) return;
    if (names.some(x => x.toLowerCase() === n.toLowerCase())) { setNote(`${n} is already in.`); return; }
    if (total >= MAX) { setNote(`The globe holds ${MAX} here. Add more people on the organizer page.`); return; }
    put({ others: st.others.concat(n), phase: st.phase === "tags" ? "build" : st.phase, pairs: null }); setDraft(""); setNote("");
    bell(0.9 + Math.random() * 0.4);
  };
  const remove = n => put({ others: st.others.filter(x => x !== n), phase: "build", pairs: null });

  const shake = () => {
    if (total < 3) { setNote("Add at least 3 people, you included."); return; }
    setNote(""); setPeek(null);
    stormRef.current = 1;
    setShaking(true); setTimeout(() => setShaking(false), 900);
    bell(1.2); setTimeout(() => bell(1.5), 140); setTimeout(() => bell(1.05), 300);
    put({ phase: "shaking", pairs: null });
    setTimeout(() => {
      setSt(s => ({ ...s, phase: "tags", pairs: derange([s.me, ...s.others].map(clean).filter(Boolean)) }));
      const box = boxRef.current; if (box) { const r = box.getBoundingClientRect(); giftBurst(r.left + r.width / 2, r.top + r.height * 0.35, 20); }
    }, calm() ? 50 : 1300);
    // Let the phone itself be shaken next time (iPhones ask once).
    if (!motionOn.current && typeof window !== "undefined" && "DeviceMotionEvent" in window) {
      const start = () => { motionOn.current = true; let last = 0; window.addEventListener("devicemotion", ev => { const a = ev.accelerationIncludingGravity || ev.acceleration; if (!a) return; const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); const t = Date.now(); if (m > 24 && t - last > 2500) { last = t; document.dispatchEvent(new Event("sg-shake")); } }); };
      try { if (typeof DeviceMotionEvent.requestPermission === "function") DeviceMotionEvent.requestPermission().then(r => { if (r === "granted") start(); }).catch(() => {}); else start(); } catch {}
    }
  };
  const shakeRef = useRef(shake); shakeRef.current = shake;
  useEffect(() => { const h = () => shakeRef.current(); document.addEventListener("sg-shake", h); return () => document.removeEventListener("sg-shake", h); }, []);

  const openTag = (i, el) => {
    if (i !== 0) { setNote(`Only ${names[i]} can open ${names[i]}'s tag. Not even the organizer can peek.`); setPeek(-1 - i); return; }
    setPeek(0); setNote(""); bell(1.33); burstFrom(el, 14);
  };

  const create = async () => {
    setBusy(true); setErr("");
    try {
      const group = clean(st.group) || `${clean(st.me)}'s Secret Santa`;
      const r = await api("/api/admin/contests", { body: { name: group, organizerName: clean(st.me) } });
      put({ group, created: { id: r.id, slug: r.slug }, phase: "done" });
      setSt(s => ({ ...s, phase: "done" }));
      const p = panelRef.current; if (p) { p.scrollIntoView({ behavior: "smooth", block: "start" }); burstFrom(p, 26); }
    } catch (e) { setErr(e.message || "That didn't work. Try again."); }
    setBusy(false);
  };
  const makeReal = () => { if (total < 3) { setNote("Add at least 3 people, you included."); return; } if (signedIn) create(); else put({ phase: "make" }); };
  const reset = () => { try { localStorage.removeItem(KEY); } catch {} setSt({ group: "", me: "", others: [], phase: "build", pairs: null, created: null }); setPeek(null); };

  const plaque = clean(st.group) || "Your family";
  return (
    <div className="sg">
      <div className={"sg-globe" + (shaking ? " shake" : "")} ref={boxRef} onClick={() => st.phase !== "done" && total >= 3 && shake()} role="img" aria-label={`A snow globe with ${total} lit windows: ${plaque}`}>
        <img className="sg-img" src="/art/globe.webp" alt="" width="1100" height="1375" fetchPriority="high" />
        {WIN.slice(0, total ? lit : 2).map(([x, y], i) => <span key={i} className={"sg-win" + (total ? "" : " dim")} style={{ left: x + "%", top: y + "%", animationDelay: `${(i % 5) * 0.37}s` }} title={names[i] || ""} />)}
        <canvas ref={canvasRef} className="sg-snow" aria-hidden="true" />
        <span className={"sg-plaque" + (st.group ? "" : " faint")}>{plaque}</span>
      </div>

      {(st.phase === "tags" && st.pairs) && <div className="sg-tags" aria-live="polite">
        {names.map((n, i) => <button type="button" key={n} className={"sg-tag" + (peek === 0 && i === 0 ? " open" : "") + (peek === -1 - i ? " locked" : "")} style={{ "--i": i }} onClick={e => openTag(i, e.currentTarget)} aria-label={i === 0 ? "Your tag: tap to turn it over" : `${n}'s tag, sealed`}>
          <span className="sg-tag-front"><small>{i === 0 ? "Your tag" : "Tag for"}</small><b>{n}</b>{i !== 0 && <i aria-hidden="true">🔒</i>}</span>
          {i === 0 && <span className="sg-tag-back"><small>You'd buy for</small><b>{st.pairs[0]}</b></span>}
        </button>)}
      </div>}

      <div className="sg-panel" id="globe" ref={panelRef}>
        {st.phase === "done" && st.created ? <Invites st={st} onReset={reset} /> : <>
          <label className="first" htmlFor="sg-g">Whose Christmas is this?</label>
          <input id="sg-g" maxLength={40} value={st.group} onChange={e => put({ group: e.target.value })} placeholder="The Rao family" autoComplete="off" />
          <label htmlFor="sg-me">Who's in? Start with you</label>
          <input id="sg-me" maxLength={30} value={st.me} onChange={e => put({ me: e.target.value })} placeholder="Your name" autoComplete="given-name" />
          {st.others.length > 0 && <ul className="sg-chips">{st.others.map(n => <li key={n}><span>{n}</span><button type="button" aria-label={`Remove ${n}`} onClick={() => remove(n)}>×</button></li>)}</ul>}
          <form className="sg-add" onSubmit={addName}>
            <input value={draft} onChange={e => setDraft(e.target.value)} maxLength={30} placeholder={st.others.length ? "Add another name" : "Add a name, then press Enter"} aria-label="Add a name" />
            <button type="submit" className="btn sm">Add</button>
          </form>
          {note && <p className="sg-note" role="status">{note}</p>}
          {st.phase === "make" && !signedIn ? <div className="sg-make">
            <EmailVerify title="Where should we send your organizer link?" intro="We'll email you a 6-digit code. No password, and you'll only hear from us about this Secret Santa." button="Email me a code" next="/#globe" onVerified={create} autoFocus footer={null} />
            {busy && <p className="sg-note">Creating {plaque}…</p>}
            {err && <p className="sg-note err">{err}</p>}
          </div> : <div className="sg-actions">
            {st.phase === "tags"
              ? <><button type="button" className="btn gold" onClick={makeReal} disabled={busy} data-track="globe-make-real">{busy ? "Creating…" : "Make it real: invite everyone"}</button>
                <button type="button" className="btn ghost-light" onClick={shake}>Shake again</button>
                <p className="sg-small">That was a practice shake, just for you. The real draw happens once everyone has joined, and each person sees only their own tag.</p>
                {err && <p className="sg-note err">{err}</p>}</>
              : <><button type="button" className="btn gold sg-shake" onClick={shake} disabled={st.phase === "shaking"} data-track="globe-shake">{st.phase === "shaking" ? "Shaking…" : "Shake the globe"}</button>
                <span className="sg-small">{total < 3 ? `${3 - total} more ${3 - total === 1 ? "name" : "names"} to go` : "Tap the globe or, on a phone, shake the phone"}</span></>}
          </div>}
        </>}
      </div>
    </div>
  );
}
