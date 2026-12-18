"use client";
import { useEffect, useState } from "react";

// A little "Jingle Bells" (public domain, 1857), played in the browser with sleigh bells. Nothing to download.
// Browsers only allow sound after a tap, so it plays when someone presses the button, never on its own.

const N = { C4: 261.63, G3: 196, F3: 174.61, C3: 130.81, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
const A = [["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", .5], ["E5", 4]];
const B1 = [["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", .5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", .5], ["E5", .5]];
const MELODY = [...A, ...B1, ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2], ...A, ...B1, ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4]];
const BASS = ["C3", "C3", "C3", "C3", "F3", "C3", "G3", "G3", "C3", "C3", "C3", "C3", "F3", "C3", "G3", "C3"];
const BEAT = 0.29;

let ctx = null, playing = null;
const listeners = new Set();
const emit = () => listeners.forEach(f => f(!!playing));

function audio() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function bell(ac, out, t, f, len, vol = 0.22) {
  for (const [mult, v] of [[1, 1], [2, .35], [3.01, .12]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = mult === 1 ? "triangle" : "sine"; o.frequency.value = f * mult;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.25, len * 1.1));
    o.connect(g).connect(out); o.start(t); o.stop(t + len * 1.2 + 0.3);
  }
}
function pluck(ac, out, t, f, vol = 0.18) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
}
let noise = null;
function sleigh(ac, out, t, vol = 0.06) {
  if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; hp.type = "highpass"; hp.frequency.value = 6500;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  s.connect(hp).connect(g).connect(out); s.start(t); s.stop(t + 0.12);
}

export function stopJingle() {
  if (playing) { try { playing.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => playing && playing.gain.disconnect(), 300); } catch {} clearTimeout(playing.timer); playing = null; emit(); }
}

export function playJingle() {
  const ac = audio(); if (!ac) return;
  stopJingle();
  const out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
  const t0 = ac.currentTime + 0.08;
  let t = t0;
  for (const [n, d] of MELODY) { bell(ac, out, t, N[n], d * BEAT); t += d * BEAT; }
  const total = t - t0;
  BASS.forEach((n, bar) => { for (let k = 0; k < 4; k++) pluck(ac, out, t0 + (bar * 4 + k) * BEAT, k % 2 ? N[n] * 1.5 : N[n]); });
  for (let x = 0; x < total / (BEAT / 2); x++) sleigh(ac, out, t0 + x * BEAT / 2, x % 2 ? 0.035 : 0.06);
  playing = { gain: out, timer: setTimeout(() => { playing = null; emit(); }, (total + 0.6) * 1000) };
  try { localStorage.setItem("ss-sound", "1"); } catch {}
  emit();
}

// A short sparkle for happy moments (revealing your person, joining). Only if this person has turned sound on before.
export function chime() {
  let on = false; try { on = localStorage.getItem("ss-sound") === "1"; } catch {}
  if (!on) return;
  const ac = audio(); if (!ac) return;
  const out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination);
  const t = ac.currentTime + 0.03;
  ["C5", "E5", "G5"].forEach((n, i) => bell(ac, out, t + i * 0.09, N[n], 0.5, 0.18));
  bell(ac, out, t + 0.27, N.C5 * 2, 1.2, 0.16);
  for (let i = 0; i < 8; i++) sleigh(ac, out, t + i * 0.07, 0.05);
}

export function useJingle() {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(!!playing); listeners.add(setOn); return () => { listeners.delete(setOn); }; }, []);
  return [on, () => (playing ? stopJingle() : playJingle())];
}

// The ♪ button. `label` shows text next to the icon (used in the landing hero).
export function JingleButton({ label, className = "" }) {
  const [on, toggle] = useJingle();
  return (
    <button type="button" className={"jingle-btn" + (on ? " on" : "") + (className ? " " + className : "")} onClick={toggle}
      aria-pressed={on} aria-label={on ? "Stop the jingle" : "Play the jingle"} title={on ? "Stop the jingle" : "Play the jingle"}>
      <span className="jb-icon" aria-hidden="true">{on
        ? <span className="eq"><i /><i /><i /></span>
        : <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M9 18.5A2.5 2.5 0 116.5 16H9V5l10-2v12.5a2.5 2.5 0 11-2.5-2.5H19V6.4l-8 1.6v10.5z" /></svg>}</span>
      {label && <span className="jb-label">{on ? "Stop the jingle" : label}</span>}
    </button>
  );
}
