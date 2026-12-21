"use client";
// Back closes the pop-up (22 Dec 2026, Judah: "every time I press the back button in the Android app it goes to the
// main menu and exits"). The Android app shows the website, so the phone's Back button is the browser's Back. Opening a
// pop-up now adds a step to the history; Back takes that step away and closes the pop-up instead of leaving the page.
// Closing it with ✕ removes the step again, so history stays tidy. Pop-ups inside pop-ups close one at a time.
import { useEffect, useRef } from "react";

let seq = 0;
export function useBackClose(open, onClose) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const id = `m${++seq}-${Date.now()}`, url = window.location.href;
    window.history.pushState({ ...(window.history.state || {}), ssModal: id }, "");
    let gone = false;
    const onPop = () => {
      const st = window.history.state;
      if (st && st.ssModal === id) return;          // a pop-up opened on top of this one was closed
      gone = true; ref.current && ref.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed with ✕ (not with Back): take our step back off, unless the page has already moved on.
      if (!gone && window.location.href === url && window.history.state && window.history.state.ssModal === id) window.history.back();
    };
  }, [open]);
}
