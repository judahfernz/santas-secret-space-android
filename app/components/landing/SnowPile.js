"use client";
// Snow that settles on the home page (13 Dec 2026): flakes fall across the screen and, when one lands on the top
// edge of a card, tile, button or picture, it stays there and the pile slowly grows (up to about 10 px), lumpy
// where more flakes landed. One canvas over the page that clicks pass through. It pauses when the tab is hidden and
// is off for anyone who asks for less motion. Piles live only in this visit.
// 14 Dec 2026: each pile is its own small canvas placed on the page (not on the screen), so it scrolls with its card
// exactly; the falling flakes stay on one screen-sized layer. Before this, piles were redrawn on that layer 30 times a
// second and lagged behind the cards while scrolling.
// 14 Dec 2026 (morning): snow follows the real top edge. A round-topped thing (the home page's arched windows, pills,
// rounded cards) gets snow on its gentle crown only, sliding off where the curve gets steep, instead of a flat line
// floating above it. Things still fading in (data-reveal without "in") collect nothing until they show.
import { useEffect, useRef } from "react";

const TARGETS = ".sg-panel, .sg-tag, .countdown, .mt-tile, .gx-card, .mt-chip, .see-it-demo, .feature, main .btn, .hq details, .hg-row a, .ig-phone, .ig-steps li, .ig-tabs, .cta-band, .find-card, .pulse, .organize-pic, .steps li, .n-frames img, .n-pane, .n-tickets a, .n-faq details, .sd, .n-seal";
const BIN = 6, MAXH = 10;

