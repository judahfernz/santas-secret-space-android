"use client";
import { Gamepad2, Users, Network } from "lucide-react";
import { Ico } from "../components/ui";
import "./app-tabs.css";
import "./wayfinder.css";
import { useGameUnread } from "./games/useGameUnread";

// Finding your way around a group (7 Dec 2026).
// - Wayfinder: a bar under the top bar on every group page except Home and Chat, and on every game page
//   (a game, Daily Spin, Live Tombola, Santa's Naughty List). It says where you are ("Fernandes family ›
//   Games › Advent calendar") and has a big Back button that goes up one level, so nobody gets stuck.
// - GroupTabLinks: the group's own tab bar (Home, Chat, Games, People, Me), also shown on the game pages,
//   with Games lit, so the rest of the group is always one tap away.

const TI = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
export const TAB_ICON = {
  home: Ico.home,
  chat: Ico.chat,
  games: <Gamepad2 aria-hidden="true" />,
  people: <Users aria-hidden="true" />,
  family: <Network aria-hidden="true" />,
  birthdays: Ico.cal,
  me: Ico.me
};
export const GROUP_TABS = [["home", "Home"], ["chat", "Chat"], ["games", "Games"], ["people", "People"], ["me", "Me"]];
export const groupHref = (slug, tab) => `/g/${slug}${tab && tab !== "home" ? "#" + tab : ""}`;

const BackArrow = <svg viewBox="0 0 24 24" {...TI} aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>;

function Step({ c, className, children }) {
  if (c.onClick) return <button type="button" className={className} onClick={c.onClick}>{children}</button>;
  return <a className={className} href={c.href}>{children}</a>;
}

// crumbs: [{ label, href } or { label, onClick }], from the group down to the page you're on (the last one).
// Redesigned 9 Dec 2026: a dark bar that carries on from the top bar. A round Back button goes up one level; next to it,
// a small line always shows the group (first crumb) and the steps under it, and a bold line names the page you're on.
const HomeIco = <svg viewBox="0 0 24 24" {...TI} aria-hidden="true"><path d="M3.5 11L12 4l8.5 7" /><path d="M6 9.5V20h12V9.5" /></svg>;
export function Wayfinder({ crumbs }) {
  const list = crumbs.filter(c => c && c.label);
  if (list.length < 2) return null;
  const up = list[list.length - 2], here = list[list.length - 1];
  return (
    <nav className="wayf" aria-label="Where you are">
      <Step c={up} className="wayf-back">{BackArrow}<span className="sr-only">Back to {up.back || up.label}</span></Step>
      <div className="wayf-where">
        <ol className="wayf-trail">
          {list.slice(0, -1).map((c, i) => <li key={i} className={i === 0 ? "wayf-group" : ""}><Step c={c} className="wayf-link">{i === 0 && HomeIco}<span>{c.label}</span></Step></li>)}
        </ol>
        <span className="wayf-here" aria-current="page">{here.label}</span>
      </div>
    </nav>
  );
}

// The group's tab bar as links, for pages outside the group page itself (games, Daily Spin, Tombola, Santa).
export function GroupTabLinks({ slug, active = "games" }) {
  const gu = useGameUnread(slug); // 22 Dec 2026: red dot on Games for unseen game-chat messages
  return (
    <nav className="apptabs" aria-label="Group sections">
      {GROUP_TABS.map(([k, l]) => <a key={k} className={k === active ? "on" : ""} aria-current={k === active ? "page" : undefined} href={groupHref(slug, k)}>
        <span className="ti" aria-hidden="true">{TAB_ICON[k]}{k === "games" && gu.total > 0 && <i className="tn">{gu.total > 99 ? "99+" : gu.total}</i>}</span>{l}
        {k === "games" && gu.total > 0 && <span className="sr-only"> ({gu.total} new in game chat)</span>}
      </a>)}
    </nav>
  );
}
