"use client";
// In-game chat (20 Dec 2026, Judah): a small chat button on every live game. Opens a panel that slides up with quick
// lines, emoji and a box to type in. New messages pop up over the game for a few seconds while the panel is closed,
// and the button shows how many you haven't seen. On a watch screen it only shows the pop-ups (read-only).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./gamechat.css";

const QUICK = {
  cards: ["Nice hand! 👏", "Good luck everyone 🍀", "All in?! 😮", "Your turn 😄", "Well played", "One more hand?"],
  tombola: ["So close! 😩", "One number away!", "Good luck everyone 🍀", "Who’s got it?", "Well done! 🎉", "One more game?"],
  sketch: ["Great drawing! 🎨", "So close!", "What is that?! 😂", "Well guessed 👏", "Good one!", "One more round?"],
  party: ["Hahaha 😂", "No way!", "Called it!", "Good one 👏", "Your turn 😄", "One more game?"],
  tiles: ["Great word! 👏", "Nice score!", "Hmm… 🤔", "Your turn 😄", "Well played", "One more game?"]
};
const EMOJI = ["🎄", "🎉", "😂", "👏", "😮", "🔥", "❤️", "🎁"];

export default function GameChat({ slug, kind, id, readOnly = false }) {
  const watch = readOnly || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("watch") === "1");
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([]), [me, setMe] = useState(null);
  const [seen, setSeen] = useState(0), [pops, setPops] = useState([]);
  const [text, setText] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const last = useRef(0), first = useRef(true), list = useRef(null);
  const base = `/api/groups/${slug}/gamechat`;

  useEffect(() => { last.current = 0; first.current = true; setMsgs([]); }, [id]);
  useEffect(() => {
    if (!id) return;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`${base}?kind=${kind}&id=${encodeURIComponent(id)}&after=${last.current}${watch ? "&watch=1" : ""}`, { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json(); if (stop) return;
        setMe(j.me);
        if (j.messages.length) {
          last.current = j.messages[j.messages.length - 1].id;
          setMsgs(m => [...m, ...j.messages].slice(-120));
          if (!first.current) {
            const fresh = j.messages.filter(x => x.body && x.uid !== j.me);
            if (fresh.length) setPops(p => [...p, ...fresh].slice(-3));
          } else setSeen(j.messages[j.messages.length - 1].id);
        }
        first.current = false;
      } catch {}
    };
    tick();
    const t = setInterval(tick, 2500);
    return () => { stop = true; clearInterval(t); };
  }, [base, kind, id, watch]);
  // Pop-ups fade after 4 seconds.
  useEffect(() => { if (!pops.length) return; const t = setTimeout(() => setPops(p => p.slice(1)), 4000); return () => clearTimeout(t); }, [pops]);
  useEffect(() => { if (open && msgs.length) { setSeen(msgs[msgs.length - 1].id); setPops([]); requestAnimationFrame(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }); } }, [open, msgs]);
  useEffect(() => { if (!open) return; const k = e => e.key === "Escape" && setOpen(false); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [open]);

  async function send(body) {
    const b = String(body || "").trim(); if (!b || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, text: b }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || "Couldn’t send that."); else setText("");
    } catch { setErr("Couldn’t send that. Check your connection."); }
    setBusy(false);
  }
  async function remove(mid) {
    await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "remove", id: mid }) }).catch(() => {});
    setMsgs(m => m.map(x => x.id === mid ? { ...x, body: null } : x));
  }
  if (!id || typeof document === "undefined") return null;
  const unread = msgs.filter(x => x.id > seen && x.uid !== me && x.body).length;

  return createPortal(<>
    {!open && pops.length > 0 && <div className="gc-pops" aria-live="polite">{pops.map(p => <div key={p.id} className="gc-pop"><b>{p.name}</b> {p.body}</div>)}</div>}
    {!watch && !open && <button type="button" className="gc-fab" onClick={() => setOpen(true)} aria-label={unread ? `Game chat, ${unread} new` : "Game chat"}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
      {unread > 0 && <i>{unread > 9 ? "9+" : unread}</i>}
    </button>}
    {!watch && open && <div className="gc-back" onClick={() => setOpen(false)}>
      <section className="gc-panel" role="dialog" aria-modal="true" aria-label="Game chat" onClick={e => e.stopPropagation()}>
        <div className="gc-head"><b>Game chat</b><small>Only people in this group can see it</small><button type="button" className="gc-x" onClick={() => setOpen(false)} aria-label="Close">✕</button></div>
        <div className="gc-list" ref={list}>
          {!msgs.length && <p className="gc-empty">Say hello to the table 👋</p>}
          {msgs.map(m => <div key={m.id} className={"gc-msg" + (m.uid === me ? " mine" : "")}>
            {m.uid !== me && <b>{m.name}</b>}
            {m.body ? <span>{m.body}</span> : <span className="gc-gone">Message removed</span>}
            {m.uid === me && m.body && <button type="button" className="gc-rm" onClick={() => remove(m.id)} aria-label="Remove my message">✕</button>}
          </div>)}
        </div>
        <div className="gc-emoji">{EMOJI.map(e => <button key={e} type="button" onClick={() => send(e)} disabled={busy} aria-label={`Send ${e}`}>{e}</button>)}</div>
        <div className="gc-quick">{(QUICK[kind] || QUICK.party).map(q => <button key={q} type="button" onClick={() => send(q)} disabled={busy}>{q}</button>)}</div>
        <form className="gc-form" onSubmit={e => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={e => { setText(e.target.value.slice(0, 200)); setErr(""); }} placeholder="Type a message…" aria-label="Message" enterKeyHint="send" />
          <button className="btn red sm" disabled={busy || !text.trim()}>Send</button>
        </form>
        {err && <p className="gc-err" role="alert">{err}</p>}
      </section>
    </div>}
  </>, document.body);
}
