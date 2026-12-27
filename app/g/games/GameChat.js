"use client";
// In-game chat (20 Dec 2026, Judah): a small chat button on every live game. Opens a panel that slides up with quick
// lines, emoji and a box to type in. New messages pop up over the game for a few seconds while the panel is closed,
// and the button shows how many you haven't seen. On a watch screen it only shows the pop-ups (read-only).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mic, Square, X as XIcon, Play, Pause, Video } from "lucide-react";
import { CameraSheet, VideoBubble, canRecordVideo } from "../../components/Media";
import "./gamechat.css";
import { useBackClose } from "../../components/useBackClose";

const QUICK = {
  cards: ["Nice hand! 👏", "Good luck everyone 🍀", "All in?! 😮", "Your turn 😄", "Well played", "One more hand?"],
  tombola: ["So close! 😩", "One number away!", "Good luck everyone 🍀", "Who’s got it?", "Well done! 🎉", "One more game?"],
  sketch: ["Great drawing! 🎨", "So close!", "What is that?! 😂", "Well guessed 👏", "Good one!", "One more round?"],
  party: ["Hahaha 😂", "No way!", "Called it!", "Good one 👏", "Your turn 😄", "One more game?"],
  tiles: ["Great word! 👏", "Nice score!", "Hmm… 🤔", "Your turn 😄", "Well played", "One more game?"],
  virar: ["Nice hand! 👏", "Good luck everyone 🍀", "Bold call! 😮", "Your turn 😄", "So close!", "One more round?"]
};
const EMOJI = ["🎄", "🎉", "😂", "👏", "😮", "🔥", "❤️", "🎁"];

export default function GameChat({ slug, kind, id, readOnly = false }) {
  const watch = readOnly || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("watch") === "1");
  const [open, setOpen] = useState(false);
  useBackClose(open, () => setOpen(false));
  const [msgs, setMsgs] = useState([]), [me, setMe] = useState(null);
  const [seen, setSeen] = useState(0), [pops, setPops] = useState([]);
  const [text, setText] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const last = useRef(0), first = useRef(true), list = useRef(null);
  const [rec, setRec] = useState(false), [canRec, setCanRec] = useState(false), [cam, setCam] = useState(false), [canCam, setCanCam] = useState(false);
  useEffect(() => { setCanCam(canRecordVideo()); }, []);
  useEffect(() => { setCanRec(typeof window !== "undefined" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof window.MediaRecorder !== "undefined"); }, []);
  const base = `/api/groups/${slug}/gamechat`;

  useEffect(() => { last.current = 0; first.current = true; setMsgs([]); }, [id]);
  useEffect(() => {
    if (!id) return;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`${base}?kind=${kind}&id=${encodeURIComponent(id)}&after=${last.current}${watch ? "&watch=1" : `&path=${encodeURIComponent(location.pathname + location.search)}`}`, { cache: "no-store" });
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
    const t = setInterval(tick, 4000);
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
    {!open && pops.length > 0 && <div className="gc-pops" aria-live="polite">{pops.map(p => <div key={p.id} className="gc-pop"><b>{p.name}</b> {p.video ? `sent a video (${p.video.secs}s)` : p.voice ? `sent a voice message (${p.voice.secs}s)` : p.body}</div>)}</div>}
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
            {m.video ? <VideoBubble id={m.video.id} secs={m.video.secs} /> : m.voice ? <Voice src={`${base}?voice=${m.voice.id}`} secs={m.voice.secs} /> : m.body ? <span>{m.body}</span> : <span className="gc-gone">Message removed</span>}
            {m.uid === me && m.body && <button type="button" className="gc-rm" onClick={() => remove(m.id)} aria-label="Remove my message">✕</button>}
          </div>)}
        </div>
        <div className="gc-emoji">{EMOJI.map(e => <button key={e} type="button" onClick={() => send(e)} disabled={busy} aria-label={`Send ${e}`}>{e}</button>)}</div>
        <div className="gc-quick">{(QUICK[kind] || QUICK.party).map(q => <button key={q} type="button" onClick={() => send(q)} disabled={busy}>{q}</button>)}</div>
        {rec ? <Recorder base={base} kind={kind} id={id} onDone={() => setRec(false)} onError={e => { setErr(e); setRec(false); }} /> :
        <form className="gc-form" onSubmit={e => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={e => { setText(e.target.value.slice(0, 200)); setErr(""); }} placeholder="Type a message…" aria-label="Message" enterKeyHint="send" />
          {text.trim() ? <button className="btn red sm" disabled={busy}>Send</button>
            : <>{canCam && <button type="button" className="gc-mic gc-cam" onClick={() => { setErr(""); setCam(true); }} aria-label="Record a video message" title="Video message"><Video size={20} aria-hidden="true" /></button>}
              {canRec && <button type="button" className="gc-mic" onClick={() => { setErr(""); setRec(true); }} aria-label="Record a voice message" title="Voice message"><Mic size={20} aria-hidden="true" /></button>}</>}
        </form>}
        {err && <p className="gc-err" role="alert">{err}</p>}
        {cam && <CameraSheet slug={slug} purpose="game" title="Video message" onClose={() => setCam(false)}
          onSent={async m => { const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "video", kind, id, media: m.id }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Couldn’t send the video."); }} />}
      </section>
    </div>}
  </>, document.body);
}

