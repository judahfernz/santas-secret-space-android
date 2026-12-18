"use client";
import { useEffect } from "react";
import { currentLang, langChoice, phoneLang } from "@/lib/lang";
import { prepare, tr as trCore } from "@/lib/i18n/core";

// Shows the site in the person's language (see lib/lang.js). Pages are written in English; once a page has drawn, every piece of interface text
// (and placeholders, labels and tooltips) is swapped for its translation, and anything
// drawn later is swapped as it appears. What people write themselves (names, chats, wishes, answers) is left alone:
// only text that exactly matches the site's own wording is changed.
// Norwegian uses the hand-checked dictionary (lib/i18n nb1 to nb6.json). Every other language uses the dictionary Claude
// translated (/api/i18n), kept on this device so the next visit is instant, and refreshed in the background.
// The dictionary is only downloaded when the language isn't English.

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "NOSCRIPT", "svg", "SVG"]);
const ATTRS = ["placeholder", "aria-label", "title", "alt"];
// Text people wrote themselves, kept exactly as written.
const OWN = ".th-b, .wish .t, .wish .d, .notranslate, [translate=no], .td-answers p, .td-story p, .rl-name";

let dict = null;                 // { exact: Map, tpl: [{ re, out, key }] }
const tr = t => trCore(t, dict);
const norm = s => s.replace(/\s+/g, " ").trim();
// For code that builds text outside the page (share messages, confirm boxes): in the site's language.
export function T(text) {
  if (currentLang() === "en" || !dict || !text) return text;
  return tr(text) || text;
}

// Called when the signed-in session arrives: the account's language choice follows the person to every device,
// and the server learns which language this phone uses (for emails and notifications).
let synced = false;
export function syncLang(s) {
  if (synced || !s || !s.signedIn || typeof window === "undefined") return;
  synced = true;
  const dev = langChoice(), acc = s.langChoice || "auto", phone = phoneLang();
  if (acc !== "auto" && acc !== dev) {
    try { localStorage.setItem("ss-lang", acc); } catch {}
    if (acc !== currentLang()) { window.location.reload(); return; }
  }
  // Signed in and set to Automatic: the page follows the phone, never a leftover hint from a Norwegian link.
  const noPage = location.pathname === "/no" || location.pathname.startsWith("/no/");
  if (acc === "auto" && dev === "auto" && currentLang() !== phone && !noPage) {
    try { sessionStorage.removeItem("ss-lang-hint"); localStorage.removeItem("ss-lang-hint"); } catch {}
    window.location.reload(); return;
  }
  const choice = acc === "auto" && dev !== "auto" ? dev : undefined;
  if (choice || s.langAuto !== phone) {
    fetch("/api/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ detected: phone, ...(choice ? { choice } : {}) }) }).catch(() => {});
  }
}

const done = new WeakMap();      // text node → the translation we put there, so our own change isn't translated again
function doText(n) {
  const v = n.nodeValue;
  if (!v || done.get(n) === v) return;
  const p = n.parentElement;
  if (!p || SKIP_TAGS.has(p.tagName) || p.isContentEditable || (p.closest && p.closest(OWN))) return;
  const t = tr(v);
  if (t == null || t === norm(v)) return;
  const lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0];
  const nv = lead + t + trail;
  done.set(n, nv);
  n.nodeValue = nv;
}
function doEl(el) {
  if (SKIP_TAGS.has(el.tagName) && el.tagName !== "TEXTAREA") return;
  for (const a of ATTRS) {
    const v = el.getAttribute && el.getAttribute(a);
    if (!v || el.dataset["tr" + a.replace(/-/g, "")] === v) continue;
    if (el.closest && el.closest(OWN) && a !== "aria-label") continue;
    const t = tr(v);
    if (t && t !== v) { el.dataset["tr" + a.replace(/-/g, "")] = t; el.setAttribute(a, t); }
  }
  if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type) && el.value) { const t = tr(el.value); if (t) el.value = t; }
}
function walk(root) {
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1 || SKIP_TAGS.has(root.tagName)) return;
  doEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: x => (x.nodeType === 1 && SKIP_TAGS.has(x.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
  });
  let x; while ((x = w.nextNode())) { if (x.nodeType === 3) doText(x); else doEl(x); }
  if (root.querySelectorAll) for (const t of root.querySelectorAll("textarea")) doEl(t);
}
function doTitle() {
  const t = tr(document.title);
  if (t) document.title = t;
  else {
    // "Page · Santa’s Secret Space"
    const [a, ...rest] = document.title.split(" · ");
    const ta = rest.length ? tr(a) : null;
    if (ta) document.title = [ta, ...rest].join(" · ");
  }
}

