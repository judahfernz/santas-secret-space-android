"use client";
// Group Home (21 Dec 2026): the way into the Christmas planner, the time capsule and the wishes jar.
import { useEffect, useState } from "react";
import { api } from "../../components/ui";
import { Icon } from "../../components/icons";
import { Jar, Chest } from "./Art";
import "./keepsakes.css";

const days = s => Math.max(0, Math.ceil((Date.parse(s + "T00:00:00") - Date.now()) / 864e5));
const short = s => new Date(s + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short" });
function line(k) {
  if (!k) return "";
  if (k.justOpened) return "It’s open! See what’s inside";
  if (!k.closed) return `${k.count ? `${k.count} inside · ` : ""}until ${short(k.closeOn)}`;
  return `Sealed · opens ${short(k.openOn)}`;
}

export default function HomeCard({ slug }) {
  const [k, setK] = useState(null);
  useEffect(() => { api(`/api/groups/${slug}/keepsakes?summary=1`).then(setK).catch(() => setK({})); }, [slug]);
  const now = new Date(), y = now.getMonth() === 0 && now.getDate() <= 10 ? now.getFullYear() - 1 : now.getFullYear();
  const sleeps = Math.round((new Date(y, 11, 25) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  return (
    <section className="hk" aria-label="Christmas planner and keepsakes">
      <a className="glass hk-plan" href="/planner">
        <span className="hk-ic"><Icon name="calendar" size={22} /></span>
        <span className="hk-t"><b>Christmas planner</b><small>{sleeps > 0 ? `${sleeps} ${sleeps === 1 ? "sleep" : "sleeps"} to go · ` : ""}gifts, plans and every Secret Santa day</small></span>
        <Icon name="chevron" size={20} />
      </a>
      <div className="hk-two">
        {[["capsule", "Time capsule", "🎁"], ["wishes", "Wishes jar", "✨"]].map(([kind, name, art]) =>
          <a key={kind} className={"glass hk-k" + (k && k[kind] && k[kind].justOpened ? " lit" : "")} href={`/g/${slug}/${kind}`}>
            <span className="hk-art" aria-hidden="true">{kind === "wishes" ? <Jar count={k && k.wishes ? k.wishes.count : 0} /> : <Chest count={k && k.capsule ? k.capsule.count : 0} sealed={!!(k && k.capsule && k.capsule.closed)} />}</span>
            <span className="hk-t"><b>{name}</b><small>{k ? line(k[kind]) : " "}</small></span>
          </a>)}
      </div>
    </section>
  );
}
