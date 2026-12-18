import { GAMES, KINDS } from "./games.js";

// Deterministic stage: window.seek(t) draws the frame for time t (seconds). Nothing moves on its own.
const $ = s => document.querySelector(s);
let G, TL, cur = -1, flakes = [];
const md = s => s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

window.setup = (id, timeline) => {
  G = GAMES[id]; TL = timeline;
  const k = KINDS[G.kind];
  $("#title").textContent = G.name; $("#title").style.fontSize = G.name.length > 15 ? "82px" : G.name.length > 11 ? "94px" : "";
  $("#tag").innerHTML = `<span>${k.label}</span><span>${G.players}</span>`;
  $("#dots").innerHTML = TL.map(() => "<i></i>").join("");
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  flakes = Array.from({ length: 70 }, () => ({ x: rnd() * 1080, y: rnd() * 1920, s: 2 + rnd() * 5, v: 30 + rnd() * 50, w: rnd() * 6.28 }));
  return beats().map(b => b.say);
};

export function beats() {
  const k = KINDS[G.kind];
  const intro = { say: G.intro || `Here's how to play ${G.name}.`, html: `
    <div class="big e a pop">${G.icon}</div>
    <div class="h a in" style="--d:.3s;font-size:64px">${G.name}</div>
    <div class="sub a in" style="--d:.6s">${G.blurb}</div>
    <div class="row a in" style="--d:.9s"><span class="chip">${G.players}</span><span class="chip">${k.label}</span></div>` };
  const outro = { say: G.outro || k.outro(G), cap: G.outroCap, html: `
    <div class="big e a pop" style="font-size:150px">${G.icon}</div>
    <div class="h a in" style="--d:.2s">Ready to play?</div>
    <div class="pathx a in" style="--d:.5s">${k.path(G).map((p, i) => (i ? "<i>›</i>" : "") + `<span>${p}</span>`).join("")}</div>
    <div class="sub a in" style="--d:.9s">santassecret.space</div>` };
  return [intro, ...G.beats, outro];
}

// Merge repeated class="" and style="" attributes inside one tag (helpers can each add their own).
const merge = html => html.replace(/<[a-z][^>]*>/gi, tag => {
  for (const at of ["class", "style"]) {
    const re = new RegExp(`\\s${at}="([^"]*)"`, "g"), vals = [...tag.matchAll(re)].map(m => m[1]);
    if (vals.length > 1) { let first = true; tag = tag.replace(re, () => first ? (first = false, ` ${at}="${vals.join(at === "class" ? " " : ";")}"`) : ""); }
  }
  return tag;
});

function show(i) {
  const b = beats()[i];
  $("#screen").innerHTML = merge(b.html);
  const len = (b.cap || b.say).replace(/\*\*/g, "").length;
  $("#cap").style.fontSize = len > 190 ? "37px" : len > 150 ? "41px" : "";
  $("#cap").innerHTML = `<div class="a fade" style="animation-duration:.35s">${md(b.cap || b.say)}</div>`;
  [...$("#dots").children].forEach((d, j) => d.className = j < i ? "done" : j === i ? "on" : "");
  const card = $("#card").getBoundingClientRect();
  // fingers, score pops and confetti declared on elements
  document.querySelectorAll("#screen [data-tap]").forEach(el => {
    for (const d of el.dataset.tap.split(",")) {
      const r = el.getBoundingClientRect(), f = document.createElement("span");
      f.className = "fin e"; f.textContent = "👆";
      f.style.cssText = `left:${r.left - card.left + r.width / 2 - 30}px;top:${r.top - card.top + r.height / 2 - 10}px;--d:${d}s`;
      $("#screen").appendChild(f);
    }
  });
  document.querySelectorAll("#screen [data-plus]").forEach(el => {
    const [txt, d, cls] = el.dataset.plus.split("@"), r = el.getBoundingClientRect(), p = document.createElement("span");
    p.className = "plus " + (cls || ""); p.textContent = txt;
    p.style.cssText = `left:${r.right - card.left - 50}px;top:${r.top - card.top - 34}px;--d:${d}s`;
    $("#screen").appendChild(p);
  });
  const cf = $("#screen [data-conf]");
  if (cf) {
    const c = document.createElement("div"); c.className = "conf";
    const cols = ["#C0283C", "#E3B95A", "#1F5A44", "#2F6F8F", "#fff"];
    c.innerHTML = Array.from({ length: 60 }, (_, j) => `<i style="left:${(j * 37) % 100}%;background:${cols[j % 5]};--d:${+cf.dataset.conf + (j % 7) * .12}s"></i>`).join("");
    $("#card").appendChild(c);
  }
}

window.seek = t => {
  let i = TL.length - 1;
  while (i > 0 && TL[i].start > t) i--;
  if (i !== cur) { document.querySelectorAll("#card > .conf").forEach(x => x.remove()); show(i); cur = i; }
  const lt = t - TL[i].start;
  for (const a of document.getAnimations()) { a.pause(); a.currentTime = Math.max(0, lt * 1000); }
  document.querySelectorAll("#screen [data-type]").forEach(el => {
    const txt = el.dataset.type, at = +(el.dataset.at || 0), dur = +(el.dataset.dur || txt.length * .07);
    const n = Math.max(0, Math.min(txt.length, Math.floor((lt - at) / dur * txt.length)));
    el.textContent = txt.slice(0, n) + (lt > at && n < txt.length ? "|" : "");
    if (!n && el.dataset.ph) el.textContent = el.dataset.ph;
  });
  document.querySelectorAll("#screen [data-set]").forEach(el => {
    // data-set="1.2:on;2.4:-on" adds (or with -, removes) a class once that time has passed
    if (el._init === undefined) el._init = el.className;
    let c = new Set(el._init.split(" ").filter(Boolean));
    for (const part of el.dataset.set.split(";")) { const [tt, n] = part.split(":"); if (lt >= +tt) n[0] === "-" ? c.delete(n.slice(1)) : c.add(n); }
    el.className = [...c].join(" ");
  });
  document.querySelectorAll("#screen [data-txt]").forEach(el => {
    // data-txt="0:5;1.5:4" shows the latest value whose time has passed
    let v = ""; for (const part of el.dataset.txt.split(";")) { const k = part.indexOf(":"); if (lt >= +part.slice(0, k)) v = part.slice(k + 1); }
    el.innerHTML = v;
  });
  document.querySelectorAll("#screen [data-timer]").forEach(el => {
    const [secs, at, speed] = el.dataset.timer.split(",").map(Number);
    const left = Math.max(0, secs - Math.max(0, lt - at) * (speed || 1));
    el.style.setProperty("--p", left / secs); el.querySelector("b").textContent = Math.ceil(left);
  });
  const cv = $("#snow"), x = cv.getContext("2d"); x.clearRect(0, 0, 1080, 1920); x.fillStyle = "rgba(255,251,243,.55)";
  for (const f of flakes) { const y = (f.y + t * f.v) % 1960 - 20, xx = f.x + Math.sin(t * .8 + f.w) * 18; x.beginPath(); x.arc(xx, y, f.s, 0, 6.29); x.fill(); }
};
