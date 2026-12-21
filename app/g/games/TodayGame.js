"use client";
import { useEffect, useState } from "react";
import { api } from "../../components/ui";
import { TYPES, myTz } from "./common";
import "./games.css";

// "Today's game" on the group dashboard, when one is running.
export function TodayGame({ slug, onOpenGames }) {
  const [list, setList] = useState(null);
  useEffect(() => { api(`/api/groups/${slug}/games?tz=${encodeURIComponent(myTz())}`).then(r => setList(r.games)).catch(() => setList([])); }, [slug]);
  const g = (list || []).find(x => x.status === "live" && x.today) || (list || []).find(x => x.status === "upcoming");
  if (!g) return null;
  const t = g.today && TYPES[g.today.type];
  const st = g.today && g.today.state;
  return (
    <a className="gm-today" href={`/g/${slug}/game/${g.id}`}>
      <span className="gt-door" aria-hidden="true">{g.today ? g.today.day : "🎄"}</span>
      <span className="gt-text">
        <small>{g.name}</small>
        {g.today ? <b>{st === "played" ? `You scored ${g.today.score} today` : `${t.icon} ${t.name} ${st === "locked" ? "opens later today" : "is open"}`}</b> : <b>Starts {new Date(g.startDate + "T12:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}</b>}
        <span>{g.leader ? `👑 ${g.leader.name} leads with ${g.leader.total}` : "Be the first on the leaderboard"}{g.me && g.me.streak > 1 ? `. 🔥 ${g.me.streak}-day streak` : ""}</span>
      </span>
      <span className="btn gold sm">{st === "open" || st === "playing" ? "Play" : "View"}</span>
    </a>
  );
}
