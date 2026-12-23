"use client";
// Unseen game-chat messages from games you've been in (22 Dec 2026): drives the red dot on the Games tab and the
// "New in game chat" list on the Games page. Checks every 30 seconds while the screen is visible.
import { useEffect, useState } from "react";

export function useGameUnread(slug, on = true) {
  const [u, setU] = useState({ total: 0, games: [] });
  useEffect(() => {
    if (!slug || !on) return;
    let stop = false;
    const check = () => { if (document.visibilityState !== "visible") return;
      fetch(`/api/groups/${slug}/gamechat?unread=1`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { if (j && !stop) setU(j); }).catch(() => {}); };
    check(); const t = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, [slug, on]);
  return u;
}
