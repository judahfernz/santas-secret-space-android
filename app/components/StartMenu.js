"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./start-menu.css";
import "./menu-lists.css";
import NotifBell from "./NotifBell";
import { useJingle } from "./Jingle";

// Anyone can start their own Secret Santa or group. These make that easy to find from anywhere in the app.
const STARTS = [
  { href: "/organizer?new=1", icon: "🎁", t: "Start a Secret Santa", s: "Draw names for your family, friends or office" },
  { href: "/groups?new=1", icon: "👪", t: "Start a group", s: "Keep your people together, year after year" }
];

// Opens a menu drawn outside the top bar (so the bar's scrolling and link styles don't touch it). Closes on Escape, outside taps and resizing.
function usePopMenu() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btn = useRef(null), panel = useRef(null);
  const place = () => {
    if (!btn.current) return;
    const r = btn.current.getBoundingClientRect();
    setPos({ top: Math.round(r.bottom + 8), right: Math.max(12, Math.round(window.innerWidth - r.right)) });
  };
  function toggle() {
    if (open) { setOpen(false); return; }
    place();
    setOpen(true);
  }
  useEffect(() => {
    if (!open) return;
    const away = e => { if (!panel.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    // 9 Dec 2026: phones resize the page when the address bar slides in or out, often right as the menu opens.
    // Closing on every resize made the menu vanish straight after a tap, so it now just moves with the button.
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); window.removeEventListener("resize", place); };
  }, [open]);
  return { open, pos, btn, panel, toggle };
}

