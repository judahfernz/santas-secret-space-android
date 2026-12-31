"use client";
import { useEffect, useState } from "react";
import { api } from "../../../components/ui";
import { LiveItem } from "../LiveShare";
import "../cards/cards.css";
import GameIcon from "../GameIcon";

// Virar (27 Dec 2026) on Home and Games: a strip while a table is open or being played.
export default function VirarBanner({ slug, share }) {
  const [g, setG] = useState(null);
  useEffect(() => {
    let dead = false;
    const load = () => api(`/api/groups/${slug}/virar?lite=1`).then(r => { if (!dead) setG(r.game); }).catch(() => {});
    load(); const t = setInterval(load, 20000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  if (!g) return null;
  return (
    <LiveItem share={share} slug={slug} path="virar" game="Virar Fast">
      <a className="ct-banner" href={`/g/${slug}/virar`}>
        <GameIcon k="virar" />
        <span><b>{g.status === "open" ? `${g.host} opened a Virar table` : `Virar is on: round ${g.round}`}</b>
          <small>{g.players} {g.players === 1 ? "player" : "players"} at the table. {g.status === "open" ? "Sit down before the start!" : "Tap to watch, or ask to join."}</small></span>
        <span className="btn red sm">{g.status === "open" ? "Sit down" : "Open"}</span>
      </a>
    </LiveItem>
  );
}
