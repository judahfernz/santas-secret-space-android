"use client";
// In-app journeys (22 Dec 2026): what people do inside the app, so the super organizer can see where they get stuck.
// Screens (page + tab) and time on them, button taps (the label only, never typed text), errors shown, rage taps, how
// fast server calls and pages are, and crashes. Sent in small batches, quietly. Honours "Do not track" and Global
// Privacy Control. See lib/journeys.js; the report is in Organizer panel → Journeys.
import { useEffect } from "react";

const APP = /^\/(g|c|groups|planner|profile|go|signin)(\/|$)/;
const get = (s, k) => { try { return s.getItem(k); } catch { return null; } };
const set = (s, k, v) => { try { s.setItem(k, v); } catch {} };
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join("");
function ids() {
  let v = get(localStorage, "ss-vid"); if (!v) { v = rid(); set(localStorage, "ss-vid", v); }
  let s = get(sessionStorage, "ss-sid"); const last = +get(sessionStorage, "ss-sat") || 0;
  if (!s || Date.now() - last > 30 * 60e3) { s = rid(); set(sessionStorage, "ss-sid", s); }
  set(sessionStorage, "ss-sat", String(Date.now()));
  return { v, s };
}
const here = () => location.pathname + (location.hash && /^#[a-z]{2,12}$/.test(location.hash) ? location.hash : "");
const label = el => {
  const anon = el.closest("[data-track-anon], .pt-pick, .faces-wall, .g-members, .pt-people, .st-bar, .pt-scores");
  const raw = el.getAttribute("data-track") || el.getAttribute("aria-label") || el.getAttribute("title") || (el.tagName === "INPUT" ? el.type : el.textContent) || "";
  const t = String(raw).replace(/\s+/g, " ").trim().slice(0, 40);
  return anon && !el.getAttribute("data-track") ? "a person" : t || el.tagName.toLowerCase();
};

let started = false;
export default function Journeys() {
  useEffect(() => {
    if (started || typeof window === "undefined") return;
    if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl) return;
    started = true;
    const q = [], api = {};
    const push = e => { if (!APP.test(location.pathname)) return; q.push({ t: Date.now(), p: here(), ...e }); if (q.length >= 40) flush(); };
    const flush = beacon => {
      // Server-call timings go as one summary per route: c calls, a average ms, x slowest ms, er errors.
      for (const [n, a] of Object.entries(api)) { q.push({ k: "api", t: Date.now(), p: a.p, n, c: a.n, a: Math.round(a.sum / a.n), x: a.max, er: a.err }); delete api[n]; }
      if (!q.length) return;
      const { v, s } = ids();
      const body = JSON.stringify({ v, s, e: q.splice(0, 60) });
      try {
        if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "text/plain" }));
        else fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "text/plain" } }).catch(() => {});
      } catch {}
    };

    // Screens: the page plus the tab (#games). Checked often, so tab switches and pop-ups are caught too.
    let cur = "", since = Date.now(), soon = 0;
    const look = () => {
      const h = here();
      if (h === cur) return;
      if (cur) q.push({ k: "leave", t: Date.now(), p: cur, ms: Date.now() - since });
      cur = h; since = Date.now(); push({ k: "screen" });
      clearTimeout(soon); soon = setTimeout(() => flush(false), 2500);   // send soon after each new screen, in case the visit ends abruptly
    };
    look(); const tick = setInterval(look, 700);
    // Also catch tab and page changes the moment they happen.
    const hp = history.pushState, hr = history.replaceState;
    history.pushState = function () { const r = hp.apply(this, arguments); setTimeout(look, 0); return r; };
    history.replaceState = function () { const r = hr.apply(this, arguments); setTimeout(look, 0); return r; };
    window.addEventListener("popstate", look); window.addEventListener("hashchange", look);

    // Taps, and rage taps (the same spot three times inside a second: it probably didn't respond).
    const recent = new Map();
    const onClick = ev => {
      const el = ev.target && ev.target.closest && ev.target.closest("button, a, [role=button], summary, input[type=checkbox], input[type=radio]");
      if (!el) return;
      const n = label(el); push({ k: "tap", n });
      const key = here() + "|" + n, now = Date.now(), list = (recent.get(key) || []).filter(x => now - x < 1000);
      list.push(now); recent.set(key, list);
      if (list.length === 3) push({ k: "rage", n });
    };
    document.addEventListener("click", onClick, true);

    // Server calls: how long they take (summed per route) and any error the person is shown.
    const orig = window.fetch;
    if (!orig.__ssj) {
      const wrapped = async (input, init) => {
        const url = typeof input === "string" ? input : input && input.url || "";
        const mine = /^(\/|https?:\/\/[^/]*santassecret|https?:\/\/localhost)/.test(url) && url.includes("/api/") && !/\/api\/(track|t)(\?|$)/.test(url);
        const t0 = performance.now();
        try {
          const r = await orig(input, init);
          if (mine) {
            const n = url.split("?")[0].replace(/^https?:\/\/[^/]+/, ""), ms = Math.round(performance.now() - t0);
            const a = api[n] || (api[n] = { n: 0, sum: 0, max: 0, err: 0, p: here() });
            a.n++; a.sum += ms; a.max = Math.max(a.max, ms); if (!r.ok) a.err++;
            if (!r.ok && r.status !== 401) r.clone().json().then(j => push({ k: "error", n, m: (j && j.error) || `Error ${r.status}`, st: r.status })).catch(() => push({ k: "error", n, m: `Error ${r.status}`, st: r.status }));
          }
          return r;
        } catch (e) {
          if (mine) push({ k: "error", n: url.split("?")[0], m: "No connection", st: 0 });
          throw e;
        }
      };
      wrapped.__ssj = true; window.fetch = wrapped;
    }

    // How fast this page loaded.
    const perf = () => {
      const n = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (n && n.loadEventEnd) push({ k: "perf", f: Math.round(n.responseStart), l: Math.round(n.loadEventEnd) });
    };
    if (document.readyState === "complete") setTimeout(perf, 0); else window.addEventListener("load", () => setTimeout(perf, 0), { once: true });

    // Crashes.
    const onErr = e => push({ k: "crash", n: "error", m: (e && (e.message || (e.reason && e.reason.message))) || "Unknown error" });
    window.addEventListener("error", onErr); window.addEventListener("unhandledrejection", onErr);

    const every = setInterval(() => flush(false), 10000);
    const bye = () => { if (cur) { q.push({ k: "leave", t: Date.now(), p: cur, ms: Date.now() - since }); since = Date.now(); } flush(true); };
    const vis = () => { if (document.visibilityState === "hidden") bye(); };
    document.addEventListener("visibilitychange", vis); window.addEventListener("pagehide", bye);
    return () => { clearInterval(tick); clearInterval(every); document.removeEventListener("click", onClick, true); };
  }, []);
  return null;
}
