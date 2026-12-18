"use client";
// Santa's deep voice, made on the phone itself (free, nothing leaves the phone): the open Kokoro speech model
// (Apache 2.0) with its "Santa" voice, run in a background worker so his face keeps moving while the next sentence
// is being made. English only (the voice speaks English); other languages use the phone's own voice, pitched down.
// The first time it downloads about 90 MB (then the phone keeps it). The sound runs through an analyser so his lips
// follow what he actually says. If anything goes wrong, or a sentence takes too long, the phone's voice takes over.

const KOKORO = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js";
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const WORKER = `
let tts = null;
self.onmessage = async e => {
  const m = e.data;
  if (m.type === "load") {
    try {
      const { KokoroTTS } = await import("${KOKORO}");
      tts = await KokoroTTS.from_pretrained("${MODEL}", { dtype: "q8", device: "wasm", progress_callback: p => {
        if (p && p.status === "progress" && p.total) self.postMessage({ type: "progress", file: p.file, loaded: p.loaded, total: p.total });
      } });
      self.postMessage({ type: "ready" });
    } catch (err) { self.postMessage({ type: "error", msg: String(err && err.message || err) }); }
  } else if (m.type === "gen") {
    try {
      const a = await tts.generate(m.text, { voice: "am_santa", speed: m.speed || 0.9 });
      const buf = a.audio;
      self.postMessage({ type: "audio", id: m.id, audio: buf, rate: a.sampling_rate }, [buf.buffer]);
    } catch (err) { self.postMessage({ type: "audio", id: m.id, error: String(err && err.message || err) }); }
  }
};`;

let worker = null, state = "off", pct = 0, waiting = new Map(), nextId = 1, listeners = new Set(), slow = 0;
const files = {};
const tell = () => listeners.forEach(f => { try { f({ state, pct }); } catch {} });
export function onVoice(f) { listeners.add(f); f({ state, pct }); return () => listeners.delete(f); }
export const voiceReady = () => state === "ready" && slow < 2;

// Phones with little memory, data saver on, or no workers: keep the phone's own voice.
export function canUseSantaVoice(lang) {
  if (lang !== "en" || typeof window === "undefined" || typeof Worker === "undefined" || !window.WebAssembly) return false;
  const c = navigator.connection;
  if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return false;
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return false;
  return true;
}

export function loadSantaVoice() {
  if (worker || state === "failed") return;
  try {
    worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" })), { type: "module" });
  } catch { state = "failed"; tell(); return; }
  state = "loading"; tell();
  worker.onmessage = e => {
    const m = e.data;
    if (m.type === "progress") {
      files[m.file] = [m.loaded, m.total];
      let l = 0, t = 0; for (const k in files) { l += files[k][0]; t += files[k][1]; }
      const p = Math.round((l / Math.max(t, 1)) * 100);
      if (p !== pct) { pct = p; tell(); }
    } else if (m.type === "ready") { state = "ready"; pct = 100; tell(); }
    else if (m.type === "error") { state = "failed"; tell(); console.warn("santa voice", m.msg); }
    else if (m.type === "audio") { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w(m); } }
  };
  worker.onerror = () => { state = "failed"; tell(); };
  worker.postMessage({ type: "load" });   // 16 Dec 2026: this was missing, so the Santa voice never loaded and the phone's voice was always used
}

// Lines already spoken are kept (up to 80), so short lines that repeat (the kids' games' "Well done!") play at once.
const made = new Map();
function keep(text, m) { if (m && m.audio && !m.error) { made.set(text, { audio: m.audio, rate: m.rate }); if (made.size > 80) made.delete(made.keys().next().value); } }
function gen(text, ms) {
  if (made.has(text)) return Promise.resolve(made.get(text));
  return new Promise(resolve => {
    const id = nextId++;
    const t = setTimeout(() => { waiting.delete(id); resolve({ error: "slow" }); }, ms);
    waiting.set(id, m => { clearTimeout(t); keep(text, m); resolve(m); });
    worker.postMessage({ type: "gen", id, text, speed: 0.95 });
  });
}

