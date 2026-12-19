"use client";
import { useEffect, useRef, useState } from "react";
import "./install-prompt.css";

// The "Get the app" pop-up. It opens by itself a few seconds after anyone opens the site in a browser
// (not in the installed app). Browsers only show their own install dialog after a tap, so this pop-up
// is the tap: on Android and desktop Chrome/Edge, "Install app" opens the browser's real install dialog.
// iPhone has no install dialog, so it shows the two Safari steps. Inside WhatsApp, Instagram and other
// in-app browsers it offers to open the page in Chrome (Android) or explains how (iPhone).
// "Not now" hides it for a day; once installed it never shows again on that phone.
const SNOOZE_KEY = "ss-install-snooze", DONE_KEY = "ss-installed", SEEN_KEY = "ss-install-seen";
const SNOOZE_MS = 24 * 3600e3;
// 11 Dec 2026: also not on gift lists and guides; people arriving from Instagram came for the gifts, not the app.
const SKIP = /^\/(signin|how|api|offline|gifts|blog|no\/blog|5-gifts|desk-gifts)/;

const store = {
  get: (k, s = localStorage) => { try { return s.getItem(k); } catch { return null; } },
  set: (k, v, s = localStorage) => { try { s.setItem(k, v); } catch {} }
};
const log = (event, platform) => {
  try { fetch("/api/install", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, platform, path: location.pathname }), keepalive: true }).catch(() => {}); } catch {}
};

function platformOf() {
  const ua = navigator.userAgent || "";
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Snapchat|Twitter|LinkedInApp|; wv\)/i.test(ua) || (ios && !/safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua));
  const iosOther = ios && /crios|fxios|edgios/i.test(ua); // Chrome/Firefox on iPhone: Add to Home Screen is in their Share menu too (iOS 16.4+)
  return { ios, android, inApp, iosOther, desktop: !ios && !android };
}

