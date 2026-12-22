"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Scene from "../components/Scene";
import { api, Logo, TopBar, EmailVerify, Footer, fmtDate, useSession } from "../components/ui";
import { UserMenu } from "../components/StartMenu";
import "./organizer.css";

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
export const Icon = {
  dash: <svg viewBox="0 0 24 24" {...P}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>,
  plus: <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>,
  book: <svg viewBox="0 0 24 24" {...P}><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z" /><path d="M4 21V5M8 7h7" /></svg>,
  globe: <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>,
  gift: <svg viewBox="0 0 24 24" {...P}><rect x="3" y="9" width="18" height="12" rx="1.5" /><path d="M3 13h18M12 9v12M12 9c-2-5-7-4-5 0M12 9c2-5 7-4 5 0" /></svg>,
  people: <svg viewBox="0 0 24 24" {...P}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14c2.4.2 4 1.8 4.5 4.5" /></svg>,
  mail: <svg viewBox="0 0 24 24" {...P}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></svg>,
  lock: <svg viewBox="0 0 24 24" {...P}><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 018 0v3" /></svg>,
  bell: <svg viewBox="0 0 24 24" {...P}><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></svg>,
  game: <svg viewBox="0 0 24 24" {...P}><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="11.5" r=".6" fill="currentColor" /><circle cx="17.5" cy="13.5" r=".6" fill="currentColor" /></svg>,
  chart: <svg viewBox="0 0 24 24" {...P}><path d="M3 20h18" /><path d="M4 16l5-5 4 3 7-8" /><circle cx="20" cy="6" r="1" fill="currentColor" /></svg>,
  pen: <svg viewBox="0 0 24 24" {...P}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>,
  gear: <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
};

export const CONTEST_TABS = [["overview", "Overview", "gift"], ["people", "People", "people"], ["draw", "Draw", "lock"], ["settings", "Settings", "gear"]];

// The panel's frame (app/organizer/layout.js) keeps the sidebar on screen while you move between pages and tabs:
// only the main area changes. Each page's AdminShell tells the frame which link is active and which Secret Santa is open.
const ShellCtx = createContext(null);

function Sidebar({ session, info, close }) {
  const pathname = usePathname();
  const active = info.active;
  const L = (href, key, icon, label, onClick) => <Link href={href} prefetch={false} className={active === key ? "on" : ""} aria-current={active === key ? "page" : undefined}
    onClick={() => { if (onClick) onClick(); close(); }}>{Icon[icon]}<span>{label}</span></Link>;
  const isSuper = session.isSuper;
  const c = info.contest;
  async function signOut() { await api("/api/auth/logout", { body: {} }).catch(() => {}); window.location.href = "/"; }
  return (
    <>
      <Link className="a-brand" href="/organizer" prefetch={false} onClick={close}><span className="a-brand-in"><Logo size={26} withName /><small>{isSuper ? "Super organizer" : "Organizer panel"}</small></span></Link>
      <nav className="a-nav">
        {L("/organizer", "overview", "dash", "Overview")}
        <p className="a-label">Secret Santas</p>
        {L("/organizer/santas", "santas", "gift", isSuper ? "All Secret Santas" : "My Secret Santas")}
        {L("/organizer/santas?new=1", "new", "plus", "New Secret Santa", () => { if (pathname === "/organizer/santas") window.dispatchEvent(new Event("ss-new-contest")); })}
        <p className="a-label">Groups</p>
        {L("/organizer/groups", "groups", "people", isSuper ? "All groups" : "My groups")}
        <p className="a-label">Games</p>
        {L("/organizer/games", "games", "game", isSuper ? "All games" : "Games in my groups")}
        {isSuper && <>
          <p className="a-label">Website</p>
          {L("/organizer/traffic", "traffic", "chart", "Traffic")}
          {L("/organizer/journeys", "journeys", "chart", "Journeys (where people get stuck)")}
          {L("/organizer/people", "people", "people", "People lookup")}
          {L("/organizer/blog", "blog", "pen", "Blog")}
          {L("/organizer/looks", "looks", "globe", "Looks")}
          <p className="a-label">Instagram</p>
          {L("/organizer/social", "social", "chart", "Social analytics")}
          {L("/organizer/giveaway", "giveaway", "gift", "Giveaway")}
          <p className="a-label">Notifications</p>
          {L("/organizer/emails", "emails", "mail", "Emails")}
          {L("/organizer/push", "push", "bell", "Push notifications")}
        </>}
        <p className="a-label">{isSuper ? "Settings" : "Help"}</p>
        {isSuper && L("/organizer/settings", "settings", "gear", "Technical settings")}
        {isSuper && L("/organizer/ai", "ai", "chart", "AI usage")}
        {L("/organizer/rules", "rules", "book", "Rule book")}
        {c && <>
          <p className="a-label contest" title={c.name}>{c.name}</p>
          {CONTEST_TABS.map(([k, label, icon]) =>
            <button key={k} className={info.tab === k ? "on" : ""} aria-current={info.tab === k ? "page" : undefined} onClick={() => { info.onTab && info.onTab(k); close(); }}>
              {Icon[icon]}<span>{label}</span>{info.counts && info.counts[k] != null && <span className="count">{info.counts[k]}</span>}
            </button>)}
          {c.slug && <a href={`/c/${c.slug}`} className="a-santa">{Icon.gift}<span>{c.joined ? "My Santa view" : "Invite page"}</span></a>}
        </>}
      </nav>
      <div className="a-foot">
        <a href="/">← Back to the site</a>
        <span className="a-who">{session.email}</span>
        <button onClick={signOut}>Sign out</button>
      </div>
    </>
  );
}