// A Claude-translated language: from this device first (instant), then fresh from the server when it's over an hour old
// or was still incomplete. A fresher copy is used on the next page.
async function autoDict(lang) {
  const key = "ss-dict-" + lang;
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem(key) || "null"); } catch {}
  const fetchNew = () => fetch(`/api/i18n?lang=${lang}`).then(r => r.json()).then(j => {
    const raw = { exact: j.exact || {}, tpl: j.tpl || [] };
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), n: j.n || 0, raw })); } catch {}
    return raw;
  });
  if (kept && kept.raw) {
    if (Date.now() - (kept.at || 0) > 3600000 || (kept.n || 0) < 2500) fetchNew().catch(() => {});
    return kept.raw;
  }
  return fetchNew();
}

export default function Translator() {
  useEffect(() => {
    const d = document.documentElement;
    // Tell the server which language this phone uses, so emails and notifications match (only when signed in; quietly).
    const report = () => { try {
      const k = [phoneLang(), currentLang(), langChoice(), new Date().toDateString()].join("|");
      if (localStorage.getItem("ss-lang-rep") === k) return;
      localStorage.setItem("ss-lang-rep", k);
      fetch("/api/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ detected: phoneLang(), shown: currentLang(), choice: langChoice() }), keepalive: true }).catch(() => {}); } catch {} };
    const t0 = setTimeout(report, 4000);
    const lang = currentLang();
    if (lang === "en") { d.classList.remove("ss-tr"); return () => clearTimeout(t0); }
    let mo, stop = false, started = false;
    const load = lang === "nb"
      // The Norwegian dictionary comes in six parts (see lib/i18n/index.js), loaded together.
      ? Promise.all([import("@/lib/i18n/nb1.json"), import("@/lib/i18n/nb2.json"), import("@/lib/i18n/nb3.json"), import("@/lib/i18n/nb4.json"), import("@/lib/i18n/nb5.json"), import("@/lib/i18n/nb6.json")])
          .then(ms => { const parts = ms.map(m => m.default || m); return { exact: Object.assign({}, ...parts.map(p => p.exact || {})), tpl: parts.flatMap(p => p.tpl || []) }; })
      : autoDict(lang);
    load.then(raw => {
      if (stop) return;
      start(raw);
    }).catch(e => { console.error("translator", e); d.classList.remove("ss-tr"); });
    function start(raw) {
      if (started) return;
      started = true;
      dict = prepare(raw);
      walk(document.body); doTitle();
      d.classList.remove("ss-tr");
      mo = new MutationObserver(list => {
        for (const r of list) {
          if (r.type === "characterData") doText(r.target);
          else if (r.type === "attributes") doEl(r.target);
          else for (const n of r.addedNodes) walk(n);
        }
      });
      mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      const tt = document.querySelector("title");
      if (tt) new MutationObserver(doTitle).observe(tt, { childList: true });
      // Browser boxes built in code.
      const c0 = window.confirm.bind(window), a0 = window.alert.bind(window);
      window.confirm = m => c0(T(m)); window.alert = m => a0(T(m));
    }
    return () => { stop = true; clearTimeout(t0); if (mo) mo.disconnect(); };
  }, []);
  return null;
}
