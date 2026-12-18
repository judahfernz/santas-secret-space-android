"use client";
// Site-wide touches that need a little script (the rest live in app/motion.css):
// - December: Santa hats on everyone's initials (html.dec), from 1 to 26 December.
// - Revealing your person: the present on the gift tag opens (a short Higgsfield clip) before your person appears.
// - Gift confetti when someone taps a button that finishes something big (marked data-burst).
// - An invite from the home page's snow globe (/c/<slug>?for=Name): a welcome with the family's globe and the
//   person's window lit, once per Secret Santa, then straight to the join form (their name is already filled in).
import { useEffect } from "react";
import { giftBurst, burstFrom, calm } from "./delight";

function playOpening(fromEl) {
  if (calm() || document.querySelector(".dl-open")) return;
  const wrap = document.createElement("div");
  wrap.className = "dl-open";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = '<video muted playsinline preload="auto" src="/art/gift-open.mp4"></video><button type="button">Skip</button>';
  document.body.appendChild(wrap);
  const v = wrap.querySelector("video");
  let done = false;
  const end = () => {
    if (done) return; done = true;
    giftBurst(window.innerWidth / 2, window.innerHeight * 0.45, 26);
    wrap.classList.add("out");
    setTimeout(() => wrap.remove(), 450);
  };
  wrap.querySelector("button").addEventListener("click", end);
  v.playbackRate = 1.35;
  v.addEventListener("ended", end);
  v.addEventListener("error", end);
  v.play().catch(end);
  setTimeout(end, 6000);
  requestAnimationFrame(() => wrap.classList.add("in"));
}

function welcome() {
  const m = window.location.pathname.match(/^(?:\/no)?\/c\/([^/]+)/);
  const who = new URLSearchParams(window.location.search).get("for");
  if (!m || !who) return;
  const key = "ss-welcome-" + m[1];
  try { if (localStorage.getItem(key)) return; } catch { return; }
  setTimeout(() => {
    const join = document.getElementById("nm");
    if (!join) return; // already in, or not a join page
    try { localStorage.setItem(key, "1"); } catch {}
    const h1 = document.querySelector(".scene h1");
    const group = (h1 && h1.textContent.trim()) || "your family";
    const name = String(who).slice(0, 30);
    const wrap = document.createElement("div");
    wrap.className = "dl-welcome";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-label", "You're invited");
    wrap.innerHTML = '<div class="dl-w-card"><div class="dl-w-globe"><img src="/art/globe.webp" alt=""><span class="sg-win" style="left:46%;top:46.6%"></span><span class="dl-w-plaque"></span></div><h2></h2><p></p><button type="button" class="btn gold">Join now</button></div>';
    wrap.querySelector(".dl-w-plaque").textContent = group;
    wrap.querySelector("h2").textContent = name + ", your window is lit";
    wrap.querySelector("p").textContent = "You're invited to " + group + ". Join in one step, and when names are drawn you'll get your own gift tag. Only you will ever see who's on it.";
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("in"));
    const close = () => { wrap.classList.remove("in"); setTimeout(() => wrap.remove(), 300); join.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => join.focus(), 400); };
    wrap.querySelector("button").addEventListener("click", close);
    wrap.addEventListener("click", e => { if (e.target === wrap) close(); });
  }, 900);
}

export default function Delights() {
  useEffect(() => {
    const d = new Date();
    if (d.getMonth() === 11 && d.getDate() <= 26) document.documentElement.classList.add("dec");
    welcome();
    const onClick = e => {
      const t = e.target;
      if (!t || !t.closest) return;
      // The gift tag (or its "Reveal my person" button) on a Secret Santa's home.
      if (t.closest(".stage .tagcard") || t.closest(".stage > .btn.gold")) { playOpening(); return; }
      const b = t.closest("[data-burst]");
      if (b) burstFrom(b);
    };
    const onKey = e => { if ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest(".stage .tagcard")) playOpening(); };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("click", onClick, true); document.removeEventListener("keydown", onKey, true); };
  }, []);
  return null;
}