export function AdminFrame({ children }) {
  const [session] = useSession();
  const [info, setInfo] = useState({});
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setOpen(false); }, [pathname]);
  const ctx = useMemo(() => ({ setInfo, openMenu: () => setOpen(true) }), []);
  if (session && !session.signedIn) return <ShellCtx.Provider value={null}>{children}</ShellCtx.Provider>;
  return (
    <ShellCtx.Provider value={ctx}>
      <div className="admin">
        <aside className={"a-side" + (open ? " open" : "")} aria-label="Organizer menu">
          {session ? <Sidebar session={session} info={info} close={() => setOpen(false)} /> : <div className="a-brand"><Logo size={32} /></div>}
        </aside>
        {open && <div className="a-scrim" onClick={() => setOpen(false)} />}
        <div className="a-main">{children}</div>
      </div>
    </ShellCtx.Provider>
  );
}

// The organizer administration panel: header and content for one page, inside the frame's sidebar.
export default function AdminShell({ session, active, title, crumb, actions, contest, tab, onTab, counts, children, next = "/organizer", pitch }) {
  const frame = useContext(ShellCtx);
  const onTabRef = useRef(onTab); onTabRef.current = onTab;
  const c = contest ? { id: contest.id, name: contest.name, slug: contest.slug, joined: !!contest.joined } : null;
  const countKey = JSON.stringify(counts || null);
  useEffect(() => {
    if (frame) frame.setInfo({ active, contest: c, tab, counts, onTab: k => onTabRef.current && onTabRef.current(k) });
  }, [frame, active, c && c.id, c && c.name, c && c.slug, c && c.joined, tab, countKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session) return <div className="a-loading">Loading…</div>;
  if (!session.signedIn) return (
    <>
      <TopBar session={session} />
      <Scene compact><h1>{pitch ? "Start a Secret Santa" : "Organizer sign in"}</h1>
        <p className="lede">{pitch ? "Set one up in two minutes for your family, friends or office. It’s free." : "Sign in to manage your Secret Santas."}</p></Scene>
      <main className="page">
        {pitch && <section className="card">
          <ul className="mini-steps">
            <li><span className="n">1</span><span><b>Confirm your email</b> so we can send you updates about your Secret Santa.</span></li>
            <li><span className="n">2</span><span><b>Name it and set a budget.</b> Add a draw date if you like.</span></li>
            <li><span className="n">3</span><span><b>Share the invite link.</b> Everyone joins, and you draw names when you’re ready.</span></li>
          </ul>
        </section>}
        <section className="card wrapped"><EmailVerify next={next} title={pitch ? "Let’s get you started" : "Sign in"} button="Email me a code" autoFocus /></section>
      </main>
      <Footer />
    </>
  );

  return (
    <>
      <header className="a-top">
        <button className="a-menu" onClick={() => frame && frame.openMenu()} aria-label="Open menu">☰</button>
        <div className="a-titles">{crumb && <p className="a-crumb">{crumb}</p>}<h1>{title}</h1></div>
        {actions && <div className="a-actions">{actions}</div>}
        <UserMenu session={session} />
      </header>
      <div className="a-content">{children}</div>
    </>
  );
}

// Small status pill shared by the panel's lists.
export function StatusPill({ status }) {
  return status === "ended" ? <span className="pill gold">Ended</span> : status === "locked" ? <span className="pill red">Names drawn</span> : <span className="pill">Sign-ups open</span>;
}

// The list of Secret Santas used on the dashboard and the super organizer page.
export function ContestRows({ list, showOwner, joined }) {
  if (!list) return <p className="empty">Loading…</p>;
  if (!list.length) return <p className="empty">No Secret Santas here yet.</p>;
  return (
    <ul className={"a-rows" + (joined && joined.size ? " has-view" : "")}>
      <li className="head" aria-hidden="true"><span>Name</span><span>{showOwner ? "Organizer" : "Your role"}</span><span>People</span><span>Status</span><span>Draw</span></li>
      {list.map(c => {
        const mine = joined && joined.has(c.slug);
        const draw = c.status !== "open" ? `Drawn ${fmtDate(c.locked_at, false)}` : c.close_at ? fmtDate(c.close_at) : "When you lock it";
        const who = showOwner ? (c.owner_name || c.owner_email || "—") : c.role === "co" ? `Co-organizer` : "Organizer";
        return <li key={c.id}><Link href={`/organizer/${c.id}`} prefetch={false}>
          <span className="nm">{c.name}</span>
          <span className="c-hide dim">{who}{!showOwner && c.role === "co" ? ` · ${c.owner_name || c.owner_email}` : ""}</span>
          <span className="c-hide">{c.people}</span>
          <span><StatusPill status={c.status} />{mine && <span className="pill in">You’re in</span>}</span>
          <span className="c-hide dim">{draw}</span>
          <span className="meta-m">{c.people} {c.people === 1 ? "person" : "people"} · {who} · {draw}</span>
        </Link>{mine ? <a className="row-view" href={`/c/${c.slug}`} aria-label={`My Santa view of ${c.name}`}>My view</a> : joined && joined.size ? <span className="row-ph" aria-hidden="true" /> : null}</li>;
      })}
    </ul>
  );
}
