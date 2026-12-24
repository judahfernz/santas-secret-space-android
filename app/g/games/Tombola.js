"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, Confetti } from "../../components/ui";
import "./tombola.css";
import { LiveItem, LiveShare } from "./LiveShare";
import { useBackClose } from "../../components/useBackClose";

// Live Tombola, shared by its page and the strip at the top of a group's Home and Games tab.
// Everyone polls the same state every 1.5 s while a game is on. When the caller rolls, the server picks the ball and
// shows it after the cage has turned for a few seconds, so every phone sees the cage turn and the ball pop out together.

const CALLS = { 1: "Kelly’s eye", 2: "One little duck", 7: "Lucky seven", 8: "One fat lady", 9: "Doctor’s orders", 10: "A big fat hen", 11: "Legs eleven", 12: "One dozen", 13: "Unlucky for some", 16: "Sweet sixteen", 21: "Key of the door", 22: "Two little ducks", 25: "Christmas day", 33: "All the threes", 44: "All the fours", 45: "Halfway there", 50: "Half a century", 55: "All the fives", 66: "Clickety click", 77: "Two little crutches", 88: "Two fat ladies", 89: "Nearly there", 90: "Top of the shop" };
export const callOf = n => CALLS[n] || (n < 10 ? `Only number ${n}` : `${String(n).split("").join(" and ")}, ${n}`);

// Live state of one group's game, refreshed while it's on. "onBall" fires once for each new ball.
export function useTombola(slug, { live = true } = {}) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const timer = useRef(null), stop = useRef(false);
  const load = useCallback(async () => {
    try { const r = await api(`/api/groups/${slug}/tombola`); setS(r); setErr(null); return r; }
    catch (e) { setErr(e.message); return null; }
  }, [slug]);
  useEffect(() => {
    stop.current = false;
    const tick = async () => {
      const r = await load();
      if (stop.current) return;
      const g = r && r.game, on = g && (g.status === "open" || g.status === "live");
      // Straight after the ball is due when the cage is turning; every 1.5 s during a game; rarely otherwise.
      const recent = g && g.status === "over" && g.endedAt && Date.now() - Date.parse(g.endedAt) < 2 * 3600e3;
      const wait = g && g.draw && g.draw.spinning ? g.draw.inMs + 80 : g && g.turning ? g.turning.inMs + 60 : on && live ? 1500 : recent && live ? 2500 : 20000;
      timer.current = setTimeout(tick, wait);
    };
    tick();
    const vis = () => { if (document.visibilityState === "visible") { clearTimeout(timer.current); tick(); } };
    document.addEventListener("visibilitychange", vis);
    return () => { stop.current = true; clearTimeout(timer.current); document.removeEventListener("visibilitychange", vis); };
  }, [load, live]);
  return [s, setS, err, load];
}

