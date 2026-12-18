"use client";
import { useEffect, useState } from "react";
import { api } from "../../../components/ui";
import "./cards.css";
import { LiveItem } from "../LiveShare";

// Texas Hold'em, Blackjack (9 Dec 2026) and Roulette (15 Dec 2026) on Home and Games: a strip while a table is open or being played.
const NAME = { holdem: "Texas Hold’em", blackjack: "Blackjack", roulette: "Roulette" };
const ICON = { holdem: "♠️", blackjack: "🃏", roulette: "🎡" };
export default function CardsBanner({ slug, share }) {
  const [list, setList] = useState([]);
  useEffect(() => {
    let dead = false;
    const load = () => api(`/api/groups/${slug}/cards?lite=1`).then(r => { if (!dead) setList(r.tables || []); }).catch(() => {});
    load(); const t = setInterval(load, 20000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  return list.map(t => (
    <LiveItem key={t.game} share={share} slug={slug} path={t.path} game={NAME[t.game]}>
    <a className="ct-banner" href={`/g/${slug}/${t.path}`}>
      <span className="ct-banner-ico" aria-hidden="true">{ICON[t.game]}</span>
      <span><b>{t.status === "open" ? `${t.dealer} opened a ${NAME[t.game]} table` : `${NAME[t.game]} is on: ${t.game === "roulette" ? "spin" : "hand"} ${t.hand}`}</b>
        <small>{t.players} {t.players === 1 ? "player" : "players"} at the table. {t.status === "open" ? "Sit down before the first hand!" : "Tap to join in from the next hand."}</small></span>
      <span className="btn red sm">{t.status === "open" ? "Sit down" : "Play"}</span>
    </a>
    </LiveItem>
  ));
}
