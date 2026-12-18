"use client";
import { useEffect, useRef, useState } from "react";
import "./santa-photo.css";

// The talking Santa's face (Santa's Naughty List), 8 Dec 2026: our own 3D Santa mascot from the Higgsfield library,
// brought in at build time by scripts/santa-hf.mjs (public/santa/hf). Nothing here is generated per line, so it costs
// nothing to run and every line Claude writes is lip-synced live:
//   - the portrait is drawn on a canvas; while he speaks, his lower lip and chin beard drop with the loudness of his
//     voice, his moustache lifts a touch, and the inside of his mouth opens (rounder for "oo", wider for "ee");
//   - between lines he breathes and sways, leans in while listening and tilts his head while thinking;
//   - the library's gesture clips (wink, gift, laugh, point, thumbs up) play as reactions. Each clip starts from the
//     same picture, so it fades in and out over the portrait without a jump.
// If the portrait isn't there (an older build, or the download failed), onFail() lets the page use the 3D Santa.

const W = 600, H = 660;                       // portrait size (crop of the mascot image; see scripts/santa-hf.mjs)
const CROP = { x: 371, y: 820, w: 900, h: 990, imgW: 1536, imgH: 2752 };
const MOUTH = { x: 300, y: 475 };             // the gap between his lips, in portrait pixels
const CLIPS = ["wink", "gift", "laugh", "point", "thumbs"];

// A copy of part of the portrait that fades out at its edges, so it can be moved without a visible seam.
function feathered(img, sx, sy, sw, sh, fade) {
  const c = document.createElement("canvas"); c.width = sw; c.height = sh;
  const g = c.getContext("2d");
  g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  g.globalCompositeOperation = "destination-in";
  const m = document.createElement("canvas"); m.width = sw; m.height = sh;
  const mg = m.getContext("2d");
  fade(mg, sw, sh);
  g.drawImage(m, 0, 0);
  return c;
}

