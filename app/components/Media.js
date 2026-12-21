"use client";
// Video messages and status reels (21 Dec 2026, Judah). One camera recorder and one player, used in the game chats,
// the group chat and status. Videos are up to 15 seconds; the phone asks once for the camera and microphone.
// Files go to the site's private store and only members of that group can play them.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, RefreshCw, Send, ImagePlus, RotateCcw, Play } from "lucide-react";
import "./media.css";
import { useBackClose } from "./useBackClose";

export const VIDEO_MAX = 15;
export const canRecordVideo = () => typeof window !== "undefined" && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof window.MediaRecorder !== "undefined";

function videoType() {
  const R = window.MediaRecorder;
  for (const t of ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]) if (R.isTypeSupported && R.isTypeSupported(t)) return t;
  return "";
}

export async function uploadMedia(slug, purpose, blob, secs) {
  const r = await fetch(`/api/media?group=${encodeURIComponent(slug)}&purpose=${purpose}&secs=${Math.round(secs || 0)}`, { method: "POST", headers: { "Content-Type": blob.type || "video/webm" }, body: blob });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Couldn’t upload that. Check your connection.");
  return j;
}

// Make a picked photo small enough to send quickly (longest side 1600 px, JPEG).
async function shrinkPhoto(file) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(b => ok(b), "image/jpeg", 0.85));
}