// The cage: a wire drum with no backdrop, its balls tumbling with a little physics while it turns. Every roll starts
// from a fresh random shake (kick strength, direction, spin speed and which way the drum turns), so the balls never
// move the same way twice. Resting, they settle at the bottom. With reduce motion on, they stay still.
const BALL_COLS = ["#C0283C", "#D9A33A", "#2E8A64", "#2F6FB5", "#7D4CB0"];
export function Balls({ turning }) {
  const cv = useRef(null), st = useRef(null), on = useRef(turning);
  on.current = turning;
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const ctx = c.getContext("2d");
    const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, R = 0, br = 0, raf = 0, last = 0;
    const size = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2), w = c.clientWidth || 120;
      c.width = w * d; c.height = w * d; ctx.setTransform(d, 0, 0, d, 0, 0); W = w; R = w / 2 - w * .07; br = w * .075;
    };
    size();
    // 14 balls, scattered at random near the bottom.
    if (!st.current) st.current = { spin: 0, dir: 1, speed: 0, kickAt: 0, balls: Array.from({ length: 14 }, (_, i) => {
      const a = Math.PI / 2 + (Math.random() - .5) * 2.2, r = Math.random() * .7;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, col: BALL_COLS[i % 5] };
    }) };
    const S = st.current;
    const step = (dt, t) => {
      const turn = on.current;
      // A new roll: a fresh random shake, so every roll looks different.
      if (turn && !S.was) { S.dir = Math.random() < .5 ? -1 : 1; S.target = 5 + Math.random() * 5; S.kickAt = 0; S.gust = Math.random() * Math.PI * 2;
        for (const b of S.balls) { const k = 1.5 + Math.random() * 3.5, a = Math.random() * Math.PI * 2; b.vx += Math.cos(a) * k; b.vy += Math.sin(a) * k; } }
      S.was = turn;
      S.speed += ((turn ? S.target : 0) - S.speed) * Math.min(1, dt * (turn ? 3 : 1.6));
      const w = S.speed * S.dir;   // drum spin, radians a second
      S.spin += w * dt;
      // Now and then while turning, a random jolt from a random side (the paddles inside catching the balls).
      if (turn && t > S.kickAt) { S.kickAt = t + .25 + Math.random() * .6; S.gust += (Math.random() - .5) * 2.5;
        const n = 2 + Math.floor(Math.random() * 6);
        for (let i = 0; i < n; i++) { const b = S.balls[Math.floor(Math.random() * S.balls.length)]; const k = 2 + Math.random() * 4; b.vx += Math.cos(S.gust) * k; b.vy += Math.sin(S.gust) * k - 2; } }
      const rr = 1 - br / R, g = 7.5;
      for (const b of S.balls) {
        b.vy += g * dt;
        b.vx *= 1 - dt * .35; b.vy *= 1 - dt * .35;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const d = Math.hypot(b.x, b.y);
        if (d > rr) {
          const nx = b.x / d, ny = b.y / d; b.x = nx * rr; b.y = ny * rr;
          const vn = b.vx * nx + b.vy * ny;
          if (vn > 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; }
          // The turning wall drags the ball along with it (that's what carries them up the side and lets them tumble).
          const tx = -ny, ty = nx, wall = w * rr, vt = b.vx * tx + b.vy * ty;
          const f = Math.min(1, dt * 9) * (wall - vt);
          b.vx += f * tx; b.vy += f * ty;
        }
      }
      // Balls knock into each other.
      const m = 2 * br / R;
      for (let i = 0; i < S.balls.length; i++) for (let j = i + 1; j < S.balls.length; j++) {
        const a = S.balls[i], b = S.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < m) {
          const nx = dx / d, ny = dy / d, o = (m - d) / 2;
          a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) { const k = -rv * .9; a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; }
        }
      }
    };
    const draw = () => {
      ctx.clearRect(0, 0, W, W);
      const cx = W / 2, cy = W / 2;
      for (const b of S.balls) {
        const x = cx + b.x * R, y = cy + b.y * R;
        const gr = ctx.createRadialGradient(x - br * .35, y - br * .4, br * .1, x, y, br);
        gr.addColorStop(0, "#fff"); gr.addColorStop(.25, b.col); gr.addColorStop(1, b.col);
        ctx.beginPath(); ctx.arc(x, y, br, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, br * .45, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fill();
      }
      // The wires turn with the drum.
      c.parentNode && c.parentNode.style.setProperty("--spin", S.spin + "rad");
    };
    const loop = ts => {
      const t = ts / 1000, dt = Math.min(.033, last ? t - last : .016); last = t;
      if (!still) { for (let k = 0; k < 3; k++) step(dt / 3, t); }
      draw();
      raf = requestAnimationFrame(loop);
    };
    if (still) { for (let k = 0; k < 400; k++) step(.01, k / 100); draw(); }
    else raf = requestAnimationFrame(loop);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { size(); draw(); }) : null;
    ro && ro.observe(c);
    return () => { cancelAnimationFrame(raf); ro && ro.disconnect(); };
  }, []);
  return <canvas ref={cv} className="tb-balls" />;
}