const initialsOf = n => String(n || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");

let groupCache = null;
// A section of the profile menu that opens in place to list your Secret Santas or groups, so you can jump straight in.
function MenuList({ label, items, all, allText }) {
  const [open, setOpen] = useState(false);
  const n = items ? items.length : null;
  return (
    <div className="um-sec">
      <button type="button" className="um-sec-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{label}{n ? ` (${n})` : ""}</span><span aria-hidden="true" className="um-chev">{open ? "▾" : "▸"}</span>
      </button>
      {open && <div className="um-sub">
        {items === null ? <p className="um-sub-note">Loading…</p>
          : items.length ? items.slice(0, 12).map(i => <a key={i.key} role="menuitem" href={i.href}><b>{i.t}</b><small>{i.s}</small></a>)
          : <p className="um-sub-note">None yet.</p>}
        <a role="menuitem" className="um-sub-all" href={all}>{allText} ›</a>
      </div>}
    </div>
  );
}

// Your initials in the top bar, on every page: your profile and settings, wishlist, spaces, and signing out.
export function UserMenu({ session: given }) {
  const [s, setS] = useState(given || null);
  const m = usePopMenu();
  useEffect(() => { if (given) setS(given); }, [given]);
  useEffect(() => { if (!given) fetch("/api/session").then(r => r.json()).then(setS).catch(() => {}); }, [given]);
  // Your groups load as soon as the menu opens (and are kept for the visit), so they can be picked right here.
  const [groups, setGroups] = useState(groupCache);
  useEffect(() => {
    if (!m.open || groupCache) return;
    fetch("/api/groups").then(r => r.ok ? r.json() : { groups: [] }).then(g => { groupCache = g.groups || []; setGroups(groupCache); }).catch(() => setGroups([]));
  }, [m.open]);
  if (!s || !s.signedIn) return null;
  const name = (s.profile && s.profile.name) || "";
  async function signOut() { await fetch("/api/auth/logout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {}); window.location.href = "/"; }
  return (
    <>
      <button ref={m.btn} type="button" className="um-btn" aria-haspopup="true" aria-expanded={m.open} aria-label="Your profile and settings" onClick={m.toggle}>
        {initialsOf(name) || <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>}
      </button>
      {m.open && m.pos && createPortal(<div ref={m.panel} className="sm-panel um-panel" role="menu" style={{ top: m.pos.top, right: m.pos.right }}>
        <div className="um-who"><b>{name || "You"}</b><small>{s.email}</small></div>
        <a role="menuitem" href="/profile"><span className="sm-i" aria-hidden="true">🧑‍🎄</span><span><b>My profile and settings</b><small>Name, country, birthday, updates</small></span></a>
        <a role="menuitem" href="/profile#wishlist"><span className="sm-i" aria-hidden="true">🎁</span><span><b>My wishlist</b><small>What your Santa sees</small></span></a>
        <a role="menuitem" href="/profile#look"><span className="sm-i" aria-hidden="true">🎨</span><span><b>Change the look</b><small>Christmas Eve, Nordic or Northern lights</small></span></a>
        <MenuTune />
        <div className="sm-more">
          <MenuList label="My Secret Santas" all="/go?find=1" allText="Find a Secret Santa" items={(s.contests || []).map(c => ({ key: c.slug, href: `/c/${c.slug}`, t: c.name, s: c.ended ? "Ended" : c.status === "locked" ? "Names drawn" : "Sign-ups open" }))} />
          <MenuList label="My groups" all="/groups" allText="All my groups" items={groups === null ? null : groups.map(g => ({ key: g.slug, href: `/g/${g.slug}`, t: g.name, s: `${g.members} ${g.members === 1 ? "member" : "members"}` }))} />
          {s.isOrganizer && <a role="menuitem" href="/organizer">Organizer panel</a>}
        </div>
        <button type="button" role="menuitem" className="um-out" onClick={signOut}>Sign out</button>
      </div>, document.body)}
    </>
  );
}

// "＋ Start" in the top bar, followed by your profile button when signed in.
export function StartMenu({ signedIn, session }) {
  return <><StartButton signedIn={signedIn} />{signedIn && <NotifBell />}{signedIn && <UserMenu session={session} />}</>;
}

function StartButton({ signedIn }) {
  const { open, pos, btn, panel, toggle } = usePopMenu();
  return (
    <>
      <button ref={btn} type="button" className="sm-btn" aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        <span aria-hidden="true">＋</span><span className="sm-lbl">Start</span>
      </button>
      {open && pos && createPortal(<div ref={panel} className="sm-panel" role="menu" style={{ top: pos.top, right: pos.right }}>
        {STARTS.map(i => <a key={i.href} role="menuitem" href={i.href}><span className="sm-i" aria-hidden="true">{i.icon}</span><span><b>{i.t}</b><small>{i.s}</small></span></a>)}
        {signedIn && <div className="sm-more">
          <a role="menuitem" href="/go?find=1">My Secret Santas</a>
          <a role="menuitem" href="/groups">My groups</a>
        </div>}
        <p className="sm-note">Free, and you’ll be the organizer.</p>
      </div>, document.body)}
    </>
  );
}

// Me tab: every Secret Santa and group you're in, and a way to start your own.
export function YourSpaces({ current }) {
  const [list, setList] = useState(null);
  const [groups, setGroups] = useState(null);
  useEffect(() => {
    fetch("/api/session").then(r => r.json()).then(s => setList(s.contests || [])).catch(() => setList([]));
    fetch("/api/groups").then(r => r.ok ? r.json() : { groups: [] }).then(g => setGroups(g.groups || [])).catch(() => setGroups([]));
  }, []);
  const others = (list || []).filter(c => c.slug !== current);
  return (
    <section className="card spaces">
      <h2>Your spaces</h2>
      {list && groups && (others.length || groups.length) ? <ul className="sp-list">
        {others.map(c => <li key={c.slug}><a href={`/c/${c.slug}`}><span className="sp-i" aria-hidden="true">🎁</span>
          <span className="sp-t"><b>{c.name}</b><small>{c.ended ? "Ended" : c.status === "locked" ? "Names drawn" : "Sign-ups open"}</small></span><span aria-hidden="true">›</span></a></li>)}
        {groups.map(g => <li key={g.slug}><a href={`/g/${g.slug}`}><span className="sp-i" aria-hidden="true">👪</span>
          <span className="sp-t"><b>{g.name}</b><small>Group, {g.members} {g.members === 1 ? "member" : "members"}</small></span><span aria-hidden="true">›</span></a></li>)}
      </ul> : <p className="muted" style={{ margin: 0 }}>{list && groups ? "This is the only one you’re in so far." : "Loading…"}</p>}
      <p className="sp-lead">Want one for your own crowd? You’ll be the organizer, and it’s free.</p>
      <div className="row">
        <a className="btn red" href="/organizer?new=1">🎁 Start a Secret Santa</a>
        <a className="btn" href="/groups?new=1">👪 Start a group</a>
      </div>
    </section>
  );
}

// People tab: share this Secret Santa's invite link while sign-ups are open.
export function InviteShare({ name, slug, open, organizer }) {
  const [msg, setMsg] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && !!navigator.share); }, []);
  if (!open) return (
    <section className="card invite-share closed">
      <h2>Someone missing?</h2>
      <p className="muted" style={{ margin: 0 }}>Names have been drawn, so new people can’t join with the link. {organizer ? `Ask ${organizer}` : "Ask the organizer"} to add them; they can add people and draw again.</p>
    </section>
  );
  const url = typeof window !== "undefined" ? `${window.location.origin}/c/${slug}` : `/c/${slug}`;
  const text = `Join our Secret Santa, “${name}”! 🎄 Sign up here before names are drawn:`;
  async function share() {
    try { await navigator.share({ title: name, text, url }); } catch {}
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMsg("Link copied."); } catch { setMsg(url); }
  }
  return (
    <section className="card invite-share">
      <h2>Invite someone</h2>
      <p className="muted">Know someone who should be in {name}? Send them the link. They can join until names are drawn.</p>
      <div className="row">
        {canShare ? <button className="btn red" onClick={share}>Share the link</button>
          : <a className="btn red" href={`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>}
        <button className="btn" onClick={copy}>Copy link</button>
      </div>
      {msg && <p className="msg" role="status">{msg}</p>}
      <p className="hint">The organizer can see everyone who joins and remove anyone if needed.</p>
    </section>
  );
}

// A friendly nudge at the moments people are most likely to want their own: once they're set up, and after the big reveal.
export function RunYourOwn({ moment }) {
  const key = `ss-runown-${moment}`;
  const [hide, setHide] = useState(true);
  useEffect(() => { try { setHide(localStorage.getItem(key) === "1"); } catch { setHide(false); } }, [key]);
  if (hide) return null;
  const dismiss = () => { setHide(true); try { localStorage.setItem(key, "1"); } catch {} };
  return (
    <section className="card run-own">
      <span className="ro-box" aria-hidden="true">🎁</span>
      <div className="ro-t">
        <b>{moment === "reveal" ? "That was fun. Run the next one?" : "Run one for your own crowd?"}</b>
        <span>{moment === "reveal" ? "Start a Secret Santa for another side of the family, your friends or your office. It takes two minutes." : "Your friends, your office, the other side of the family: start a Secret Santa in two minutes."}</span>
        <div className="row" style={{ marginTop: ".6rem" }}>
          <a className="btn sm red" href="/organizer?new=1">Start a Secret Santa</a>
          <a className="btn sm" href="/groups?new=1">Start a group</a>
          <button className="linkbtn" onClick={dismiss}>Not now</button>
        </div>
      </div>
    </section>
  );
}

// The Christmas tune, in the profile menu (9 Dec 2026). On phones the ♪ button leaves the top bar for signed-in people.
function MenuTune() {
  const [on, toggle] = useJingle();
  return <button type="button" role="menuitem" className="um-tune" onClick={toggle} aria-pressed={on}><span className="sm-i" aria-hidden="true">{on ? "⏹️" : "🎵"}</span><span><b>{on ? "Stop the tune" : "Play the Christmas tune"}</b><small>Jingle bells, just on this phone</small></span></button>;
}
