"use client";
import { Ico } from "../components/ui";
import "./app-tabs.css";
import "./wayfinder.css";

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
  games: <svg viewBox="0 0 24 24" {...TI}><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="11.5" r=".6" fill="currentColor" /><circle cx="17.5" cy="13.5" r=".6" fill="currentColor" /></svg>,
  people: <svg viewBox="0 0 24 24" {...TI}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14c2.4.2 4 1.8 4.5 4.5" /></svg>,
  family: <svg viewBox="0 0 24 24" {...TI}><rect x="9" y="2.5" width="6" height="5" rx="1.2" /><rect x="3" y="16.5" width="6" height="5" rx="1.2" /><rect x="15" y="16.5" width="6" height="5" rx="1.2" /><path d="M12 7.5v4.5M6 16.5V12h12v4.5" /></svg>,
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
  return (
    <nav className="apptabs" aria-label="Group sections">
      {GROUP_TABS.map(([k, l]) => <a key={k} className={k === active ? "on" : ""} aria-current={k === active ? "page" : undefined} href={groupHref(slug, k)}>
        <span className="ti" aria-hidden="true">{TAB_ICON[k]}</span>{l}
      </a>)}
    </nav>
  );
}