// The glass globe (19 Dec 2026, Judah's pick): a Higgsfield render of a lottery globe. While the cage turns, a loop of
// the balls blowing about plays over the still; when a ball comes out, a cream ball climbs the glass tube to the cup.
// The number itself is drawn here, so one clip serves all 90. With reduce motion on, the still stays and nothing climbs.
export function Globe({ turning, last, className = "" }) {
  const v = useRef(null), prev = useRef(last);
  const [climb, setClimb] = useState(null);
  const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const el = v.current; if (!el || still) return;
    if (turning) { try { el.currentTime = 0; } catch {} const p = el.play(); p && p.catch(() => {}); } else el.pause();
  }, [turning, still]);
  useEffect(() => {
    if (last && last !== prev.current && !still) { setClimb(last); const t = setTimeout(() => setClimb(null), 1600); prev.current = last; return () => clearTimeout(t); }
    prev.current = last;
  }, [last, still]);
  return (
    <div className={"tb-globe" + (turning ? " turning" : "") + (className ? " " + className : "")} aria-hidden="true">
      <img src="/art/tb-globe.webp" alt="" draggable="false" />
      {!still && <video ref={v} src="/art/tb-globe.mp4" muted loop playsInline preload="auto" />}
      {climb && <span className="tb-climb" key={climb} />}
    </div>
  );
}

// The number shows beside the globe once the ball has climbed the tube (1.5 s), not while it's still on its way.
function useAfterClimb(last) {
  const [shown, setShown] = useState(last);
  const first = useRef(true);
  useEffect(() => {
    const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (first.current || still || !last) { first.current = false; setShown(last); return; }
    const t = setTimeout(() => setShown(last), 1500);
    return () => clearTimeout(t);
  }, [last]);
  return shown;
}

// 19 Dec 2026 (Judah): the globe on the left; on the right the call number, the ball and (for the caller) the roll
// button, so the whole stage stays about half the screen and two or three tickets still show underneath.
export function Cage({ g, compact = false, side = null }) {
  const turning = !!g.turning, rawLast = g.last, last = useAfterClimb(rawLast), climbing = rawLast !== last;
  const [pop, setPop] = useState(false);
  const prev = useRef(last);
  useEffect(() => {
    if (last && last !== prev.current) { setPop(true); const t = setTimeout(() => setPop(false), 1600); prev.current = last; return () => clearTimeout(t); }
    prev.current = last;
  }, [last]);
  // Which call we're on: the ball in the cage while it turns, otherwise the last one out.
  const callNo = turning ? g.turning.seq : (g.rolled ?? g.calls.length);
  return (
    <div className={"tb-stage" + (compact ? " compact" : "")}>
      <Globe turning={turning} last={rawLast} />
      <div className="tb-side">
        {callNo > 0 && g.status !== "over" && <div className={"tb-callno" + (turning ? " rolling" : "")} aria-live="polite">
          {turning ? <><span className="tb-spinner" aria-hidden="true"><i /><i /><i /></span>Rolling call {callNo}</> : <>Call {callNo}<small> of 90</small></>}
        </div>}
        <div className="tb-ballbox" aria-live="polite">
          {turning || climbing ? <><span className="tb-ball ghost">?</span><small>{turning ? "Rolling…" : "Here it comes…"}</small></>
            : g.readingOut ? <><span className="tb-ball ghost">🔊</span><small>Listen to {g.caller}: call {callNo}</small></>
            : last ? <><span className={"tb-ball b" + (last % 5) + (pop ? " pop" : "")}>{last}</span><small>{callOf(last)}</small></>
            : <><span className="tb-ball ghost">?</span><small>{g.status === "over" ? "Game over" : "Waiting for the first ball"}</small></>}
        </div>
        {side}
      </div>
    </div>
  );
}

// Marks are each player's own taps, kept on this phone; "auto" marks every called number for them.
export function useMarks(gameId) {
  const key = "tb-marks-" + gameId;
  const [marks, setMarks] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch { return new Set(); } });
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem("tb-auto") === "1"; } catch { return false; } });
  const toggle = n => setMarks(m => { const x = new Set(m); x.has(n) ? x.delete(n) : x.add(n); try { localStorage.setItem(key, JSON.stringify([...x])); } catch {} return x; });
  const setAutoP = v => { setAuto(v); try { localStorage.setItem("tb-auto", v ? "1" : "0"); } catch {} };
  return { marks, toggle, auto, setAuto: setAutoP };
}