// Voice messages (21 Dec 2026, Judah). Tap the mic, talk (up to 30 seconds), then tap send or ✕. The phone asks once
// for the microphone. The recording goes straight to the group's game chat; only members can play it.
const MAX = 30;
function pickType() {
  const R = window.MediaRecorder;
  for (const t of ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"]) if (R.isTypeSupported && R.isTypeSupported(t)) return t;
  return "";
}
function Recorder({ base, kind, id, onDone, onError }) {
  const [secs, setSecs] = useState(0), [sending, setSending] = useState(false), [live, setLive] = useState(false);
  const mr = useRef(null), chunks = useRef([]), started = useRef(0), cancel = useRef(false), stream = useRef(null);
  useEffect(() => {
    let tick;
    (async () => {
      try {
        stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const type = pickType();
        const r = new MediaRecorder(stream.current, type ? { mimeType: type, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 });
        mr.current = r; chunks.current = [];
        r.ondataavailable = e => { if (e.data && e.data.size) chunks.current.push(e.data); };
        r.onstop = async () => {
          stream.current && stream.current.getTracks().forEach(t => t.stop());
          if (cancel.current) { onDone(); return; }
          const s = Math.max(1, Math.round((Date.now() - started.current) / 1000));
          const blob = new Blob(chunks.current, { type: (r.mimeType || type || "audio/webm").split(";")[0] });
          setSending(true);
          try {
            const res = await fetch(`${base}?kind=${kind}&id=${encodeURIComponent(id)}&secs=${Math.min(MAX, s)}`, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
            const j = await res.json().catch(() => ({}));
            if (!res.ok) onError(j.error || "Couldn’t send the voice message."); else onDone();
          } catch { onError("Couldn’t send the voice message. Check your connection."); }
        };
        r.start(); started.current = Date.now(); setLive(true);
        tick = setInterval(() => {
          const s = Math.floor((Date.now() - started.current) / 1000);
          setSecs(s);
          if (s >= MAX && r.state === "recording") r.stop();
        }, 250);
      } catch (e) {
        onError(e && e.name === "NotAllowedError" ? "The microphone is blocked. Allow it for this site in your browser settings, then try again." : "Couldn’t start the microphone on this device.");
      }
    })();
    return () => { clearInterval(tick); if (mr.current && mr.current.state === "recording") { cancel.current = true; mr.current.stop(); } stream.current && stream.current.getTracks().forEach(t => t.stop()); };
  }, []);
  const stop = c => { cancel.current = c; if (mr.current && mr.current.state === "recording") mr.current.stop(); else if (c) onDone(); };
  return (
    <div className="gc-rec" role="group" aria-label="Recording a voice message">
      <button type="button" className="gc-rec-x" onClick={() => stop(true)} disabled={sending} aria-label="Cancel"><XIcon size={20} aria-hidden="true" /></button>
      <span className="gc-rec-dot" aria-hidden="true" />
      <span className="gc-rec-t" aria-live="polite">{sending ? "Sending…" : live ? `0:${String(secs).padStart(2, "0")} / 0:30` : "Starting the mic…"}</span>
      <span className="gc-rec-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, secs / MAX * 100)}%` }} /></span>
      <button type="button" className="btn red sm" onClick={() => stop(false)} disabled={!live || sending} aria-label="Send voice message"><Square size={14} aria-hidden="true" /> Send</button>
    </div>
  );
}
function Voice({ src, secs }) {
  const a = useRef(null);
  const [on, setOn] = useState(false), [t, setT] = useState(0);
  useEffect(() => () => { if (a.current) a.current.pause(); }, []);
  function toggle() {
    if (!a.current) {
      a.current = new Audio(src);
      a.current.ontimeupdate = () => setT(a.current.currentTime);
      a.current.onended = () => { setOn(false); setT(0); };
      a.current.onerror = () => setOn(false);
    }
    if (on) { a.current.pause(); setOn(false); } else { a.current.play().then(() => setOn(true)).catch(() => setOn(false)); }
  }
  const pct = secs ? Math.min(100, t / secs * 100) : 0;
  return (
    <span className="gc-voice">
      <button type="button" onClick={toggle} aria-label={on ? "Pause voice message" : `Play voice message, ${secs} seconds`}>{on ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</button>
      <span className="gc-voice-bar" aria-hidden="true"><i style={{ width: pct + "%" }} /></span>
      <small>0:{String(on ? Math.floor(t) : secs).padStart(2, "0")}</small>
    </span>
  );
}
