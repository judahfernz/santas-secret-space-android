"use client";
import { useEffect, useState } from "react";
import AdminShell, { StatusPill } from "./AdminShell";
import { api, useSession, fmtDate } from "../components/ui";

const n = v => (v == null ? "–" : Number(v).toLocaleString("en-GB"));
const change = (now, before) => {
  if (!before) return now ? "new this week" : "no visits yet";
  const d = Math.round(((now - before) / before) * 100);
  return `${d >= 0 ? "+" : ""}${d}% on the week before`;
};
const ATT = { draw: "⏰", people: "👥", email: "✉️", wishes: "🎁" };

function Tile({ label, value, sub, href }) {
  const inner = <><small>{label}</small><b>{value}</b>{sub && <span>{sub}</span>}</>;
  return href ? <a className="stat link" href={href}>{inner}</a> : <div className="stat">{inner}</div>;
}

// Organizer panel → Overview: the first page of the panel. Everything you run at a glance, then (super organizer) the whole site.
export default function Overview() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    // Older links to "New Secret Santa" pointed here.
    if (new URLSearchParams(window.location.search).get("new") === "1") { window.location.replace("/organizer/santas?new=1"); return; }
    if (session && session.signedIn) api("/api/admin/overview").then(setD).catch(e => setErr(e.message));
  }, [session]);
  const first = session && session.profile && session.profile.name ? session.profile.name.split(/\s+/)[0] : "";
  const m = d && d.mine;
  const s = d && d.site;
  const t = d && d.traffic;
  const h = d && d.health;

  return (
    <AdminShell session={session} active="overview" title="Overview" crumb={first ? `Hi ${first} 👋` : "Organizer panel"} pitch
      actions={<a className="btn red" href="/organizer/santas?new=1">+ New Secret Santa</a>}>
      {err && <p className="flag">{err}</p>}

      {session && session.isSuper && <>
        <h2 className="ov-h">Across the site</h2>
        <div className="a-stats ov-stats">
          <Tile label="Visitors, last 7 days" value={t ? n(t.week) : "–"} sub={t ? `${change(t.week, t.prev)}${t.live ? ` · ${t.live} on the site now` : ""}` : "Loading…"} href="/organizer/traffic" />
          <Tile label="People with an account" value={s ? n(s.users) : "–"} sub={s ? `+${n(s.users_week)} this week` : ""} />
          <Tile label="Secret Santas" value={s ? n(s.santas) : "–"} sub={s ? `${n(s.santas_open)} open, ${n(s.santas_drawn)} drawn · +${n(s.santas_week)} this week` : ""} href="/organizer/santas" />
          <Tile label="Groups" value={s ? n(s.groups) : "–"} sub={s ? `${n(s.members)} members` : ""} href="/organizer/groups" />
          <Tile label="Games" value={s ? n(s.games) : "–"} sub={s ? `${n(s.plays_day)} ${s.plays_day === 1 ? "play" : "plays"} in the last day` : ""} href="/organizer/games" />
          <Tile label="Blog guides" value={s ? n(s.posts) : "–"} sub={s && s.last_post ? `Latest ${fmtDate(s.last_post, false)}${t ? ` · ${n(t.blog)} views this week` : ""}` : ""} href="/organizer/blog" />
          <Tile label="Phone notifications" value={s ? n(s.push_week) : "–"} sub="sent in the last 7 days" href="/organizer/push" />
          <Tile label="Gift elf searches" value={s ? n(s.elf_week) : "–"} sub={s ? `last 7 days · ${n(s.installs_month)} app installs this month` : ""} />
        </div>
        {t && t.top && t.top.length > 0 && <p className="ov-note">Top sources this week: {t.top.map(x => `${x.label} (${x.sessions})`).join(", ")}. <a href="/organizer/traffic">See traffic</a></p>}
        {h && <section className="panel">
          <div className="panel-head"><div><h2>Site health</h2><p>Whether the services the site depends on are working.</p></div><a className="btn sm" href="/organizer/settings">Technical settings</a></div>
          <ul className="health">
            <li className={h.email ? "ok" : "bad"}><b>Emails</b><span>{h.email ? "Ready to send" : "Not set up"}</span></li>
            <li className={h.ai ? "ok" : h.aiKey ? "warn" : "bad"}><b>Claude</b><span>{h.ai ? "Working" : h.aiKey ? "Key set, last call failed" : "No key"}</span></li>
            <li className={s && s.failed_emails ? "warn" : "ok"}><b>Failed emails</b><span>{s ? (s.failed_emails ? `${s.failed_emails} to resend` : "None") : "–"}</span></li>
            <li className={h.cronSecret ? "ok" : "warn"}><b>Scheduled jobs</b><span>{h.cronSecret ? "Protected" : "Running, not protected (add CRON_SECRET)"}</span></li>
          </ul>
        </section>}
        <h2 className="ov-h">What you run</h2>
      </>}

      <div className="a-stats">
        <Tile label="Your Secret Santas" value={m ? n(m.santas) : "–"} sub={m ? `${m.open} open, ${m.drawn} drawn, ${m.ended} ended` : ""} href="/organizer/santas" />
        <Tile label="People joined" value={m ? n(m.people) : "–"} sub="across them" />
        <Tile label="Your groups" value={m ? n(m.groups) : "–"} sub={m ? `admin of ${m.adminOf} · ${m.members} members` : ""} href="/organizer/groups" />
        <Tile label="Games running" value={m ? n(m.games) : "–"} sub="in your groups" href="/organizer/games" />
      </div>

      <div className="ov-grid">
        <section className="panel">
          <div className="panel-head"><div><h2>Needs a look</h2><p>Things in your Secret Santas worth doing next.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : !d.attention.length ? <p className="empty">All good. Nothing needs you right now. 🎄</p> :
            <ul className="ov-list">{d.attention.map((a, i) => <li key={i}><a href={`/organizer/${a.id}`}><span aria-hidden="true">{ATT[a.kind]}</span>
              <span><b>{a.name}</b><small>{a.text}{a.at ? ` (${fmtDate(a.at)})` : ""}</small></span></a></li>)}</ul>}
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Coming up</h2><p>Draws and gift exchanges.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : !d.dates.length ? <p className="empty">Nothing scheduled. Set a draw date or exchange day in a Secret Santa’s settings.</p> :
            <ul className="ov-list">{d.dates.map((x, i) => <li key={i}><a href={`/organizer/${x.id}`}><span className="ov-date">{new Date(x.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
              <span><b>{x.what}</b><small>{x.name}</small></span></a></li>)}</ul>}
        </section>
      </div>

      <div className="ov-grid">
        <section className="panel">
          <div className="panel-head"><div><h2>Your latest Secret Santas</h2></div><a className="btn sm" href="/organizer/santas">See all</a></div>
          {!d ? <p className="empty">Loading…</p> : !d.recent.length ? <div className="empty"><b>No Secret Santas yet</b><p>Create one and share the invite link.</p><a className="btn red" href="/organizer/santas?new=1">+ New Secret Santa</a></div> :
            <ul className="ov-list">{d.recent.map(c => <li key={c.id}><a href={`/organizer/${c.id}`}><span aria-hidden="true">🎁</span><span><b>{c.name}</b><small>{c.people} {c.people === 1 ? "person" : "people"}</small></span><StatusPill status={c.status} /></a></li>)}</ul>}
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Games today</h2></div><a className="btn sm" href="/organizer/games">See all</a></div>
          {!d ? <p className="empty">Loading…</p> : !d.games.length ? <p className="empty">No games running in your groups. Start one from a group’s Games tab.</p> :
            <ul className="ov-list">{d.games.map(g => <li key={g.id}><a href={`/g/${g.group_slug}/game/${g.id}`}><span aria-hidden="true">🎮</span><span><b>{g.name}</b><small>{g.group_name} · {g.plays_today} {g.plays_today === 1 ? "play" : "plays"} today</small></span></a></li>)}</ul>}
        </section>
      </div>
    </AdminShell>
  );
}
