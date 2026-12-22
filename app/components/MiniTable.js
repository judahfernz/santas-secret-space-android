"use client";
// Mini table (22 Dec 2026, Judah). While you're sitting at a card table (Hold'em, Blackjack, Roulette) and go anywhere
// else in the app, the table shrinks into a small window in the corner: your cards, the board, the pot and whose turn
// it is. It pulses (and buzzes on Android) when it's your turn. Tap it to go back; drag it anywhere; ✕ hides it until
// you next open the table. The table page itself writes "ss-mini" in this browser (app/g/games/cards/CardTable.js).
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import "./mini-table.css";

const KEY = "ss-mini", POS = "ss-mini-pos";
const TITLE = { holdem: "Hold’em", blackjack: "Blackjack", roulette: "Roulette" };
const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" }, RANK = { T: "10" };
const read = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };

function Card({ c }) {
  if (!c) return <span className="mt-c slot" />;
  const r = RANK[c[0]] || c[0], s = c[1];
  return <span className={"mt-c" + (s === "h" || s === "d" ? " red" : "")}>{r}<i>{SUIT[s]}</i></span>;
}

export function status(t, game) {
  const h = t.hand, me = t.players.find(p => p.me);
  if (t.myOut) return { line: "You’re sitting out", turn: false };
  if (!h || h.done) return { line: t.isDealer ? (game === "roulette" ? "Ready for the next spin" : "Ready to deal") : "Waiting for the next hand", turn: false };
  if (game === "holdem") {
    if (h.legal) return { line: `Your turn${h.legal.toCall ? ` · ${h.legal.toCall.toLocaleString()} to call` : ""}`, turn: true };
    const who = (h.players.find(p => p.id === h.toAct) || {}).name;
    const mine = me && h.players.find(p => p.id === me.id);
    return { line: mine && mine.folded ? "You folded" : who ? `Waiting for ${who}` : "Dealing…", turn: false };
  }
  if (game === "blackjack") {
    if (h.turn && me && h.turn.id === me.id) return { line: "Your turn", turn: true };
    return { line: h.turn ? `Waiting for ${h.turn.name || "a player"}` : "The house is playing", turn: false };
  }
  return { line: h.phase === "betting" ? "Bets are open" : h.phase === "spinning" ? "The ball is rolling…" : "Spin over", turn: h.phase === "betting" };
}

export default function MiniTable() {
  const path = usePathname();
  const [m, setM] = useState(null), [t, setT] = useState(null);
  const [pos, setPos] = useState(null);
  const drag = useRef(null), was = useRef(false), box = useRef(null);

  useEffect(() => { const x = read(KEY); setM(x && x.path !== path && !/[?&]watch=1/.test(location.search) ? x : null); setT(null); }, [path]);
  useEffect(() => { setPos(read(POS)); }, []);
  useEffect(() => {
    if (!m) return;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/groups/${m.slug}/cards?game=${m.game}`, { cache: "no-store" });
        if (!r.ok) { if (r.status === 401 || r.status === 403 || r.status === 404) { localStorage.removeItem(KEY); setM(null); } return; }
        const j = await r.json(); if (stop) return;
        const tb = j.table;
        if (!tb || tb.status === "over" || !(tb.seated || tb.isDealer)) { localStorage.removeItem(KEY); setM(null); return; }
        setT(tb);
      } catch {}
    };
    tick(); const iv = setInterval(tick, 3000);
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [m]);

  const st = t && m ? status(t, m.game) : null;
  useEffect(() => {
    if (st && st.turn && !was.current) { try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch {} }
    was.current = !!(st && st.turn);
  }, [st && st.turn]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!m || !t) return null;
  const h = t.hand, me = t.players.find(p => p.me);
  const mine = h && me && h.players ? h.players.find(p => p.id === me.id) : null;
  const go = () => { location.href = m.path; };
  const close = e => { e.stopPropagation(); localStorage.removeItem(KEY); setM(null); };
  const down = e => {
    if (e.target.closest(".mt-x")) return;
    const r = box.current.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, moved: false };
    box.current.setPointerCapture(e.pointerId);
  };
  const move = e => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    d.moved = true;
    const w = box.current.offsetWidth, hh = box.current.offsetHeight;
    setPos({ left: Math.max(6, Math.min(innerWidth - w - 6, d.l + dx)), top: Math.max(6, Math.min(innerHeight - hh - 6, d.t + dy)) });
  };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d) return;
    if (!d.moved) { go(); return; }
    setPos(p => { try { localStorage.setItem(POS, JSON.stringify(p)); } catch {} return p; });
  };
  const style = pos ? { left: Math.min(pos.left, (typeof innerWidth !== "undefined" ? innerWidth : 400) - 180), top: Math.min(pos.top, (typeof innerHeight !== "undefined" ? innerHeight : 800) - 120), right: "auto", bottom: "auto" } : undefined;

  return (
    <div ref={box} className={"mt" + (st.turn ? " turn" : "")} style={style} role="button" tabIndex={0}
      aria-label={`${TITLE[m.game]}: ${st.line}. Tap to go back to the table.`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}>
      <div className="mt-top"><b>{TITLE[m.game]}{t.handN ? ` · ${m.game === "roulette" ? "Spin" : "Hand"} ${t.handN}` : ""}</b>
        <button type="button" className="mt-x" onClick={close} aria-label="Hide the mini table">✕</button></div>
      {m.game === "holdem" && h && <div className="mt-felt">
        <div className="mt-board">{[0, 1, 2, 3, 4].map(i => <Card key={i} c={h.board && h.board[i]} />)}</div>
        <div className="mt-row"><span className="mt-mine">{mine && mine.cards ? mine.cards.map((c, i) => <Card key={i} c={c} />) : null}</span>
          <span className="mt-pot">Pot <b>{(h.pot || 0).toLocaleString()}</b></span></div>
      </div>}
      <p className="mt-st">{st.line}</p>
      {me && <small className="mt-chips">{me.chips.toLocaleString()} chips</small>}
    </div>
  );
}