// room: played in one room, so called numbers don't glow (players listen to the caller) and marking a number before it
// shows on the phone isn't flagged.
export function Ticket({ t, called, marks, toggle, auto, wins = [], room = false }) {
  const off = !!t.cancelled;
  return (
    <div className={"tb-ticket" + (wins.length ? " won" : "") + (off ? " cancelled" : "")}>
      <div className="tb-thead"><span>Ticket {t.n}</span>{off ? <b className="tb-void">Cancelled</b> : wins.length > 0 && <b>🏆 {wins.join(", ")}</b>}</div>
      {off && <p className="tb-void-note">The caller cancelled this ticket after a false call. It can’t win now.</p>}
      <div className="tb-grid" role="grid" aria-label={`Ticket ${t.n}`}>
        {t.cells.map((row, r) => row.map((n, c) => {
          if (!n) return <span key={`${r}-${c}`} className="tb-cell empty" />;
          const isCalled = called.has(n), marked = auto ? isCalled : marks.has(n);
          return <button key={`${r}-${c}`} type="button" className={"tb-cell" + (marked ? " marked" : "") + (isCalled && !marked && !room ? " hint" : "") + (marked && !isCalled && !room ? " wrong" : "")}
            aria-pressed={marked} disabled={off} onClick={() => !auto && !off && toggle(n)}>{n}</button>;
        }))}
      </div>
    </div>
  );
}

// The claim on the big screen (19 Dec 2026): the ticket being checked, then its prize line lit (or a false call).
export function ClaimSpot({ s, called, big = false }) {
  if (!s) return null;
  const line = new Set(s.line || []);
  return (
    <div className={"tb-spot " + s.state + (big ? " big" : "")} role="status">
      <p className="tb-spot-h">{s.state === "checking" ? <>🔎 Checking <b>{s.name}</b>’s ticket for <b>{s.prize}</b>…</>
        : s.state === "given" ? <>🏆 <b>{s.name}</b> wins <b>{s.prize}</b>!</>
        : s.state === "cancelled" ? <>✗ False call: <b>{s.name}</b>’s ticket is cancelled</>
        : <>✗ Not this time: <b>{s.name}</b> doesn’t have <b>{s.prize}</b></>}</p>
      <div className="tb-ticket tb-spot-t">
        <div className="tb-thead"><span>{s.name} · ticket {s.ticket.n}</span>{s.state === "cancelled" && <b className="tb-void">Cancelled</b>}</div>
        <div className="tb-grid">{s.ticket.cells.map((row, r) => row.map((n, c) => !n ? <span key={`${r}-${c}`} className="tb-cell empty" />
          : <span key={`${r}-${c}`} className={"tb-cell" + (called.has(n) ? " marked" : "") + (line.has(n) ? " line" : "")}>{n}</span>))}</div>
      </div>
    </div>
  );
}