// ---- Sound out: one shared audio context, unlocked inside a tap ----
let ctx = null, analyser = null, input = null;
export function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";   // iPhone: play even with the ring switch off
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC();
      analyser = ctx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.5;
      // Flat (8 Dec 2026): the old +5 dB bass boost made the voice boomy and muffled.
      const shelf = ctx.createBiquadFilter(); shelf.type = "lowshelf"; shelf.frequency.value = 200; shelf.gain.value = 0;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      shelf.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
      input = shelf;
    }
    if (ctx.state === "suspended") ctx.resume();
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch {}
}

// What the mouth should do right now: loudness and how much is low, middle and high (open vowels, rounded, "ee"/"s").
let fd = null, td = null;
export function voiceLevels() {
  if (!analyser || !playing) return null;
  if (!fd) { fd = new Uint8Array(analyser.frequencyBinCount); td = new Float32Array(analyser.fftSize); }
  analyser.getByteFrequencyData(fd); analyser.getFloatTimeDomainData(td);
  let rms = 0; for (let i = 0; i < td.length; i++) rms += td[i] * td[i];
  rms = Math.sqrt(rms / td.length);
  const hz = ctx.sampleRate / analyser.fftSize, band = (a, b) => { let s = 0, n = 0; for (let i = Math.floor(a / hz); i < Math.min(fd.length, b / hz); i++) { s += fd[i]; n++; } return n ? s / n / 255 : 0; };
  return { level: Math.min(1, rms * 5), low: band(150, 700), mid: band(700, 2000), high: band(2000, 6500) };
}

let playing = false, stopNow = null;
function play(m) {
  return new Promise(resolve => {
    const buf = ctx.createBuffer(1, m.audio.length, m.rate); buf.copyToChannel(m.audio, 0);
    const src = ctx.createBufferSource(); src.buffer = buf;
    src.playbackRate.value = 1;   // natural speed (8 Dec 2026): slowing playback dragged the pitch down and squashed the voice
    src.connect(input);
    let done = false; const fin = () => { if (done) return; done = true; stopNow = null; resolve(); };
    src.onended = fin; stopNow = () => { try { src.stop(); } catch {} fin(); };
    playing = true; src.start();
  });
}

// Santa speaks his line, sentence by sentence; the next sentence is made while this one plays.
// Returns false if the voice couldn't keep up (the caller then speaks the rest with the phone's voice).
export async function speakSanta(text, cancelled) {
  if (!voiceReady() || !ctx) return false;
  const clean = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim();
  const parts = (clean.match(/[^.!?…]+[.!?…]*["”’)]*\s*/g) || [clean]).map(s => s.trim()).filter(Boolean);
  // Join very short bits so the voice flows.
  const chunks = []; for (const p of parts) { if (chunks.length && (chunks[chunks.length - 1].length < 40)) chunks[chunks.length - 1] += " " + p; else chunks.push(p); }
  if (ctx.state === "suspended") { try { await ctx.resume(); } catch {} }
  try {
  let next = gen(chunks[0], 9000);
  for (let i = 0; i < chunks.length; i++) {
    const m = await next;
    if (cancelled()) return true;
    if (m.error || !m.audio) { if (m.error === "slow") slow++; return i === 0 ? false : "partial:" + chunks.slice(i).join(" "); }
    if (i + 1 < chunks.length) next = gen(chunks[i + 1], 12000);
    await play(m);
    if (cancelled()) return true;
  }
  return true;
  } finally { playing = false; }
}
// Make lines ahead of time, one after another, so they're ready when needed (kids' games, 16 Dec 2026).
export async function prepSanta(lines) {
  if (!voiceReady()) return;
  for (const l of lines) { const t = String(l || "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim(); if (t && !made.has(t)) await gen(t, 15000); }
}
export function stopSanta() { playing = false; if (stopNow) stopNow(); }
