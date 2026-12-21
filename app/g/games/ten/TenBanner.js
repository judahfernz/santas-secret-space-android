"use client";
import { useEffect, useState } from "react";
import { api } from "../../../components/ui";
import { LiveItem } from "../LiveShare";
import GameIcon from "../GameIcon";

// Genius 10 on Live now (13 Dec 2026): while a game is being played on someone's phone, anyone in the group
// can open it to watch (it's played on one phone, so there's nothing to join). The person with the phone carries on.
export default function TenBanner({ slug, share }) {
  const [g, setG] = useState(null);
  useEffect(() => {
    let dead = false;
    const load = () => api(`/api/groups/${slug}/ten?lite=1`).then(r => { if (!dead) setG(r.game); }).catch(() => {});
    load(); const t = setInterval(load, 15000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  if (!g) return null;
  const href = `/g/${slug}/ten${g.mine ? "" : "?watch=1"}`;
  return (
    <LiveItem share={share} slug={slug} path="ten" game="Genius 10" shareWatch>
      <a className="pt-banner tn-banner" href={href}>
        <GameIcon k="ten" />
        <span><b>Genius 10 is on: card {g.card}</b><small>{g.mine ? "You have the phone. Tap to carry on." : `${g.host} has the phone, ${g.players} playing. Watch along on this screen.`}</small></span>
        <span className="btn sm" style={{ background: "#fff", color: "#1F4D3A" }}>{g.mine ? "Carry on" : "Watch"}</span>
      </a>
    </LiveItem>
  );
}