// View chart: all 90 numbers in order, with the ones called so far lit (the latest one marked).
export function Chart({ g, onClose }) {
  useBackClose(true, onClose);
  const called = new Set(g.calls.map(c => c.num));
  const box = useRef(null);
  useEffect(() => { box.current && box.current.focus(); const k = e => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tb-chart-wrap" role="dialog" aria-modal="true" aria-label="Chart of all 90 numbers" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tb-chart" tabIndex={-1} ref={box}>
        <div className="tb-chart-head"><h2>All 90 numbers</h2><button type="button" className="gm-x" onClick={onClose} aria-label="Close">×</button></div>
        <p className="hint" style={{ margin: "0 0 .6rem" }}>{called.size} of 90 called{g.held ? " (the one you’re reading out is included; players don’t see it yet)" : ""}.</p>
        <div className="tb-board">{Array.from({ length: 90 }, (_, i) => i + 1).map(n => <span key={n} className={called.has(n) ? (n === g.last ? "last" : "on") : ""} aria-label={`${n}${called.has(n) ? ", called" : ""}`}>{n}</span>)}</div>
      </div>
    </div>
  );
}

// A tiny drawing of which numbers a prize needs (3 rows of 5 dots, or columns for Breakfast, Lunch and Dinner).
export function Pattern({ p }) {
  if (p.count) return <span className="tb-pat count" aria-hidden="true">{p.count}</span>;
  if (p.cols) return <span className="tb-pat cols" aria-hidden="true">{[0, 1, 2].map(r => <span key={r}>{Array.from({ length: 9 }, (_, c) => <i key={c} className={p.cols.includes(c) ? "on" : ""} />)}</span>)}</span>;
  return <span className="tb-pat" aria-hidden="true">{(p.rows || []).map((pos, r) => <span key={r}>{[0, 1, 2, 3, 4].map(i => <i key={i} className={pos.includes(i) ? "on" : ""} />)}</span>)}</span>;
}

// Confetti and a line when a prize is won (by anyone); bigger when it's you.
export function useWinFlash(g) {
  const seen = useRef(null);
  const [flash, setFlash] = useState(null);
  useEffect(() => {
    if (!g) return;
    const all = g.prizes.flatMap(p => p.winners.map(w => ({ ...w, prize: p.name, k: `${p.key}${p.place}${w.ticket}` })));
    if (seen.current === null) { seen.current = new Set(all.map(a => a.k)); return; }
    const fresh = all.filter(a => !seen.current.has(a.k));
    fresh.forEach(a => seen.current.add(a.k));
    if (fresh.length) {
      const mine = fresh.filter(a => a.isMe);
      setFlash({ id: Date.now(), me: mine.length > 0, text: mine.length ? `You won ${[...new Set(mine.map(m => m.prize))].join(" and ")}!` : fresh.map(a => `${a.name} won ${a.prize}`).join(" · ") });
      const t = setTimeout(() => setFlash(null), 15000);
      return () => clearTimeout(t);
    }
  }, [g]);
  return flash;
}
// The win announcement (18 Dec 2026): a card in the middle of the screen. After 3 seconds a ✕ appears so anyone
// can close it and get back to their ticket; otherwise it goes by itself after 15 seconds.
export function WinFlash({ flash }) {
  const [closed, setClosed] = useState(null);
  const [canClose, setCanClose] = useState(false);
  useEffect(() => { setCanClose(false); if (!flash) return; const t = setTimeout(() => setCanClose(true), 3000); return () => clearTimeout(t); }, [flash && flash.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!flash || closed === flash.id) return null;
  return <><Confetti show={flash.me} /><div className={"tb-flash" + (flash.me ? " me" : "")} role="status">
    <span className="tb-flash-ic" aria-hidden="true">{flash.me ? "🏆" : "🎉"}</span><span className="tb-flash-t">{flash.text}</span>
    {canClose && <button type="button" className="tb-flash-x" aria-label="Close" onClick={() => setClosed(flash.id)}>✕</button>}
  </div></>;
}

// The strip at the very top of a group's Home and Games tab: live, the cage itself (everyone sees each ball);
// open, an invitation to take tickets; finished in the last 12 hours, the winners. "offer" (Games tab) also invites
// anyone to call a new game when none is on.
export function TombolaBanner({ slug, offer = false, top = false, share = false }) {
  const [s] = useTombola(slug);
  const g = s && s.game, href = `/g/${slug}/tombola`;
  const flash = useWinFlash(g);
  if (!s) return null;
  const recent = g && g.status === "over" && g.endedAt && Date.now() - Date.parse(g.endedAt) < 12 * 3600e3;
  if (!g || (g.status === "over" && !recent)) {
    if (!offer) return null;
    return (
      <a className={"sp-banner start tb-strip" + (top ? " sp-top" : "")} href={href}>
        <span className="tb-mini" aria-hidden="true">🎟️</span>
        <span className="sp-text"><small>New</small><b>Call a Live Tombola</b><span>Housie for the whole group: you roll, everyone sees the balls pop out live.</span></span>
        <span className="btn gold sm">Set up</span>
      </a>
    );
  }
  if (g.status === "over") {
    const fh = g.prizes.filter(p => p.key === "fullhouse" && p.winners.length).flatMap(p => p.winners.map(w => (w.isMe ? "You" : w.name)));
    return (
      <a className={"sp-banner tb-strip" + (top ? " sp-top" : "")} href={href}>
        <span className="tb-mini" aria-hidden="true">🏆</span>
        <span className="sp-text"><small>{g.name}</small><b>{fh.length ? `${[...new Set(fh)].join(", ")} got the full house` : "Game over"}</b><span>See every winner.</span></span>
        <span className="btn gold sm">Results</span>
      </a>
    );
  }
  if (g.status === "open" && !g.calls.length && !g.turning) return (
    <LiveItem share={share} slug={slug} path="tombola" game="Live Tombola">
    <a className={"sp-banner ready tb-strip" + (top ? " sp-top" : "")} href={href}>
      <span className="tb-mini live" aria-hidden="true">🎟️</span>
      <span className="sp-text"><small>{g.name} · {g.caller} is calling</small><b>{g.tickets.length ? `You have ${g.tickets.length} ${g.tickets.length === 1 ? "ticket" : "tickets"}` : "Take your tickets now"}</b><span>{g.players.length} {g.players.length === 1 ? "player" : "players"} so far. It starts when the first ball is rolled.</span></span>
      <span className="btn gold sm">{g.tickets.length ? "Open" : "Join"}</span>
    </a>
    </LiveItem>
  );
  return (
    <section className={"card tb-home" + (top ? " sp-top" : "")} aria-label={g.name}>
      <p className="tb-home-head"><span className="tb-livedot" /> <b>{g.name}</b> · live</p>
      <Cage g={g} compact />
      <div className="sp-home-foot"><span>{g.tickets.length ? `${g.tickets.length} ${g.tickets.length === 1 ? "ticket" : "tickets"}` : "Watching"} · {g.prizes.filter(p => p.winners.length).length} of {g.prizes.length} prizes won</span>
        <span className="row" style={{ gap: ".4rem" }}>{share && <LiveShare slug={slug} path="tombola" game="Live Tombola" />}<a className="btn red sm" href={href}>{g.isCaller ? "Roll" : g.tickets.length ? "My tickets" : "Watch"}</a></span></div>
      <WinFlash flash={flash} />
    </section>
  );
}

// The lucky draw (24 Dec 2026): every ticket goes into the bucket and one is drawn. While it spins, the names in the
// bucket flash past (for show only: the winner is already picked on the server and no phone knows it yet).
export function LuckyDraw({ d, big = false }) {
  const [name, setName] = useState("");
  useEffect(() => {
    if (!d || !d.spinning || !d.pool || !d.pool.length) return;
    const due = Date.now() + (d.inMs || 0); let t = 0;
    const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => { setName(d.pool[Math.floor(Math.random() * d.pool.length)]); const left = due - Date.now(); if (!reduce) t = setTimeout(tick, left > 2500 ? 70 : left > 1000 ? 150 : 280); };
    tick(); return () => clearTimeout(t);
  }, [d && d.spinning, d && d.round]);
  if (!d) return null;
  return <div className={"tb-draw" + (big ? " big" : "") + (d.spinning ? " spin" : " won")} aria-live="polite">
    <div className="tb-bucket" aria-hidden="true">🪣</div>
    {d.spinning ? <>
      <p className="tb-draw-k">Lucky draw · {d.entries} {d.entries === 1 ? "ticket" : "tickets"} in the bucket</p>
      <p className="tb-draw-name">{name || "…"}</p>
      <p className="tb-draw-sub">Shaking the bucket…</p>
    </> : <>
      <p className="tb-draw-k">🎉 Lucky draw winner{d.round > 1 ? ` (draw ${d.round})` : ""}</p>
      <p className="tb-draw-name">{d.winner.isMe ? "You!" : d.winner.name}</p>
      <p className="tb-draw-sub">Ticket {d.winner.ticket} came out of the bucket, from {d.entries} {d.entries === 1 ? "ticket" : "tickets"}</p>
      <span className="tb-draw-sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--a": i * 25.7 + "deg", "--h": ["#FFD86B", "#fff", "#FF6B6B", "#7CE3B0"][i % 4] }} />)}</span>
    </>}
  </div>;
}