export default function SantaPhoto({ state, driver, act, onReady, onFail }) {
  const canvas = useRef(null), vids = useRef({}), st = useRef({ state }), raf = useRef(0);
  const [clip, setClip] = useState(null);     // the reaction clip on screen
  st.current.state = state;

  useEffect(() => {
    let dead = false;
    const img = new Image();
    img.decoding = "async";
    img.onerror = () => { if (!dead) onFail && onFail(new Error("no portrait")); };
    img.onload = () => {
      if (dead) return;
      const cv = canvas.current; if (!cv) return;
      const g = cv.getContext("2d");
      // Lower lip and chin beard: moves down as the jaw opens. Solid in the middle, fading at the sides and bottom.
      const jaw = feathered(img, 205, MOUTH.y + 2, 190, 140, (m, w, h) => {
        const r = m.createRadialGradient(w / 2, 0, 10, w / 2, 0, w / 2);
        r.addColorStop(0, "#000"); r.addColorStop(.55, "#000"); r.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = r; m.fillRect(0, 0, w, h);
        const v = m.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "#000"); v.addColorStop(.55, "#000"); v.addColorStop(1, "rgba(0,0,0,0)");
        m.globalCompositeOperation = "destination-in"; m.fillStyle = v; m.fillRect(0, 0, w, h);
      });
      // Moustache: lifts a little. Fades at the top and sides, and just above the lips so the open mouth stays visible.
      const mo = feathered(img, 180, 415, 240, 60, (m, w, h) => {
        const r = m.createRadialGradient(w / 2, h, 10, w / 2, h, w / 2);
        r.addColorStop(0, "#000"); r.addColorStop(.7, "#000"); r.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = r; m.fillRect(0, 0, w, h);
        const v = m.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(.25, "#000"); v.addColorStop(.86, "#000"); v.addColorStop(1, "rgba(0,0,0,0)");
        m.globalCompositeOperation = "destination-in"; m.fillStyle = v; m.fillRect(0, 0, w, h);
      });
      let open = 0, round = .4, lean = 0, tilt = 0;
      const t0 = performance.now();
      const frame = () => {
        if (dead) return;
        const t = (performance.now() - t0) / 1000, s = st.current.state;
        const d = driver && driver.current ? driver.current() : null;
        // Jaw follows the voice: quick to open, a little slower to close, like a real mouth.
        const target = d ? Math.max(0, Math.min(1, (d.level - .05) * 2.4)) : 0;
        open += (target - open) * (target > open ? .55 : .3);
        if (d) round += ((d.low + .01) / (d.low + d.high + .02) - round) * .2;
        lean += ((s === "listening" ? 1 : 0) - lean) * .06;
        tilt += ((s === "thinking" ? 1 : 0) - tilt) * .05;

        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, W, H);
        // Breathing, a gentle sway, leaning in to listen, a tilt while thinking, and a small nod on loud words.
        const rot = Math.sin(t * .7) * .012 + tilt * (.035 + Math.sin(t * 1.1) * .008) - lean * .018;
        const sc = 1.035 + Math.sin(t * 1.6) * .004 + lean * .02;
        const nod = open * 3 + Math.sin(t * 1.6) * 1.2;
        g.translate(W / 2, H); g.rotate(rot); g.scale(sc, sc); g.translate(-W / 2, -H + nod);
        g.drawImage(img, 0, 0, W, H);
        if (open > .02) {
          const dy = open * 15, rx = 31 - round * 9 + open * 4, ry = 2 + open * 12;
          const cy = MOUTH.y + 1 + open * 6;
          const grad = g.createRadialGradient(MOUTH.x, cy, 1, MOUTH.x, cy, rx);
          grad.addColorStop(0, "#1E0608"); grad.addColorStop(.7, "#3B0D10"); grad.addColorStop(1, "#6A2A26");
          g.fillStyle = grad; g.beginPath(); g.ellipse(MOUTH.x, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
          if (open > .3) { g.fillStyle = "rgba(241,232,222,.7)"; g.beginPath(); g.ellipse(MOUTH.x, cy - ry * .62, rx * .62, Math.min(2.6, ry * .22), 0, 0, Math.PI * 2); g.fill(); }
          if (open > .45) { g.fillStyle = "rgba(196,82,92,.55)"; g.beginPath(); g.ellipse(MOUTH.x, cy + ry * .45, rx * .55, ry * .35, 0, 0, Math.PI * 2); g.fill(); }
          g.drawImage(jaw, 205, MOUTH.y + 2 + dy);
          g.drawImage(mo, 180, 415 - open * 3);
        }
        raf.current = requestAnimationFrame(frame);
      };
      frame();
      onReady && onReady();
    };
    img.src = "/santa/hf/portrait.webp";
    return () => { dead = true; cancelAnimationFrame(raf.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // When he starts his next line, the portrait comes back so his lips can be seen moving.
  useEffect(() => { if (state === "talking") setClip(null); }, [state]);

  // Reactions: play the chosen library clip for a few seconds, then fade back to the portrait.
  useEffect(() => {
    if (!act || !CLIPS.includes(act.name)) return;
    const v = vids.current[act.name]; if (!v) return;
    let stop = 0;
    try { v.currentTime = 0; } catch {}
    const p = v.play();
    const show = () => { setClip(act.name); stop = setTimeout(() => setClip(c => c === act.name ? null : c), Math.min(3600, act.ms || 3200)); };
    if (p && p.then) p.then(show).catch(() => {}); else show();
    return () => clearTimeout(stop);
  }, [act && act.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <span className="sn-photo">
      <canvas ref={canvas} width={W} height={H} aria-hidden="true" />
      {CLIPS.map(k => <video key={k} ref={el => { if (el) vids.current[k] = el; }} className={"sn-clip" + (clip === k ? " on" : "")}
        src={`/santa/hf/${k}.mp4`} poster="/santa/hf/poster.jpg" muted playsInline preload="metadata" aria-hidden="true"
        onEnded={() => setClip(c => c === k ? null : c)} />)}
    </span>
  );
}

// Where the full mascot frame sits so its face lines up with the portrait crop (used by the clips' CSS).
export const CLIP_BOX = {
  width: (CROP.imgW / CROP.w) * 100, left: (-CROP.x / CROP.w) * 100,
  height: (CROP.imgH / CROP.h) * 100, top: (-CROP.y / CROP.h) * 100
};
