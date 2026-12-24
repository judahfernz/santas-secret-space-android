"use client";
// A team's treasure hunt reel (24 Dec 2026): their photos in clue order, each with a slow zoom and a caption, between a
// title card and a finale card. Drawn on a canvas in the browser; "Save video" records one run of it to a file.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "../../components/useBackClose";
import { Icon } from "../../components/icons";

const W = 720, H = 1280, PER = 2600, TITLE = 2200, END = 2600;

async function loadAll(shots) {
  return Promise.all(shots.map(async s => {
    try { const b = await (await fetch(`/api/media/${s.photo}`)).blob(); return { ...s, img: await createImageBitmap(b) }; } catch { return { ...s, img: null }; }
  }));
}
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

function card(x, top, big, sub, glow) {
  const g = x.createRadialGradient(W / 2, H * .38, 40, W / 2, H * .45, H * .8);
  g.addColorStop(0, "#2F6B4F"); g.addColorStop(1, "#0E2A22"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = "rgba(227,185,90,.7)"; x.lineWidth = 6; x.setLineDash([18, 14]); x.strokeRect(36, 36, W - 72, H - 72); x.setLineDash([]);
  x.textAlign = "center"; x.fillStyle = "#FBEFD2";
  x.font = "160px system-ui, sans-serif"; x.fillText(top, W / 2, H * .38);
  x.font = "800 66px Georgia, serif"; wrap(x, big, W / 2, H * .52, W - 140, 76);
  x.fillStyle = glow || "#E3B95A"; x.font = "600 38px system-ui, sans-serif"; wrap(x, sub, W / 2, H * .66, W - 160, 48);
}
function wrap(x, text, cx, y, maxW, lh) {
  const words = String(text).split(" "); let line = "", yy = y;
  for (const w of words) { const t = line ? line + " " + w : w; if (x.measureText(t).width > maxW && line) { x.fillText(line, cx, yy); line = w; yy += lh; } else line = t; }
  x.fillText(line, cx, yy);
}
function frame(x, shots, reel, hunt, total, t) {
  const n = shots.length, dur = TITLE + n * PER + END;
  if (t < TITLE) { card(x, reel.emoji || "🗺️", reel.name, hunt); return dur; }
  const i = Math.floor((t - TITLE) / PER);
  if (i >= n) { card(x, "🏆", `${n} of ${total} clues`, `${reel.name} · ${hunt}`, "#FFD25E"); return dur; }
  const s = shots[i], p = ((t - TITLE) % PER) / PER;
  x.fillStyle = "#0E2A22"; x.fillRect(0, 0, W, H);
  if (s.img) {
    const z = 1.04 + ease(p) * .1, k = Math.max(W / s.img.width, H / s.img.height) * z;
    const dw = s.img.width * k, dh = s.img.height * k, dx = (W - dw) / 2 + (i % 2 ? -1 : 1) * p * 24, dy = (H - dh) / 2;
    x.globalAlpha = Math.min(1, p * 6, (1 - p) * 6 + .2); x.drawImage(s.img, dx, dy, dw, dh); x.globalAlpha = 1;
  }
  const g = x.createLinearGradient(0, H - 360, 0, H); g.addColorStop(0, "rgba(14,42,34,0)"); g.addColorStop(1, "rgba(14,42,34,.92)");
  x.fillStyle = g; x.fillRect(0, H - 360, W, 360);
  x.textAlign = "left"; x.fillStyle = "#FFD25E"; x.font = "800 64px Georgia, serif"; x.fillText(`Clue ${s.n}`, 56, H - 150);
  x.fillStyle = "#FBEFD2"; x.font = "600 34px system-ui, sans-serif";
  x.fillText(new Date(s.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " · " + reel.name, 56, H - 96);
  x.fillStyle = "rgba(251,239,210,.35)"; x.fillRect(56, H - 60, W - 112, 6); x.fillStyle = "#E3B95A"; x.fillRect(56, H - 60, (W - 112) * ((i + p) / n), 6);
  return dur;
}

export default function Reel({ reel, hunt, total, onClose }) {
  useBackClose(true, onClose);
  const cv = useRef(null), [shots, setShots] = useState(null), [rec, setRec] = useState(false), [msg, setMsg] = useState("");
  const start = useRef(0), raf = useRef(0);
  useEffect(() => { loadAll(reel.shots).then(setShots); }, [reel]);
  useEffect(() => {
    if (!shots || !cv.current) return;
    const x = cv.current.getContext("2d");
    start.current = performance.now();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = now => { let t = now - start.current; const d = frame(x, shots, reel, hunt, total, still ? Math.min(t, TITLE + 10) : t);
      if (t > d) { start.current = now; } raf.current = requestAnimationFrame(loop); };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [shots, reel, hunt, total]);
  const save = async () => {
    if (!cv.current.captureStream || typeof MediaRecorder === "undefined") { setMsg("This browser can’t save videos. Try Chrome."); return; }
    const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(cv.current.captureStream(30), { mimeType: type, videoBitsPerSecond: 4e6 });
    const parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(res => { r.onstop = res; });
    start.current = performance.now(); setRec(true); setMsg("Recording the reel… keep this open.");
    r.start(500);
    await new Promise(res => setTimeout(res, TITLE + shots.length * PER + END));
    r.stop(); await done; setRec(false);
    const blob = new Blob(parts, { type: type.split(";")[0] });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `${reel.name.replace(/[^\w -]+/g, "").trim() || "team"} treasure hunt.${type.includes("mp4") ? "mp4" : "webm"}`;
    a.click(); setMsg("Saved to your downloads.");
  };
  return createPortal(<div className="hu-reel-back" role="dialog" aria-modal="true" aria-label={`${reel.name}’s reel`}>
    <div className="hu-reel">
      <div className="hu-sheet-head"><b>{reel.emoji} {reel.name}</b><button className="ic-btn" onClick={onClose} aria-label="Close" disabled={rec}><Icon name="close" /></button></div>
      {!shots ? <p className="muted center">Loading the photos…</p> : <canvas ref={cv} width={W} height={H} className="hu-canvas" aria-label={`Slideshow of ${shots.length} photos`} />}
      {shots && <button className="btn red wide" disabled={rec} onClick={save}>{rec ? "Recording…" : "⬇ Save video"}</button>}
      {msg && <p className="hint center" role="status">{msg}</p>}
    </div>
  </div>, document.body);
}
