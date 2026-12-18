"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// Counts visits to the site for the super organizer's Traffic page. No cookies: a random id in this browser
// (ss-vid), one per visit (ss-sid, renewed after 30 quiet minutes), and where the visitor first came from (ss-ft).
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join("");
const get = (s, k) => { try { return s.getItem(k); } catch { return null; } };
const set = (s, k, v) => { try { s.setItem(k, v); } catch {} };

function ids() {
  let fresh = false;
  let v = get(localStorage, "ss-vid");
  if (!v) { v = rid(); set(localStorage, "ss-vid", v); fresh = true; }
  let s = get(sessionStorage, "ss-sid");
  const last = +get(sessionStorage, "ss-sat") || 0;
  if (!s || Date.now() - last > 30 * 60e3) { s = rid(); set(sessionStorage, "ss-sid", s); set(sessionStorage, "ss-ref", document.referrer || ""); }
  set(sessionStorage, "ss-sat", String(Date.now()));
  return { v, s, fresh };
}
const send = (body, beacon) => {
  const data = JSON.stringify(body);
  if (beacon && navigator.sendBeacon) { navigator.sendBeacon("/api/t", new Blob([data], { type: "text/plain" })); return Promise.resolve(null); }
  return fetch("/api/t", { method: "POST", body: data, keepalive: true, headers: { "content-type": "text/plain" } }).then(r => r.status === 200 ? r.json() : null).catch(() => null);
};
export function track(name) {
  try { const { v, s } = ids(); send({ k: "click", v, s, n: name, p: location.pathname }, true); } catch {}
}

export default function Track() {
  const pathname = usePathname();
  const started = useRef(0);
  const lastPath = useRef("");

  useEffect(() => {
    if (!pathname) return;
    try {
      // Moving to another page inside the site: send the time spent on the one before.
      if (started.current && lastPath.current && lastPath.current !== pathname) {
        const { v, s } = ids(); send({ k: "leave", v, s, p: lastPath.current, ms: Date.now() - started.current }, true);
      }
    } catch {}
    started.current = 0; lastPath.current = "";
    if (pathname.startsWith("/organizer")) return;
    try {
      const { v, s, fresh } = ids();
      // Only the first page of a visit carries the referrer; later pages in the visit are internal.
      const firstOfVisit = get(sessionStorage, "ss-seen") !== s;
      if (firstOfVisit) set(sessionStorage, "ss-seen", s);
      const q = new URLSearchParams(location.search);
      const u = {}; ["source", "medium", "campaign", "term", "content"].forEach(k => { const x = q.get("utm_" + k); if (x) u[k] = x; });
      let ft = null; try { ft = JSON.parse(get(localStorage, "ss-ft") || "null"); } catch {}
      send({ k: "view", v, s, n: fresh, p: pathname, t: document.title, r: firstOfVisit ? (get(sessionStorage, "ss-ref") || "") : "", u: firstOfVisit ? u : {},
        f: ft, l: navigator.language || "", w: screen.width }).then(r => { if (r && !ft) set(localStorage, "ss-ft", JSON.stringify(r)); });
      lastPath.current = pathname;
      started.current = Date.now();
    } catch {}
  }, [pathname]);

  useEffect(() => {
    const leave = () => {
      if (document.visibilityState !== "hidden" || !started.current || !lastPath.current) return;
      try { const { v, s } = ids(); send({ k: "leave", v, s, p: lastPath.current, ms: Date.now() - started.current }, true); } catch {}
      started.current = 0;
    };
    const back = () => { if (document.visibilityState === "visible" && !started.current) started.current = Date.now(); };
    document.addEventListener("visibilitychange", leave);
    document.addEventListener("visibilitychange", back);
    // Clicks on anything marked data-track="name" (the landing page's buttons, blog calls to action).
    const click = e => { const el = e.target.closest && e.target.closest("[data-track]"); if (el) track(el.getAttribute("data-track")); };
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("visibilitychange", leave); document.removeEventListener("visibilitychange", back); document.removeEventListener("click", click, true); };
  }, []);
  return null;
}
