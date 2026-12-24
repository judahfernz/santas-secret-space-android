"use client";
// Scan a clue's QR code inside the app (24 Dec 2026), where the phone's browser can read codes (Android Chrome can).
// Elsewhere it says to use the phone's camera app: every code is a plain link, so that works too.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "../../components/useBackClose";
import { Icon } from "../../components/icons";

export default function Scanner({ onClose, onCode }) {
  useBackClose(true, onClose);
  const vid = useRef(null), [err, setErr] = useState("");
  useEffect(() => {
    let stream, stop = false, timer;
    if (!("BarcodeDetector" in window)) { setErr("This phone can’t scan inside the app. Open your camera app and point it at the code instead."); return; }
    (async () => {
      try {
        const det = new window.BarcodeDetector({ formats: ["qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stop) return; vid.current.srcObject = stream; await vid.current.play();
        const look = async () => {
          if (stop) return;
          try { const r = await det.detect(vid.current); if (r && r[0] && r[0].rawValue) { onCode(r[0].rawValue); return; } } catch {}
          timer = setTimeout(look, 250);
        };
        look();
      } catch { setErr("The camera didn’t open. Allow the camera, or use your phone’s camera app to scan the code."); }
    })();
    return () => { stop = true; clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); };
  }, [onCode]);
  return createPortal(<div className="hu-reel-back" role="dialog" aria-modal="true" aria-label="Scan the code">
    <div className="hu-reel">
      <div className="hu-sheet-head"><b>Scan the clue’s code</b><button className="ic-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
      {err ? <p className="hu-scan-err">{err}</p> : <div className="hu-scan"><video ref={vid} muted playsInline /><span className="hu-scan-box" aria-hidden="true" /></div>}
      <p className="hint center">Point the camera at the QR code hidden at the spot.</p>
    </div>
  </div>, document.body);
}
