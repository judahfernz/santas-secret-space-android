"use client";
import { useEffect, useRef, useState } from "react";
import "./install-guide.css";

// "Santa, one tap away" (redesigned 13 Dec 2026): a phone on the left whose home screen shows our icon and a
// "names are drawn" notification; on the right one choice per phone, picked for the visitor's own device.
// Android: the browser's own install offer when there is one, else the Android app download (/android).
// iPhone: three picture steps in Safari. Hidden once the app is installed or opened from the home screen.
const SHARE = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5L12 3l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 11H6a1 1 0 00-1 1v8a1 1 0 001 1h12a1 1 0 001-1v-8a1 1 0 00-1-1h-2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
const PLUS = <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>;
const TICK = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const DOTS = <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="19" r="2" fill="currentColor"/></svg>;
const INSTALL = <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M12 7.5v6M9.5 11l2.5 2.5 2.5-2.5M8 20.5h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;

function Steps({ items }) {
  return <ol className="ig-steps">{items.map(([icon, words], i) => <li key={i}><span className="ig-step-icon">{icon}</span><span className="ig-step-words">{words}</span></li>)}</ol>;
}

export default function InstallGuide() {
  const [os, setOs] = useState("android");
  const [hidden, setHidden] = useState(false);
  const [bip, setBip] = useState(null);
  const [seen, setSeen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone) { setHidden(true); return; }
    const ua = navigator.userAgent || "";
    setOs(/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /android/i.test(ua) ? "android" : "desktop");
    if (window.__ssBip) setBip(window.__ssBip);
    const onBip = () => window.__ssBip && setBip(window.__ssBip);
    const onInstalled = () => setHidden(true);
    window.addEventListener("ss-bip", onBip);
    window.addEventListener("appinstalled", onInstalled);
    const el = ref.current;
    const io = el && new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io && io.observe(el);
    return () => { window.removeEventListener("ss-bip", onBip); window.removeEventListener("appinstalled", onInstalled); io && io.disconnect(); };
  }, []);

  if (hidden) return null;
  const install = async () => {
    if (!bip) return;
    bip.prompt();
    await bip.userChoice.catch(() => null);
    window.__ssBip = null; setBip(null);
  };

  return (
    <section className={"ig" + (seen ? " seen" : "")} id="install" aria-labelledby="ig-title" ref={ref}>
      <div className="ig-phone" aria-hidden="true">
        <div className="ig-screen">
          <div className="ig-note-pop"><img src="/icon/192" alt="" /><span><b>Santa's Secret Space</b>Names are drawn! Tap to see who you got.</span></div>
          <div className="ig-grid">
            {Array.from({ length: 11 }, (_, i) => <i key={i} />)}
            <span className="ig-ours"><img src="/icon/192" alt="" /><small>Santa</small></span>
          </div>
        </div>
      </div>

      <div className="ig-body">
        <h2 id="ig-title">Santa, one tap away</h2>
        <p className="ig-lede">Put it on your home screen and get a ping when names are drawn or your Santa writes. No app store.</p>

        <div className="ig-tabs" role="tablist" aria-label="Your phone">
          {[["android", "Android"], ["ios", "iPhone"], ["desktop", "Computer"]].map(([k, label]) =>
            <button key={k} type="button" role="tab" aria-selected={os === k} className={os === k ? "on" : ""} onClick={() => setOs(k)}>{label}</button>)}
        </div>

        <div className="ig-panel" role="tabpanel">
          {os === "android" && <>
            {bip
              ? <button type="button" className="btn gold ig-go" onClick={install} data-track="install-native">Install the app</button>
              : <a className="btn gold ig-go" href="/android?from=home" download data-track="install-apk">Download the Android app</a>}
            <p className="ig-small">{bip ? "One tap, about 1 MB." : "About 1 MB. Open the file, then tap Install."}</p>
            <details className="ig-alt"><summary>Or add it from Chrome</summary>
              <Steps items={[[DOTS, <>Tap <b>⋮</b> in Chrome</>], [PLUS, <><b>Add to Home screen</b></>], [TICK, <>Tap <b>Install</b></>]]} />
            </details>
          </>}
          {os === "ios" && <>
            <Steps items={[[SHARE, <>Tap <b>Share</b> in Safari</>], [PLUS, <><b>Add to Home Screen</b></>], [TICK, <>Tap <b>Add</b></>]]} />
            <p className="ig-small">Then open it from the new icon once to turn on notifications.</p>
          </>}
          {os === "desktop" && <>
            <Steps items={[[INSTALL, <>Click <b>install</b> in the address bar</>], [TICK, <>Click <b>Install</b></>]]} />
            <p className="ig-small">Works in Chrome and Edge. On a phone, open santassecret.space and come back here.</p>
          </>}
        </div>
        <p className="ig-foot">Opened from WhatsApp or Instagram? Open it in Chrome or Safari first.</p>
      </div>
    </section>
  );
}
