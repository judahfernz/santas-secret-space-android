"use client";
import { useEffect, useState } from "react";
import { api } from "../../../components/ui";
import "./party.css";
import { LiveItem } from "../LiveShare";

// A strip on Home and Games while a party game is open or being played (9 Dec 2026).
export default function PartyBanner({ slug, share }) {
  const [p, setP] = useState(null);
  useEffect(() => {
    let dead = false;
    const load = () => api(`/api/groups/${slug}/party?lite=1`).then(r => { if (!dead) setP(r.party); }).catch(() => {});
    load(); const t = setInterval(load, 20000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  if (!p) return null;
  return (
    <LiveItem share={share} slug={slug} path="party" game={p.name}>
    <a className="pt-banner" href={`/g/${slug}/party`}>
      <span className="pt-emoji" aria-hidden="true">{p.emoji}</span>
      <span><b>{p.status === "open" ? `${p.host} started ${p.name}` : `${p.name} is on`}</b><small>{p.players} {p.players === 1 ? "player" : "players"} so far. Tap to join in.</small></span>
      <span className="btn sm" style={{ background: "#fff", color: "#B5179E" }}>{p.status === "open" ? "Join" : "Play"}</span>
    </a>
    </LiveItem>
  );
}

// The Party games section on the Games tab: one tile per game.
const LIST = [["mostlikely", "👉", "Most Likely To"], ["never", "🖐️", "Never Have I Ever"], ["hotseat", "🔥", "Hot Seat"], ["fib", "🕵️", "Fib Finder"], ["elf", "🧝", "Who’s the Elf?"],
  ["twotruths", "🤥", "Two Truths and a Lie"], ["charades", "🎭", "Act It Out"], ["dares", "🎡", "Wheel of Dares"], ["cards", "🃏", "Card Rules"], ["higherlower", "↕️", "Higher or Lower"]];
export function PartySection({ slug }) {
  return (
    <section className="pt-section" aria-label="Party games">
      <h3 className="gm-sub">🎉 Party games</h3>
      <div className="pt-strip">{LIST.map(([k, e, n]) => <a key={k} className={"pt-" + k} href={`/g/${slug}/party?game=${k}`}><span aria-hidden="true">{e}</span><b>{n}</b></a>)}</div>
    </section>
  );
}
