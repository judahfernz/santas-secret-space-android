"use client";
import { useEffect, useState } from "react";
import { api } from "../../components/ui";
import { myTz } from "./common";
import SpinMachine from "./SpinMachine";
import "./spin.css";
import KidsBanner from "./KidsBanner";

// The Daily Spin at the very top of a group's Home (and the Games tab). While it runs, the slot machine itself is
// right there: pull it without leaving the page, with Details & results for the leaderboard and lucky ones.
// Once it's over, a strip shows the winners for a week. Nothing shows when the group has never had one,
// unless "offer" is set (Games tab), which invites anyone to start one.
// Live games (Tombola, Sketch & Guess, card tables, party games) moved to Live now at the very top of the group page (9 Dec 2026, see ./LiveNow.js).
// New games are called from Games → Start a game → Live game.
export default function SpinBanner(props) {
  // On the Games tab (not the group Home) the way in to Santa's Little Helpers sits right under it (14 Dec 2026).
  return <><SpinOnly {...props} />{!props.top && <KidsBanner slug={props.slug} />}</>;
}

function SpinOnly({ slug, offer = false, top = false }) {
  const [s, setS] = useState(null);
  useEffect(() => { api(`/api/groups/${slug}/spin?tz=${encodeURIComponent(myTz())}`).then(setS).catch(() => setS({ game: null })); }, [slug]);
  if (!s) return null;
  const g = s.game, href = `/g/${slug}/spin`;
  if (!g || (g.status === "over" && !recent(g))) {
    if (!offer) return null;
    return (
      <a className="sp-banner start" href={href}>
        <span className="sp-mini" aria-hidden="true"><i>🎁</i><i>⭐</i><i>🎄</i></span>
        <span className="sp-text"><small>New</small><b>Start a Daily Spin</b><span>One free pull a day for everyone. A lucky one every day and a big draw at the end.</span></span>
        <span className="btn gold sm">Set up</span>
      </a>
    );
  }
  if (g.status !== "over") return (
    <section className={"card sp-home" + (top ? " sp-top" : "")} aria-label={g.name}>
      <SpinMachine g={g} slug={slug} setG={v => setS({ ...s, game: v })} compact />
      <div className="sp-home-foot">
        <span>{g.me.points} pts · 🎟️ {g.me.tickets}{g.me.streak > 1 ? ` · 🔥 ${g.me.streak}` : ""}{g.status === "live" ? ` · ${g.daysLeft} ${g.daysLeft === 1 ? "day" : "days"} left` : ""}</span>
        {g.lastLucky && <span>🍀 {g.lastLucky.isMe ? "You were" : `${g.lastLucky.name} was`} lucky {dayWord(g.lastLucky.day, g.day)}</span>}
        <a className="btn sm" href={href}>Details &amp; results</a>
      </div>
    </section>
  );
  const t = g.today, p = t.pull;
  const head = g.status === "over"
    ? (g.winners.length ? `🏆 ${g.winners.map(w => (w.isMe ? "You" : w.name)).join(", ")} won the big draw` : "It’s over. Thanks for playing!")
    : g.status === "upcoming" ? "Starts soon"
    : t.pulled ? (p.result === "jackpot" ? `Jackpot! +${p.points} today` : p.result === "pair" ? `A pair! +${p.points} today` : "No match today. Ticket saved 🎟️")
    : g.me.goldenNext ? "Your golden pull is waiting ✨" : "Your pull is waiting";
  const sub = g.status === "over" ? `${g.board.length} played. See how it went.`
    : g.lastLucky ? `🍀 ${g.lastLucky.isMe ? "You were" : `${g.lastLucky.name} was`} lucky ${dayWord(g.lastLucky.day, g.day)}` : `${t.players} pulled today`;
  return (
    <a className={"sp-banner" + (top ? " sp-top" : "")} href={href}>
      <span className="sp-mini" aria-hidden="true">{(p ? p.reels : g.reels.symbols.slice(0, 3)).map((r, i) => <i key={i}>{typeof r === "string" ? r : r.initials}</i>)}</span>
      <span className="sp-text"><small>{g.name}{g.status === "live" ? ` · ${g.daysLeft} ${g.daysLeft === 1 ? "day" : "days"} left` : ""}</small><b>{head}</b><span>{sub}</span></span>
      <span className="btn gold sm">{g.status === "live" && !t.pulled ? "Pull" : "Open"}</span>
    </a>
  );
}
const recent = g => (Date.parse(g.day) - Date.parse(g.endDate)) / 864e5 <= 7;
const dayWord = (d, today) => { const n = Math.round((Date.parse(today) - Date.parse(d)) / 864e5); return n === 1 ? "yesterday" : "on " + new Date(d + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" }); };
