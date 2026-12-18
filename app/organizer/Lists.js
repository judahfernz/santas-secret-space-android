"use client";
import { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { api, useSession, fmtDate } from "../components/ui";
import "./groups/group-view.css";

const fmtDay = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || "")); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }) : d; };

const KIND = { family: "👪 Family", company: "🏢 Company", friends: "🥂 Friends", other: "✨ Other" };
const GAME = { advent: "Advent calendar", weekly: "Weekly puzzle", once: "One-off challenge" };

// Organizer panel → Groups (yours, or every group for the super organizer).
// The super organizer sees every group by default, with "Mine" as a filter.
export function GroupsPage({ all: forceAll }) {
  const [session] = useSession();
  const [scope, setScope] = useState(null);
  const isSuper = !!(session && session.isSuper);
  const all = forceAll ? scope !== "mine" : isSuper && scope !== "mine";
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (session && session.signedIn) { setList(null); api(`/api/admin/groups${all && isSuper ? "?scope=all" : ""}`).then(r => setList(r.groups)).catch(e => setErr(e.message)); } }, [session, all, isSuper]);
  const members = (list || []).reduce((n, g) => n + g.members, 0);
  return (
    <AdminShell session={session} active="groups" title={all ? "All groups" : "My groups"} crumb="Groups" next="/organizer/groups"
      actions={!all && <a className="btn red" href="/groups?new=1">+ New group</a>}>
      {forceAll && session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2><p className="muted">This page is only for the super organizer.</p></section> : <>
        {err && <p className="flag">{err}</p>}
        <div className="a-stats">
          <div className="stat"><small>Groups</small><b>{list ? list.length : "–"}</b><span>{all ? "on the site" : "you’re in"}</span></div>
          <div className="stat"><small>Members</small><b>{list ? members : "–"}</b><span>across them</span></div>
          <div className="stat"><small>Secret Santas</small><b>{list ? list.reduce((n, g) => n + g.events, 0) : "–"}</b><span>run in groups</span></div>
          <div className="stat"><small>{all ? "You’re in" : "You’re admin of"}</small><b>{list ? list.filter(g => all ? g.member : g.role === "admin").length : "–"}</b><span>groups</span></div>
        </div>
        <section className="panel">
          <div className="panel-head"><div><h2>{all ? "Every group" : "Your groups"}</h2>
            <p>{all ? "Names and counts only. What’s inside a group (chat, tree, wishlists) stays with its members." : "Tap a name for the organizer view. The ↗ icon opens the group itself."}</p></div>
            {isSuper && <div className="seg-a" role="group" aria-label="Show">
              <button className={"btn sm" + (all ? " red" : "")} aria-pressed={all} onClick={() => setScope("all")}>All</button>
              <button className={"btn sm" + (all ? "" : " red")} aria-pressed={!all} onClick={() => setScope("mine")}>Mine</button></div>}</div>
          {!list ? <p className="empty">Loading…</p> : !list.length ? <div className="empty"><b>No groups yet</b><p>Start one for your family, friends or office.</p><a className="btn red" href="/groups?new=1">+ New group</a></div> :
            <div style={{ overflowX: "auto" }}><table className="org-table stack">
              <thead><tr><th>Group</th><th>Members</th><th>Admins</th><th>Secret Santas</th><th>Started</th></tr></thead>
              <tbody>{list.map(g => <tr key={g.id}>
                <td data-l="Group"><span className="gv-name">{g.member || isSuper ? <a href={`/organizer/groups/${g.slug}`}><b>{g.name}</b></a> : <b>{g.name}</b>}
                  {g.member && <a className="gv-go" href={`/g/${g.slug}`} aria-label={`Open ${g.name} (the group itself)`} title="Open the group">↗</a>}</span><div className="sub">{KIND[g.kind] || "Group"}{g.role === "admin" ? ", you’re an admin" : ""}{all && !g.member ? ", you’re not a member" : ""}</div></td>
                <td data-l="Members">{g.members}</td>
                <td data-l="Admins" className="muted">{g.admins || "–"}</td>
                <td data-l="Secret Santas">{g.events}</td>
                <td data-l="Started" className="muted">{fmtDate(g.created_at, false)}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
      </>}
    </AdminShell>
  );
}

// Organizer panel → Games and other contests (in your groups, or all of them for the super organizer).
export function GamesPage() {
  const [session] = useSession();
  const [scope, setAll] = useState(null);
  const all = !!(session && session.isSuper) && scope !== false;
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (session && session.signedIn) { setList(null); api(`/api/admin/games${all ? "?scope=all" : ""}`).then(r => setList(r.games)).catch(e => setErr(e.message)); } }, [session, all]);
  const today = new Date().toISOString().slice(0, 10);
  const lastDay = g => { const d = new Date(g.start_date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + (g.rounds - 1) * (g.interval_days || 1)); return d.toISOString().slice(0, 10); };
  const state = g => g.cancelled_at ? ["Cancelled", "grey"] : g.start_date > today ? ["Starts " + g.start_date, ""] : lastDay(g) < today ? ["Finished", "gold"] : ["Running", "red"];
  return (
    <AdminShell session={session} active="games" title={all ? "All games" : "Games in my groups"} crumb="Games" next="/organizer/games">
      {err && <p className="flag">{err}</p>}
      <section className="panel">
        <div className="panel-head"><div><h2>{all ? "Every game" : "Games in your groups"}</h2><p>Daily games run inside a group. Start one from the group’s Games tab.</p></div>
          {session && session.isSuper && <div className="seg-a" role="group" aria-label="Show">
            <button className={"btn sm" + (all ? " red" : "")} aria-pressed={all} onClick={() => setAll(true)}>All</button>
            <button className={"btn sm" + (all ? "" : " red")} aria-pressed={!all} onClick={() => setAll(false)}>Mine</button></div>}</div>
        {!list ? <p className="empty">Loading…</p> : !list.length ? <div className="empty"><b>No games yet</b><p>Open one of your groups and start a game from its Games tab.</p><a className="btn" href="/organizer/groups">My groups</a></div> :
          <div style={{ overflowX: "auto" }}><table className="org-table stack">
            <thead><tr><th>Game</th><th>Group</th><th>Rounds</th><th>Players</th><th>Status</th></tr></thead>
            <tbody>{list.map(g => { const [t, c] = state(g); return <tr key={g.id}>
              <td data-l="Game">{g.member ? <a href={`/g/${g.group_slug}/game/${g.id}`}><b>{g.name}</b></a> : <b>{g.name}</b>}<div className="sub">{GAME[g.kind] || g.kind}, from {fmtDay(g.start_date)}</div></td>
              <td data-l="Group">{g.member ? <a href={`/g/${g.group_slug}#games`}>{g.group_name}</a> : g.group_name}</td>
              <td data-l="Rounds">{g.rounds}{g.kind === "weekly" ? <span className="muted"> weeks</span> : g.rounds > 1 ? <span className="muted"> days</span> : null}</td>
              <td data-l="Players">{g.players}<span className="muted"> ({g.plays} plays)</span></td>
              <td data-l="Status"><span className={"pill " + c}>{t}</span></td>
            </tr>; })}</tbody>
          </table></div>}
      </section>
    </AdminShell>
  );
}
