"use client";
// A strip on Home and Games while a treasure hunt is on (24 Dec 2026).
import { useEffect, useState } from "react";
import { api } from "../../components/ui";
import { LiveItem } from "../games/LiveShare";

export default function HuntBanner({ slug, share }) {
  const [h, setH] = useState(null);
  useEffect(() => {
    let dead = false;
    const load = () => { if (!document.hidden) api(`/api/groups/${slug}/hunt?lite=1`).then(r => { if (!dead) setH(r.hunt); }).catch(() => {}); };
    load(); const t = setInterval(load, 45000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  if (!h) return null;
  const mins = Math.max(0, Math.round((new Date(h.endsAt).getTime() - Date.now()) / 60000));
  const soon = h.status !== "live";
  const when = soon ? new Date(h.launchAt).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  return <LiveItem share={share} slug={slug} path={`hunt/${h.id}`} game={h.name}>
    <a className="hu-banner" href={`/g/${slug}/hunt/${h.id}`}>
      <span aria-hidden="true">🗺️</span>
      <span><b>{soon ? `${h.name}: sign-up is open` : `${h.name} is on`}</b><small>{soon ? `Starts ${when}. ${h.teams ? `${h.teams} ${h.teams === 1 ? "team" : "teams"} signed up. ` : ""}Sign up your team now.` : `${h.teams} ${h.teams === 1 ? "team" : "teams"} hunting · ${mins} min left. Sign up your team.`}</small></span>
      <span className="btn sm" style={{ background: "#FFE7A8", color: "#3B2A12" }}>{soon ? "Sign up" : "Play"}</span>
    </a>
  </LiveItem>;
}
