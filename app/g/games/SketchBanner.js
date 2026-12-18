"use client";
import { useEffect, useState } from "react";
import { api } from "../../components/ui";
import { LiveItem } from "./LiveShare";
import "./sketch.css";

// Sketch & Guess on Home and Games (8 Dec 2026): a strip while a game is open or being played, so nobody misses it.
export default function SketchBanner({ slug, share }) {
  const [g, setG] = useState(null);
  useEffect(() => {
    let dead = false;
    const load = () => api(`/api/groups/${slug}/sketch?lite=1`).then(r => { if (!dead) setG(r.game); }).catch(() => {});
    load(); const t = setInterval(load, 20000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  if (!g || g.status === "over") return null;
  return (
    <LiveItem share={share} slug={slug} path="sketch" game="Sketch & Guess">
    <a className="sk-banner" href={`/g/${slug}/sketch`}>
      <span className="sk-banner-ico" aria-hidden="true">✏️</span>
      <span><b>{g.status === "open" ? `${g.host} opened Sketch & Guess` : `Sketch & Guess is on: turn ${g.turn} of ${g.total}`}</b>
        <small>{g.status === "open" ? `${g.players} ${g.players === 1 ? "player" : "players"} in so far. Join before it starts!` : "Tap to watch the drawing and guess."}</small></span>
      <span className="btn red sm">{g.status === "open" ? "Join" : "Play"}</span>
    </a>
    </LiveItem>
  );
}