export default function InstallPrompt() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState(null);   // "native" | "ios" | "android-steps" | "inapp-android" | "inapp-ios"
  const [busy, setBusy] = useState(false);
  const plat = useRef(null);

  useEffect(() => {
    // Never on a watch screen (19 Dec 2026): it's often a TV or a cast, and the pop-up covered the cast button.
    if (new URLSearchParams(window.location.search).get("watch") === "1") return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone) { store.set(DONE_KEY, "1"); return; }
    if (store.get(DONE_KEY) || SKIP.test(location.pathname)) return;
    const snooze = Number(store.get(SNOOZE_KEY) || 0);
    if (snooze && Date.now() - snooze < SNOOZE_MS) return;
    if (store.get(SEEN_KEY, sessionStorage)) return;   // at most once per visit
    const p = plat.current = platformOf();

    const onInstalled = () => { store.set(DONE_KEY, "1"); setOpen(false); log("installed", name(p)); };
    window.addEventListener("appinstalled", onInstalled);

    let timer, tries = 0;
    const decide = () => {
      // Don't cover someone mid-typing (a sign-in code, a wish): wait until they stop.
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && tries++ < 20) { timer = setTimeout(decide, 3000); return; }
      if (document.querySelector("[role=dialog][aria-modal=true]") && tries++ < 20) { timer = setTimeout(decide, 3000); return; }
      const k = window.__ssBip ? "native"
        : p.inApp ? (p.android ? "inapp-android" : p.ios ? "inapp-ios" : null)
        : p.ios ? "ios"
        : p.android ? "android-steps"
        : null;                                         // desktop without an install option: don't nag
      if (!k) return;
      setKind(k); setOpen(true);
      store.set(SEEN_KEY, "1", sessionStorage);
      log("shown:" + k, name(p));
    };
    // Give the browser a moment to say the site can be installed (it fires the event shortly after load).
    timer = setTimeout(decide, 3500);
    const onBip = () => { if (!open && !store.get(SEEN_KEY, sessionStorage)) { clearTimeout(timer); timer = setTimeout(decide, 1500); } };
    window.addEventListener("ss-bip", onBip);
    return () => { clearTimeout(timer); window.removeEventListener("appinstalled", onInstalled); window.removeEventListener("ss-bip", onBip); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === "Escape") later(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !kind) return null;
  const p = plat.current || {};

  function later() { store.set(SNOOZE_KEY, String(Date.now())); setOpen(false); log("dismissed:" + kind, name(p)); }
  async function install() {
    const ev = window.__ssBip;
    if (!ev) { setKind(p.android ? "android-steps" : "ios"); return; }
    setBusy(true); log("tapped", name(p));
    try {
      ev.prompt();
      const r = await ev.userChoice.catch(() => null);
      window.__ssBip = null;   // the browser lets each install offer be used once
      if (r && r.outcome === "accepted") { store.set(DONE_KEY, "1"); setOpen(false); log("accepted", name(p)); }
      else { store.set(SNOOZE_KEY, String(Date.now())); setOpen(false); log("declined", name(p)); }
    } finally { setBusy(false); }
  }
  function openInChrome() {
    log("open-in-chrome", name(p));
    const u = new URL(location.href);
    location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u.href)};end`;
  }

  return (
    <div className="ip-wrap" role="dialog" aria-modal="true" aria-labelledby="ip-h" onClick={later}>
      <div className="ip-card" onClick={e => e.stopPropagation()}>
        <div className="ip-ribbon" aria-hidden="true" />
        <div className="ip-head">
          <img className="ip-icon" src="/icon/192" alt="" width="64" height="64" />
          <div>
            <h2 id="ip-h">Get the Santa’s Secret Space app</h2>
            <p>Free, no app store, and it takes a few seconds.</p>
          </div>
        </div>
        <ul className="ip-perks">
          <li><span aria-hidden="true">🎁</span>Your Secret Santa, wishlist and family groups in one tap</li>
          <li><span aria-hidden="true">🔔</span>Hear the moment names are drawn, and when your Santa writes</li>
          <li><span aria-hidden="true">🎂</span>Birthday reminders for the whole family</li>
        </ul>

        {kind === "native" && <>
          <button className="btn gold wide ip-go" disabled={busy} onClick={install} autoFocus>{busy ? "Opening…" : "Install app"}</button>
          <p className="ip-small">Your phone will ask once more to confirm. The app appears on your home screen.</p>
        </>}

        {kind === "ios" && <ol className="ip-steps">
          <li>Tap the <b>Share</b> button <ShareIcon /> {p.iosOther ? "in the address bar" : "at the bottom of Safari"}.</li>
          <li>Scroll down and tap <b>Add to Home Screen</b> <span className="ip-key">＋</span>, then <b>Add</b>.</li>
        </ol>}

        {kind === "android-steps" && <ol className="ip-steps">
          <li>Tap the <b>⋮</b> menu at the top right of your browser.</li>
          <li>Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</li>
        </ol>}

        {kind === "inapp-android" && <>
          <p className="ip-note">You’re inside another app’s browser, which can’t install apps. Open this page in Chrome to install it.</p>
          <button className="btn gold wide ip-go" onClick={openInChrome} autoFocus>Open in Chrome</button>
        </>}

        {kind === "inapp-ios" && <>
          <p className="ip-note">You’re inside another app’s browser, which can’t install apps.</p>
          <ol className="ip-steps">
            <li>Tap <b>⋯</b> or the <b>compass</b> icon and choose <b>Open in Safari</b>.</li>
            <li>In Safari, tap <b>Share</b> <ShareIcon />, then <b>Add to Home Screen</b>.</li>
          </ol>
        </>}

        <button className="ip-later" onClick={later}>{kind === "native" || kind === "inapp-android" ? "Not now" : "Done, or maybe later"}</button>
        {(kind === "ios" || kind === "inapp-ios") && !p.iosOther && <span className="ip-arrow" aria-hidden="true">↓</span>}
      </div>
    </div>
  );
}

const name = p => p.inApp ? (p.android ? "android-inapp" : "ios-inapp") : p.ios ? "ios" : p.android ? "android" : "desktop";
const ShareIcon = () => <svg className="ip-share" viewBox="0 0 24 24" aria-label="Share" role="img"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M5 12v8h14v-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
