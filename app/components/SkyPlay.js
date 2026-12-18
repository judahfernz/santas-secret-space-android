"use client";
// Things to tap in the night sky of the big headers (classic look):
// the cottage turns its lights on and puffs smoke, a bauble or the star rings like a bell,
// the little tree twinkles, the moon sends the sleigh across, and a finger or mouse leaves sparkles.
import { useEffect } from "react";
import { bell, calm, giftBurst } from "./delight";

function sparkle(scene, x, y, big) {
  const r = scene.getBoundingClientRect();
  const s = document.createElement("i");
  s.className = "sk-spark" + (big ? " big" : "");
  s.style.left = x - r.left + "px"; s.style.top = y - r.top + "px";
  scene.appendChild(s);
  setTimeout(() => s.remove(), 900);
}
function pulse(el, cls, ms) { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }

export default function SkyPlay() {
  useEffect(() => {
    if (window.__skyPlay) return; window.__skyPlay = true;
    let last = 0;
    const move = e => {
      if (calm() || e.pointerType !== "mouse") return;
      const scene = e.target.closest && e.target.closest(".scene");
      if (!scene || scene.classList.contains("slim")) return;
      const now = performance.now(); if (now - last < 45) return; last = now;
      sparkle(scene, e.clientX, e.clientY, false);
    };
    const tap = e => {
      const t = e.target; if (!t || !t.closest) return;
      const scene = t.closest(".scene"); if (!scene) return;
      const cottage = t.closest(".sky-cottage"), orn = t.closest(".sky-orn"), moon = t.closest(".sky-moon"), tree = t.closest(".sky-tree");
      if (cottage) { cottage.classList.toggle("lit"); pulse(cottage, "puff", 2600); bell(0.75); return; }
      if (orn) { pulse(orn, "ring", 1200); bell(orn.dataset.pitch ? Number(orn.dataset.pitch) : 1); return; }
      if (tree) { pulse(tree, "twinkle", 1600); bell(1.25); return; }
      if (moon) {
        const s = scene.querySelector(".sleigh-fly");
        if (s && !calm()) { pulse(s, "dash", 5200); }
        bell(0.9); return;
      }
      if (t.closest("a,button,input,textarea,select,label,.card,.find-card,.hw,.hero-demo,.dd")) return;
      if (!calm()) { for (let i = 0; i < 6; i++) setTimeout(() => sparkle(scene, e.clientX + (Math.random() - .5) * 40, e.clientY + (Math.random() - .5) * 40, true), i * 40); }
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("click", tap);
    return () => { window.__skyPlay = false; document.removeEventListener("pointermove", move); document.removeEventListener("click", tap); };
  }, []);
  return null;
}
