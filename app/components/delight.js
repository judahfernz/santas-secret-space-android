"use client";
// Little shared effects: a burst of tiny presents and gold confetti, and a small sleigh-bell ring.
// Both do nothing for people whose device asks for less motion (the bell still rings only on a tap).

export const calm = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A burst of tiny presents, gold flakes and stars from a point on the screen (viewport coordinates).
export function giftBurst(x, y, n = 18) {
  if (typeof document === "undefined" || calm() || !document.body.animate) return;
  const host = document.createElement("div");
  host.className = "dl-burst";
  host.setAttribute("aria-hidden", "true");
  document.body.appendChild(host);
  for (let i = 0; i < n; i++) {
    const kind = i % 4;
    const el = document.createElement(kind === 0 ? "img" : "i");
    if (kind === 0) { el.src = "/art/gift.webp"; el.alt = ""; }
    el.className = "dl-bit k" + kind;
    host.appendChild(el);
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5, d = 70 + Math.random() * 120;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 60, r = (Math.random() - 0.5) * 540;
    el.style.left = x + "px"; el.style.top = y + "px";
    el.animate([
      { transform: "translate(-50%,-50%) scale(.3) rotate(0deg)", opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1) rotate(${r / 2}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx * 1.15}px),calc(-50% + ${dy + 160}px)) scale(.8) rotate(${r}deg)`, opacity: 0 }
    ], { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" });
  }
  setTimeout(() => host.remove(), 1800);
}
export function burstFrom(el, n) {
  if (!el || !el.getBoundingClientRect) return;
  const r = el.getBoundingClientRect();
  giftBurst(r.left + r.width / 2, r.top + r.height / 2, n);
}

// A small sleigh-bell "ting", made in the browser. Nothing is downloaded.
let ac = null;
export function bell(pitch = 1) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime;
    [1568, 2093, 3136].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.value = f * pitch;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 / (i + 1), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1);
    });
  } catch {}
}
