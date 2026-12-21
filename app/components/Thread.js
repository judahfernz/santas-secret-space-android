"use client";
// One chat thread, used by Secret Santa chats (two people, anonymous) and group chats (everyone in a group).
// Phone-first: the list fills the screen, the box to type in stays at the bottom and grows as you type,
// messages are split by day, and new messages only scroll you down if you were already at the bottom.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./thread.css";
import { Video } from "lucide-react";
import { CameraSheet, VideoBubble, canRecordVideo } from "./Media";

const dayKey = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toDateString(); };
function dayLabel(iso) {
  const d = new Date(iso); if (isNaN(d)) return "";
  const today = new Date(); const y = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}) });
}
const timeOf = iso => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }); };

export default function Thread({ load, send, head, empty, chips = [], placeholder = "Write a message…", group = false, onDelete, poll = 8000, onSeen, className = "", video = null }) {
  // video (21 Dec 2026): { slug, send(mediaId) } adds a camera button for video messages (group chat).
  const [cam, setCam] = useState(false), [canCam, setCanCam] = useState(false);
  useEffect(() => { setCanCam(!!video && canRecordVideo()); }, [video]);
  const [msgs, setMsgs] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [below, setBelow] = useState(0); // new messages that arrived while scrolled up
  const [sel, setSel] = useState(null); // tapped message: shows its Remove button
  const listRef = useRef(null), boxRef = useRef(null);
  const atBottom = useRef(true), stick = useRef(true), lastId = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const r = await load();
      const list = r.messages || [];
      const newest = list.length ? list[list.length - 1].id : null;
      if (lastId.current !== null && newest !== lastId.current && !atBottom.current) setBelow(n => n + 1);
      if (newest !== lastId.current && onSeen) onSeen();
      lastId.current = newest;
      setMsgs(list); setErr("");
    } catch (e) { setErr(e.message); setMsgs(m => m || []); }
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    refresh();
    const t = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, poll);
    const vis = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [refresh, poll]);
  useLayoutEffect(() => {
    const el = listRef.current; if (!el || !msgs) return;
    if (stick.current || atBottom.current) { el.scrollTop = el.scrollHeight; stick.current = false; setBelow(0); }
  }, [msgs]);
  const onScroll = () => {
    const el = listRef.current; if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (atBottom.current) setBelow(0);
  };
  const toBottom = () => { const el = listRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); setBelow(0); };
  const grow = () => { const t = boxRef.current; if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 160) + "px"; };
  useEffect(grow, [text]);

  async function submit(e, preset) {
    if (e) e.preventDefault();
    const body = (preset || text).trim(); if (!body || busy) return;
    setBusy(true); setErr("");
    const temp = { id: "tmp" + Date.now(), mine: true, body, at: new Date().toISOString(), pending: true };
    setMsgs(m => [...(m || []), temp]); stick.current = true;
    if (!preset) setText("");
    try { await send(body); stick.current = true; await refresh(); }
    catch (e2) { setErr(e2.message); setMsgs(m => (m || []).filter(x => x.id !== temp.id)); if (!preset) setText(body); }
    finally { setBusy(false); boxRef.current && boxRef.current.focus(); }
  }

  const rows = [];
  (msgs || []).forEach((m, i) => {
    const prev = msgs[i - 1];
    if (!prev || dayKey(prev.at) !== dayKey(m.at)) rows.push(<li key={"d" + m.id} className="th-day"><span>{dayLabel(m.at)}</span></li>);
    const sameRun = prev && dayKey(prev.at) === dayKey(m.at) && prev.mine === m.mine && (prev.whoId || prev.who) === (m.whoId || m.who) && new Date(m.at) - new Date(prev.at) < 5 * 60e3;
    rows.push(
      <li key={m.id} className={"th-msg" + (m.mine ? " mine" : "") + (sameRun ? " run" : "") + (m.pending ? " pending" : "") + (sel === m.id ? " sel" : "")}
        onClick={() => onDelete && setSel(x => x === m.id ? null : m.id)}>
        {group && !m.mine && <span className="th-av" style={{ background: m.color || "var(--pine)", visibility: sameRun ? "hidden" : "visible" }} aria-hidden="true">{m.initials || "?"}</span>}
        <div className="th-b">
          {!m.mine && !sameRun && m.who && <span className="th-who">{m.who}</span>}
          {m.deleted ? <i className="th-gone">Message removed</i> : m.video ? <VideoBubble id={m.video.id} secs={m.video.secs} /> : m.body}
          <span className="th-meta"><time dateTime={m.at}>{m.pending ? "Sending…" : timeOf(m.at)}</time>
            {onDelete && (m.mine || m.canDelete) && !m.deleted && !m.pending &&
              <button type="button" className="th-del" onClick={async () => { if (window.confirm("Remove this message for everyone?")) { try { await onDelete(m.id); await refresh(); } catch (x) { setErr(x.message); } } }}>Remove</button>}
          </span>
        </div>
      </li>
    );
  });

  return (
    <section className={"card th " + className} id="chat">
      {head && <div className="th-head">{head}</div>}
      <div className="th-scroll" ref={listRef} onScroll={onScroll}>
        {msgs === null && <p className="hint center" style={{ padding: "1.5rem" }}>Loading…</p>}
        {msgs && msgs.length === 0 && <div className="th-empty"><span aria-hidden="true">💬</span><p>{empty}</p></div>}
        <ol className="th-list" aria-live="polite">{rows}</ol>
      </div>
      {below > 0 && <button type="button" className="th-new" onClick={toBottom}>New messages ↓</button>}
      {chips.length > 0 && <div className="th-chips" role="group" aria-label="Quick messages">
        {chips.map(c => <button type="button" key={c} disabled={busy} onClick={() => { setText(c); boxRef.current && boxRef.current.focus(); }}>{c}</button>)}
      </div>}
      <form className="th-form" onSubmit={submit}>
        <textarea ref={boxRef} rows={1} maxLength={1000} value={text} onChange={e => setText(e.target.value)} aria-label="Message" placeholder={placeholder}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(hover:hover)").matches) { e.preventDefault(); submit(e); } }} />
        {canCam && !text.trim() && <button type="button" className="th-cam" onClick={() => setCam(true)} aria-label="Record a video message" title="Video message"><Video size={20} aria-hidden="true" /></button>}
        <button className="th-send" disabled={busy || !text.trim()} aria-label="Send">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12 2-12 2z" fill="currentColor" /></svg>
        </button>
      </form>
      {err && <p className="th-err" role="alert">{err}</p>}
      {cam && video && <CameraSheet slug={video.slug} purpose="chat" title="Video message" onClose={() => setCam(false)} onSent={async m => { await video.send(m.id); stick.current = true; await refresh(); }} />}
    </section>
  );
}
