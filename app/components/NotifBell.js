"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import "./notif-bell.css";
import { useBackClose } from "./useBackClose";

// The bell next to your profile button: everything the site has sent you, in one place, with an unread count.
// Reminders that never go by email (1 hour left on today's game, the draw is soon) only show here.
const ago = t => {
  const s = Math.max(0, (Date.now() - new Date(t).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
};

export default function NotifBell() {
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  useBackClose(open, () => setOpen(false));
  const [pos, setPos] = useState(null);
  const btn = useRef(null), panel = useRef(null);

  const count = useCallback(() => {
    if (document.hidden) return;
    fetch("/api/inbox?count=1").then(r => r.json()).then(d => setUnread(d.unread || 0)).catch(() => {});
  }, []);
  useEffect(() => {
    count();
    const t = setInterval(count, 60000);
    const vis = () => !document.hidden && count();
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [count]);

  useEffect(() => {
    if (!open) return;
    const place = () => { const r = btn.current.getBoundingClientRect(); const w = Math.min(360, window.innerWidth - 16); setPos({ top: r.bottom + 8, right: Math.max(8, Math.min(window.innerWidth - r.right, window.innerWidth - w - 8)) }); };
    place();
    fetch("/api/inbox").then(r => r.json()).then(d => { setItems(d.items || []); setUnread(d.unread || 0); }).catch(() => setItems([]));
    const away = e => { if (!panel.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    const key = e => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key); window.addEventListener("resize", place);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); window.removeEventListener("resize", place); };
  }, [open]);

  const post = body => fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(r => r.json()).then(d => setUnread(d.unread || 0)).catch(() => {});
  const readAll = () => { setItems(l => (l || []).map(i => ({ ...i, unread: false }))); setUnread(0); post({ all: true }); };
  const go = i => { if (i.unread) post({ read: [i.id] }); };

  return (
    <>
      <button ref={btn} type="button" className="nb-btn" aria-haspopup="true" aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={() => setOpen(o => !o)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && <span className="nb-count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && pos && createPortal(
        <div ref={panel} className="sm-panel nb-panel" role="dialog" aria-label="Notifications" style={{ top: pos.top, right: pos.right }}>
          <div className="nb-head">
            <b>Notifications</b>
            {items && items.some(i => i.unread) && <button type="button" className="nb-all" onClick={readAll}>Mark all as read</button>}
          </div>
          <div className="nb-list">
            {items === null ? <p className="nb-empty">Loading…</p>
              : !items.length ? <p className="nb-empty">🎄 Nothing yet. Reminders, messages from your Secret Santa and game news will show up here.</p>
              : items.map(i => (
                <a key={i.id} href={i.url} className={"nb-item" + (i.unread ? " un" : "")} onClick={() => go(i)}>
                  <span className="nb-ic" aria-hidden="true">{i.icon}</span>
                  <span className="nb-tx"><b>{i.title}</b>{i.body && <small>{i.body}</small>}<em>{ago(i.at)}</em></span>
                  {i.unread && <span className="nb-dot" aria-label="Unread" />}
                </a>
              ))}
          </div>
          <a className="nb-foot" href="/profile#updates">Notification settings</a>
        </div>, document.body)}
    </>
  );
}
