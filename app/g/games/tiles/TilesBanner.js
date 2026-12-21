"use client";
import { useEffect, useState } from "react";
import { api } from "../../../components/ui";
import { LiveItem } from "../LiveShare";
import "../cards/cards.css";
import GameIcon from "../GameIcon";

// Word Tiles (20 Dec 2026) on Home and Games: a strip while a table is open or being played.
export default function TilesBanner({ slug, share }) {
  const [g, setG] = useState(null);
  useEffect(() => {
    let dead = false;
    const load = () => api(`/api/groups/${slug}/wordtiles?lite=1`).then(r => { if (!dead) setG(r.game); }).catch(() => {});
    load(); const t = setInterval(load, 20000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  if (!g) return null;
  return (
    <LiveItem share={share} slug={slug} path="wordtiles" game="Word Tiles">
      <a className="ct-banner" href={`/g/${slug}/wordtiles`}>
        <GameIcon k="wordtiles" />
        <span><b>{g.status === "open" ? `${g.host} opened a Word Tiles table` : `Word Tiles is on: turn ${g.turns + 1}`}</b>
          <small>{g.players} {g.players === 1 ? "player" : "players"} at the table. {g.status === "open" ? "Sit down before the start!" : "Tap to watch, or ask to join."}</small></span>
        <span className="btn red sm">{g.status === "open" ? "Sit down" : "Open"}</span>
      </a>
    </LiveItem>
  );
}
