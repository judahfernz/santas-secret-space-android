"use client";
// Invite and share: one button at the top of every Secret Santa and group that opens a small sheet
// with the link, a share button (WhatsApp where the phone can't share), copy, and for group admins, invites by email.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./share.css";
import { T } from "./Translator";

const ShareIcon = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" /><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4" /></svg>;

// 18 Dec 2026 (Judah): anything shared from inside a group (a game, a table, Tombola, a page) invites too. A link to
// /g/<slug>/… becomes the group's join link with ?next=…, so whoever opens it joins the group and lands right there.
const joinCodes = {};
function useInviteUrl(url) {
  const [out, setOut] = useState(url);
  useEffect(() => {
    setOut(url);
    let u; try { u = new URL(url, typeof window !== "undefined" ? window.location.origin : "https://santassecret.space"); } catch { return; }
    const m = u.pathname.match(/^\/g\/([^/]+)(\/.*)?$/);
    if (!m || m[1] === "join" || typeof window === "undefined" || u.origin !== window.location.origin) return;
    const slug = decodeURIComponent(m[1]); let live = true;
    (joinCodes[slug] ||= fetch(`/api/groups/${encodeURIComponent(slug)}?invite=1`, { credentials: "same-origin" }).then(r => r.ok ? r.json() : null).catch(() => null))
      .then(x => { if (live && x && x.joinCode) setOut(`${u.origin}/g/join/${x.joinCode}?next=${encodeURIComponent(u.pathname + u.search + u.hash)}`); });
    return () => { live = false; };
  }, [url]);
  return out;
}

// The inside of the sheet. Also used on its own (the group People tab).
export function InvitePanel({ url: url0, text: text0, title: title0, emailInvite, emailNote, after }) {
  // Share messages in the site's language (Norwegian when the page is shown in Norwegian).
  const text = T(text0), title = T(title0);
  const url = useInviteUrl(url0);
  const [msg, setMsg] = useState(null);
  const [canShare, setCanShare] = useState(false);
  const [emails, setEmails] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && !!navigator.share); }, []);
  const full = `${text} ${url}`;
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMsg({ text: "Link copied. Paste it anywhere." }); } catch { setMsg({ text: url }); }
  }
  async function share() { try { await navigator.share({ title, text, url }); } catch {} }
  async function sendEmails(e) {
    e.preventDefault();
    if (!emails.trim()) return;
    setBusy(true); setMsg(null);
    try { const r = await emailInvite(emails); setMsg({ text: r || "Invites sent." }); setEmails(""); }
    catch (x) { setMsg({ text: x.message, err: true }); }
    finally { setBusy(false); }
  }
  return (
    <div className="sh-panel">
      <div className="sh-link"><code>{url.replace(/^https?:\/\//, "")}</code><button type="button" className="btn sm" onClick={copy}>Copy</button></div>
      <div className="sh-btns">
        {canShare && <button type="button" className="btn red" onClick={share}>Share the link</button>}
        <a className={"btn" + (canShare ? "" : " red")} href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className="btn" href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(full)}`}>Email app</a>
      </div>
      {emailInvite && <form className="sh-email" onSubmit={sendEmails}>
        <label htmlFor="sh-em">Or we’ll email them an invite</label>
        <div className="sh-row">
          <input id="sh-em" type="text" inputMode="email" autoComplete="off" value={emails} onChange={e => setEmails(e.target.value)} placeholder="name@example.com, another@example.com" />
          <button className="btn red" disabled={busy || !emails.trim()}>{busy ? "Sending…" : "Send"}</button>
        </div>
        {emailNote && <p className="hint">{emailNote}</p>}
      </form>}
      {msg && <p className={"msg" + (msg.err ? " err" : "")} role="status">{msg.text}</p>}
      {after}
    </div>
  );
}

export function ShareButton({ label = "Invite", heading, intro, light = true, iconOnly = false, ...panel }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null), btn = useRef(null);
  useEffect(() => {
    if (!open) return;
    const esc = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    setTimeout(() => ref.current && ref.current.focus(), 30);
    return () => { document.removeEventListener("keydown", esc); btn.current && btn.current.focus(); };
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" className={iconOnly ? "ic-btn" : "sh-btn" + (light ? " light" : "")} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}>{ShareIcon}{!iconOnly && <span>{label}</span>}</button>
      {open && createPortal(<div className="sh-back" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div className="sh-sheet" role="dialog" aria-modal="true" aria-labelledby="sh-h" tabIndex={-1} ref={ref}>
          <div className="sh-top"><h2 id="sh-h">{heading}</h2><button type="button" className="sh-x" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
          {intro && <p className="muted sh-intro">{intro}</p>}
          <InvitePanel {...panel} />
        </div>
      </div>, document.body)}
    </>
  );
}
