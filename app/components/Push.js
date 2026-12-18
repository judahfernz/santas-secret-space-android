"use client";
import { useEffect, useState } from "react";
import { api, Msg } from "./ui";
import "./push.css";

const toKey = b64 => { const p = "=".repeat((4 - (b64.length % 4)) % 4); const s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, c => c.charCodeAt(0)); };

// Where this device stands: "on", "off", "denied", "ios" (iPhone, not added to the home screen yet), "inapp" (WhatsApp/Instagram browser), "no".
async function checkState() {
  if (typeof window === "undefined") return "no";
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || !!navigator.standalone;
  if (/FBAN|FBAV|Instagram|Line\//i.test(ua)) return "inapp";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return ios && !standalone ? "ios" : "no";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && (await reg.pushManager.getSubscription());
    return sub && Notification.permission === "granted" ? "on" : "off";
  } catch { return "off"; }
}

export function usePush() {
  const [state, setState] = useState(null);
  useEffect(() => { checkState().then(setState); }, []);
  async function turnOn() {
    const { publicKey } = await api("/api/push");
    if (!publicKey) throw new Error("Notifications aren’t set up on this site yet.");
    const perm = await Notification.requestPermission(); // must run inside the tap
    if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); throw new Error(perm === "denied" ? "Notifications are blocked for this site. Allow them in your browser or phone settings." : "No problem. You can turn them on any time."); }
    const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register("/sw.js"));
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(publicKey) }));
    await api("/api/push", { body: { subscription: sub.toJSON() } });
    setState("on");
  }
  async function turnOff() {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) { await api("/api/push", { body: { action: "off", subscription: sub.toJSON() } }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
    setState("off");
  }
  return { state, turnOn, turnOff };
}

// The notification switch. "compact" is the nudge card used on the home screens; it hides itself once notifications are on.
export default function PushToggle({ compact, prompt, brief }) {
  const { state, turnOn, turnOff } = usePush();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!state || state === "no" || (compact && (state === "on" || state === "denied"))) return null;
  const run = async fn => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { setMsg({ text: e.message, err: true }); } setBusy(false); };
  const test = () => run(async () => { await api("/api/push", { body: { action: "test" } }); setMsg({ text: "Sent! It should pop up in a moment." }); });

  const body = state === "ios"
    ? <p className="pt-note">On iPhone, notifications work once the app is on your home screen: tap <b>Share</b>, then <b>Add to Home Screen</b>, open it from there and turn them on.</p>
    : state === "inapp"
      ? <p className="pt-note">Open this page in Chrome or Safari to turn on notifications. They don’t work inside this app’s browser.</p>
      : state === "denied"
        ? <p className="pt-note">Notifications are blocked for this site. Allow them in your browser or phone settings, then come back.</p>
        : state === "on"
          ? <div className="row"><span className="pt-on">🔔 On for this device</span><button className="btn sm" disabled={busy} onClick={test}>Send a test</button><button className="linkbtn" disabled={busy} onClick={() => run(turnOff)}>Turn off</button></div>
          : <button className={"btn " + (compact ? "gold" : "red")} disabled={busy} onClick={() => run(turnOn)}>{busy ? "Turning on…" : "🔔 Turn on notifications"}</button>;

  return (
    <div className={"push-card" + (compact ? " compact" : "")}>
      <div className="pt-text"><b>{compact ? (prompt || "Get a ping on your phone") : "Phone notifications"}</b>
        {!brief && state !== "ios" && state !== "inapp" && <span>Names drawn, chat messages, hints and birthdays, straight to this device. Emails still come too.</span>}</div>
      {body}
      {msg && <Msg m={msg} />}
    </div>
  );
}