// The full-screen camera. Tap the big button to record (it stops by itself at 15 seconds), watch it back, then Send
// or Retake. allowPhoto adds "Choose from your phone" (a video or a photo) for status.
export function CameraSheet({ slug, purpose, title = "Video message", allowPhoto = false, caption = false, onSent, onClose }) {
  useBackClose(true, onClose);
  const [el, setEl] = useState(null);
  const [stage, setStage] = useState("starting"); // starting | ready | rec | review | sending | error
  const [err, setErr] = useState(""), [secs, setSecs] = useState(0), [facing, setFacing] = useState("user");
  const [clip, setClip] = useState(null), [text, setText] = useState("");
  const live = useRef(null), stream = useRef(null), mr = useRef(null), chunks = useRef([]), t0 = useRef(0), tick = useRef(null), fileRef = useRef(null);

  useEffect(() => { setEl(document.body); document.documentElement.classList.add("cam-open"); return () => document.documentElement.classList.remove("cam-open"); }, []);
  async function start(face = facing) {
    stopStream(); setErr(""); setStage("starting");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, frameRate: { ideal: 24, max: 30 } }, audio: { echoCancellation: true, noiseSuppression: true } });
      if (live.current) { live.current.srcObject = stream.current; live.current.play().catch(() => {}); }
      setStage("ready");
    } catch (e) {
      setErr(e && e.name === "NotAllowedError" ? "The camera is blocked. Allow the camera and microphone for this site in your browser settings, then try again." : "Couldn’t start the camera on this device.");
      setStage("error");
    }
  }
  function stopStream() { if (stream.current) { stream.current.getTracks().forEach(t => t.stop()); stream.current = null; } }
  useEffect(() => { if (canRecordVideo()) start(); else { setErr("This browser can’t record video."); setStage("error"); } return () => { clearInterval(tick.current); stopStream(); }; }, []); // eslint-disable-line
  useEffect(() => () => { if (clip && clip.url) URL.revokeObjectURL(clip.url); }, [clip]);

  function record() {
    const type = videoType();
    const r = new MediaRecorder(stream.current, type ? { mimeType: type, videoBitsPerSecond: 900000, audioBitsPerSecond: 64000 } : { videoBitsPerSecond: 900000 });
    mr.current = r; chunks.current = [];
    r.ondataavailable = e => { if (e.data && e.data.size) chunks.current.push(e.data); };
    r.onstop = () => {
      clearInterval(tick.current);
      const s = Math.max(1, Math.min(VIDEO_MAX, Math.round((Date.now() - t0.current) / 1000)));
      const blob = new Blob(chunks.current, { type: (r.mimeType || type || "video/webm").split(";")[0] });
      setClip({ blob, url: URL.createObjectURL(blob), secs: s, kind: "video" });
      stopStream(); setStage("review");
    };
    r.start(250); t0.current = Date.now(); setSecs(0); setStage("rec");
    tick.current = setInterval(() => { const s = (Date.now() - t0.current) / 1000; setSecs(s); if (s >= VIDEO_MAX && r.state === "recording") r.stop(); }, 100);
  }
  const stop = () => { if (mr.current && mr.current.state === "recording") mr.current.stop(); };
  function retake() { setClip(null); start(); }
  async function pick(e) {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    setErr("");
    if (f.type.startsWith("image/")) { const b = await shrinkPhoto(f); stopStream(); setClip({ blob: b, url: URL.createObjectURL(b), kind: "photo", secs: 0 }); setStage("review"); return; }
    if (!f.type.startsWith("video/")) { setErr("Pick a video or a photo."); return; }
    const url = URL.createObjectURL(f);
    const d = await new Promise(ok => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => ok(v.duration); v.onerror = () => ok(0); v.src = url; });
    if (d > VIDEO_MAX + 1) { URL.revokeObjectURL(url); setErr(`That video is ${Math.round(d)} seconds. Pick one of ${VIDEO_MAX} seconds or less.`); return; }
    if (f.size > 4 * 1024 * 1024) { URL.revokeObjectURL(url); setErr("That video file is too big. Record one here instead."); return; }
    stopStream(); setClip({ blob: f, url, kind: "video", secs: Math.round(d) || 1 }); setStage("review");
  }
  async function send() {
    if (!clip) return;
    setStage("sending"); setErr("");
    try { const m = await uploadMedia(slug, purpose, clip.blob, clip.secs); await onSent({ ...m, caption: text.trim() }); onClose(); }
    catch (e) { setErr(e.message); setStage("review"); }
  }
  if (!el) return null;
  const pct = Math.min(100, secs / VIDEO_MAX * 100);
  return createPortal(
    <div className="cam" role="dialog" aria-modal="true" aria-label={title}>
      <div className="cam-top">
        <button type="button" className="cam-ic" onClick={onClose} aria-label="Close"><X size={24} aria-hidden="true" /></button>
        <b>{title}</b>
        {(stage === "ready") ? <button type="button" className="cam-ic" onClick={() => { const f = facing === "user" ? "environment" : "user"; setFacing(f); start(f); }} aria-label="Switch camera"><RefreshCw size={22} aria-hidden="true" /></button> : <span className="cam-ic" />}
      </div>
      <div className="cam-stage">
        {stage !== "review" && stage !== "sending" && <video ref={live} className={"cam-live" + (facing === "user" ? " mirror" : "")} muted playsInline autoPlay />}
        {(stage === "review" || stage === "sending") && clip && (clip.kind === "photo"
          ? <img className="cam-live" src={clip.url} alt="Your photo" />
          : <video className="cam-live" src={clip.url} playsInline autoPlay loop controls />)}
        {stage === "rec" && <div className="cam-time" aria-live="polite"><i />0:{String(Math.floor(secs)).padStart(2, "0")} / 0:{VIDEO_MAX}</div>}
        {stage === "starting" && <p className="cam-msg">Starting the camera…</p>}
        {stage === "error" && <p className="cam-msg">{err}</p>}
      </div>
      {err && stage !== "error" && <p className="cam-err" role="alert">{err}</p>}
      {caption && (stage === "review" || stage === "sending") && <input className="cam-cap" value={text} maxLength={120} onChange={e => setText(e.target.value)} placeholder="Add a caption (optional)" aria-label="Caption" />}
      <div className="cam-bar">
        {allowPhoto && stage !== "rec" && stage !== "sending" ? <button type="button" className="cam-ic" onClick={() => fileRef.current && fileRef.current.click()} aria-label="Choose from your phone"><ImagePlus size={24} aria-hidden="true" /></button> : <span className="cam-ic" />}
        {(stage === "ready" || stage === "rec") && <button type="button" className={"cam-shoot" + (stage === "rec" ? " on" : "")} onClick={stage === "rec" ? stop : record} aria-label={stage === "rec" ? "Stop recording" : "Start recording"} style={{ "--p": pct + "%" }}><span /></button>}
        {(stage === "review" || stage === "sending") && <>
          <button type="button" className="cam-pill" onClick={retake} disabled={stage === "sending"}><RotateCcw size={18} aria-hidden="true" /> Retake</button>
          <button type="button" className="cam-pill send" onClick={send} disabled={stage === "sending"}><Send size={18} aria-hidden="true" /> {stage === "sending" ? "Sending…" : "Send"}</button>
        </>}
        {stage === "error" && <button type="button" className="cam-pill" onClick={() => start()}>Try again</button>}
        <span className="cam-ic" />
      </div>
      {allowPhoto && <input ref={fileRef} type="file" accept="video/*,image/*" hidden onChange={pick} />}
      {stage === "ready" && <p className="cam-hint">Tap to record, up to {VIDEO_MAX} seconds{allowPhoto ? ", or choose a video or photo from your phone" : ""}.</p>}
    </div>, el);
}

// A video in a chat: a small card that plays where it is. Tap to play with sound; it loads only when tapped.
export function VideoBubble({ id, secs }) {
  const [on, setOn] = useState(false);
  const v = useRef(null);
  return (
    <span className="vb">
      {on ? <video ref={v} src={`/api/media/${id}`} controls autoPlay playsInline className="vb-v" />
        : <button type="button" className="vb-poster" onClick={() => setOn(true)} aria-label={`Play video message${secs ? `, ${secs} seconds` : ""}`}>
            <video src={`/api/media/${id}#t=0.1`} preload="metadata" muted playsInline className="vb-v" aria-hidden="true" />
            <span className="vb-play"><Play size={22} aria-hidden="true" /></span>{secs ? <small>0:{String(secs).padStart(2, "0")}</small> : null}
          </button>}
    </span>
  );
}