export default function SnowPile() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = ref.current, ctx = c.getContext("2d");
    let w = 0, h = 0, dpr = 1, raf = 0, els = [], flakes = [], last = 0;
    const piles = new Map(); // element -> { p: heights, cv: its canvas, x, y, w, dirty }
    const phone = window.innerWidth < 700;
    const N = phone ? 60 : 110;
    const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); w = window.innerWidth; h = window.innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const collect = () => {
      els = Array.from(document.querySelectorAll(TARGETS)).filter(e => !e.closest(".topbar, header"));
      for (const [el, pl] of piles) if (!el.isConnected) { pl.cv.remove(); piles.delete(el); }
    };
    const flake = (top) => ({ x: Math.random() * w, y: top ? -10 : Math.random() * h, r: 1 + Math.random() * 2.2, vy: 1.1 + Math.random() * 1.3, ph: Math.random() * 6.3, a: 0.6 + Math.random() * 0.4 });
    resize(); collect();
    flakes = Array.from({ length: N }, () => flake(false));
    const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(collect, 400); });
    mo.observe(document.querySelector("main") || document.body, { childList: true, subtree: true });

    const H = MAXH + 4;
    const hidden = el => { const rv = el.closest("[data-reveal]"); return !!(rv && !rv.classList.contains("in")); };
    // The shape of an element's top edge: how far below its box top the edge is at each pile column, and how much
    // snow each column can hold (none where the curve is steeper than about 45 degrees).
    const shape = (el, W, Hh, n) => {
      const cs = getComputedStyle(el), rad = v => Math.min(parseFloat(v) || 0, W / 2, Hh);
      const rl = rad(cs.borderTopLeftRadius), rr = rad(cs.borderTopRightRadius);
      const inset = Math.min(14, W * 0.06), dx = (W - inset * 2) / (n - 1);
      const off = new Float32Array(n), cap = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = inset + i * dx;
        let y = 0, slope = 0;
        if (rl > 0 && x < rl) { const u = rl - x; y = rl - Math.sqrt(Math.max(0, rl * rl - u * u)); slope = u / Math.max(1e-3, Math.sqrt(Math.max(0, rl * rl - u * u))); }
        else if (rr > 0 && x > W - rr) { const u = x - (W - rr); y = rr - Math.sqrt(Math.max(0, rr * rr - u * u)); slope = u / Math.max(1e-3, Math.sqrt(Math.max(0, rr * rr - u * u))); }
        off[i] = y;
        cap[i] = slope >= 1 ? 0 : MAXH * Math.min(1, (1 - slope) * 1.25) - (i === 0 || i === n - 1 ? 5 : 0);
      }
      let depth = 0; for (let i = 0; i < n; i++) if (cap[i] > 0) depth = Math.max(depth, off[i]);
      return { off, cap, inset, dx, depth: Math.ceil(depth) };
    };
    const pileOf = (el, r) => {
      let pl = piles.get(el);
      const n = Math.max(2, Math.round(r.width / BIN));
      if (!pl || pl.p.length !== n) {
        if (pl) pl.cv.remove();
        const cv = document.createElement("canvas");
        cv.setAttribute("aria-hidden", "true");
        cv.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;z-index:15;will-change:transform";
        document.body.appendChild(cv);
        pl = { p: new Float32Array(n), cv, x: NaN, y: NaN, w: 0, dirty: false, sh: null };
        piles.set(el, pl);
      }
      if (!pl.sh || Math.abs(r.width - pl.w) >= 0.5) pl.sh = shape(el, r.width, r.height, n);
      return pl;
    };
    // Put a pile's canvas on the top edge of its element, in page coordinates (only when that moves, never on scroll).
    const place = (pl, r) => {
      const x = r.left + window.scrollX, y = r.top + window.scrollY - H + 1;
      if (Math.abs(x - pl.x) < 0.5 && Math.abs(y - pl.y) < 0.5 && Math.abs(r.width - pl.w) < 0.5) return;
      if (Math.abs(r.width - pl.w) >= 0.5) { const CH = H + pl.sh.depth; pl.cv.width = Math.round(r.width * dpr); pl.cv.height = Math.round(CH * dpr); pl.cv.style.width = r.width + "px"; pl.cv.style.height = CH + "px"; pl.w = r.width; pl.dirty = true; }
      pl.cv.style.transform = `translate(${x}px,${y}px)`; pl.x = x; pl.y = y;
    };
    const paint = (pl) => {
      const g = pl.cv.getContext("2d"), p = pl.p, W = pl.w;
      const { off, cap, inset, dx, depth } = pl.sh;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H + depth);
      // only the stretch of the top edge that can hold snow, following its curve
      let a = -1, z = -1; for (let i = 0; i < p.length; i++) if (cap[i] > 0) { if (a < 0) a = i; z = i; }
      if (a < 0) { pl.dirty = false; return; }
      const X = i => inset + i * dx, B = i => H - 1 + off[i];
      g.beginPath(); g.moveTo(X(a), B(a));
      for (let i = a; i <= z; i++) {
        const x = X(i), y = B(i) - p[i];
        if (i === a) g.lineTo(x, y); else { const px = X(i - 1), py = B(i - 1) - p[i - 1]; g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); }
      }
      g.lineTo(X(z), B(z));
      for (let i = z - 1; i >= a; i--) g.lineTo(X(i), B(i));
      g.closePath();
      g.shadowColor = "rgba(0,0,0,.18)"; g.shadowBlur = 3; g.shadowOffsetY = 1;
      g.fillStyle = "rgba(255,255,255,.96)"; g.fill();
      pl.dirty = false;
    };
    const step = (t) => {
      raf = requestAnimationFrame(step);
      if (t - last < 30) return; // about 30 frames a second is plenty for falling snow
      last = t;
      ctx.clearRect(0, 0, w, h);
      // where the boxes are right now (only those on screen)
      const boxes = [];
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > h || r.width < 30 || r.height < 18) continue;
        if (hidden(el)) { const old = piles.get(el); if (old) old.cv.style.visibility = "hidden"; continue; }
        const pl = pileOf(el, r);
        pl.cv.style.visibility = "";
        place(pl, r);
        boxes.push({ r, pl });
      }
      // the flakes
      ctx.fillStyle = "#fff";
      for (let k = 0; k < flakes.length; k++) {
        const f = flakes[k];
        f.ph += 0.02; f.x += Math.sin(f.ph) * 0.35; f.y += f.vy;
        let landed = false;
        for (const b of boxes) {
          const { r, pl } = b, p = pl.p;
          const { off, cap, inset, dx } = pl.sh;
          const i = Math.round((f.x - r.left - inset) / dx);
          if (i < 0 || i >= p.length || cap[i] <= 0) continue;
          const surface = r.top + off[i] + 1 - p[i];
          if (f.y >= surface - 1 && f.y <= surface + f.vy + 2) {
            const add = 0.9 + f.r * 0.45;
            for (let d = -3; d <= 3; d++) { const j = i + d; if (j >= 0 && j < p.length) p[j] = Math.max(0, Math.min(cap[j], p[j] + add * Math.exp(-d * d / 3))); }
            pl.dirty = true; landed = true; break;
          }
        }
        if (landed || f.y > h + 10) { flakes[k] = flake(true); continue; }
        ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const b of boxes) if (b.pl.dirty) paint(b.pl);
    };
    raf = requestAnimationFrame(step);
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(step); };
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelAnimationFrame(raf); mo.disconnect(); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis); for (const [, pl] of piles) pl.cv.remove(); piles.clear(); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 15 }} />;
}
