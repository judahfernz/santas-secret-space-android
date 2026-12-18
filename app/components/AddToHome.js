"use client";
import { useEffect, useState } from "react";

// "Add to home screen": installs the app where the browser allows it, otherwise shows the steps for this device.
// The shortcut opens the last Secret Santa this person visited (see /go).
export default function AddToHome({ compact }) {
  const [prompt, setPrompt] = useState(null);
  const [hidden, setHidden] = useState(true);
  const [help, setHelp] = useState(false);
  const [device, setDevice] = useState("other");

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    let installed = false; try { installed = localStorage.getItem("ss-installed") === "1"; } catch {}
    if (standalone || installed) return;
    setHidden(false);
    const ua = navigator.userAgent;
    setDevice(/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /android/i.test(ua) ? "android" : "desktop");
    // The offer is caught as the page loads (see layout.js), so it's there even if it arrived before this button.
    if (window.__ssBip) setPrompt(window.__ssBip);
    const onPrompt = e => { e.preventDefault(); setPrompt(e); };
    const onCaught = () => window.__ssBip && setPrompt(window.__ssBip);
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("ss-bip", onCaught);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("ss-bip", onCaught); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (hidden) return null;

  async function add() {
    if (prompt) {
      prompt.prompt();
      const r = await prompt.userChoice.catch(() => null);
      if (r && r.outcome === "accepted") setHidden(true);
      setPrompt(null); window.__ssBip = null;
      return;
    }
    setHelp(true);
  }

  const steps = device === "ios"
    ? <ol><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button <span aria-hidden="true">(□↑)</span> at the bottom.</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
    : device === "android"
      ? <ol><li>Tap the <b>⋮</b> menu at the top right of Chrome.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li><li>Tap <b>Add</b>.</li></ol>
      : <ol><li>In Chrome or Edge, click the <b>install</b> icon at the right end of the address bar.</li><li>Or press <b>Ctrl+D</b> (<b>⌘+D</b> on a Mac) to bookmark this page.</li></ol>;

  return (
    <>
      {compact
        ? <button className="a2h-mini" onClick={add} aria-label="Add Secret Santa to your home screen">📲 <span>Add to home screen</span></button>
        : <div className="a2h">
            <span className="a2h-icon" aria-hidden="true">📲</span>
            <div className="a2h-text"><b>Keep this one tap away</b><span>Add Secret Santa to your home screen, so you never have to hunt for the link.</span></div>
            <button className="btn gold" onClick={add}>Add to home screen</button>
          </div>}
      {help && <div className="a2h-sheet" role="dialog" aria-modal="true" aria-label="Add to home screen" onClick={() => setHelp(false)}>
        <div className="a2h-card" onClick={e => e.stopPropagation()}>
          <h2>Add to your home screen</h2>
          {steps}
          <p className="hint">The icon opens your Secret Santa directly, like an app.</p>
          <button className="btn red wide" onClick={() => setHelp(false)}>Got it</button>
        </div>
      </div>}
    </>
  );
}
