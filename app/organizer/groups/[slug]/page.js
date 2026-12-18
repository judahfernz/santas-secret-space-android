"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AdminShell from "../../AdminShell";
import { api, useSession, fmtDate } from "../../../components/ui";
import "../group-view.css";

const KIND = { family: "👪 Family", company: "🏢 Company", friends: "🥂 Friends", other: "✨ Other" };
const GAME = { advent: "Advent calendar", weekly: "Weekly puzzle", once: "One-off challenge" };
const STATUS = { open: ["Sign-ups open", "green"], locked: ["Names drawn", "gold"], ended: ["Ended", "grey"] };

// Organizer panel → one group (9 Dec 2026): its people, Secret Santas and games, for members and the super organizer.
// "Open the group" goes to the group itself; chats, wishlists and the family tree stay there.
export default function GroupOrganizerView() {
  const { slug } = useParams();
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (session && session.signedIn) api(`/api/admin/groups/${encodeURIComponent(slug)}`).then(setD).catch(e => setErr(e.message)); }, [session, slug]);
  const g = d && d.group;
  const space = `/g/${slug}`;
  return (
    <AdminShell session={session} active="groups" title={g ? g.name : "Group"} crumb="Groups" next={`/organizer/groups/${slug}`}
      actions={g && g.member && <div className="gv-actions">
        <a className="btn red" href={space}>Open the group ↗</a>
        {g.role === "admin" && <a className="btn" href={`${space}#settings`}>Group settings</a>}
      </div>}>
      {err ? <section className="panel"><h2>Can’t open this group</h2><p className="muted">{err}</p><a className="btn" href="/organizer/groups">Back to groups</a></section>
        : !d ? <section className="panel"><p className="empty">Loading…</p></section> : <>
        <p className="gv-meta">{KIND[g.kind] || "Group"}, started {fmtDate(g.created_at, false)}{g.role === "admin" ? ", you’re an admin" : g.member ? "" : ", you’re not a member"}</p>
        <div className="a-stats">
          <div className="stat"><small>Members</small><b>{d.members.length}</b><span>{d.members.filter(m => m.role === "admin").length} admin{d.members.filter(m => m.role === "admin").length === 1 ? "" : "s"}</span></div>
          <div className="stat"><small>Without an account</small><b>{d.relatives}</b><span>children and relatives</span></div>
          <div className="stat"><small>Secret Santas</small><b>{d.events.length}</b><span>{d.events.filter(e => e.status !== "ended").length} running</span></div>
          <div className="stat"><small>Games</small><b>{d.games.length}</b><span>{d.games.filter(x => !x.cancelled).length} not cancelled</span></div>
        </div>

        <section className="panel">
          <div className="panel-head"><div><h2>Secret Santas</h2><p>Tap a name to manage it. The gift icon opens its Santa page.</p></div></div>
          {!d.events.length ? <p className="empty">No Secret Santas in this group yet.</p> :
            <div style={{ overflowX: "auto" }}><table className="org-table stack">
              <thead><tr><th>Secret Santa</th><th>People</th><th>Status</th><th>Organizer</th></tr></thead>
              <tbody>{d.events.map(e => <tr key={e.id}>
                <td data-l="Secret Santa"><span className="gv-name">
                  {e.canManage ? <a href={`/organizer/${e.id}`}><b>{e.name}</b></a> : <a href={`/c/${e.slug}`}><b>{e.name}</b></a>}
                  {e.canManage && <a className="gv-go" href={`/c/${e.slug}`} aria-label={`Open ${e.name}’s Santa page`} title="Open the Santa page">🎁</a>}
                </span>{e.joined && <span className="pill in">You’re in</span>}</td>
                <td data-l="People">{e.people}</td>
                <td data-l="Status"><span className={"pill " + ((STATUS[e.status] || [])[1] || "")}>{(STATUS[e.status] || [e.status])[0]}</span></td>
                <td data-l="Organizer" className="muted">{e.owner || "–"}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>

        <section className="panel">
          <div className="panel-head"><div><h2>People</h2><p>{g.member ? "Wishlists, the family tree and the chat are inside the group." : "Names only. What’s inside the group stays with its members."}</p></div>
            {g.role === "admin" && <a className="btn sm" href={`${space}#people`}>Invite people</a>}</div>
          <div style={{ overflowX: "auto" }}><table className="org-table stack">
            <thead><tr><th>Name</th><th>Role</th><th>Joined</th></tr></thead>
            <tbody>{d.members.map((m, i) => <tr key={i}>
              <td data-l="Name"><b>{m.name || "(no name yet)"}</b>{m.email && <div className="sub">{m.email}</div>}</td>
              <td data-l="Role">{m.role === "admin" ? <span className="pill gold">Admin</span> : "Member"}{m.until && <div className="sub">until {fmtDate(m.until, false)}</div>}</td>
              <td data-l="Joined" className="muted">{fmtDate(m.joined_at, false)}</td>
            </tr>)}</tbody>
          </table></div>
        </section>

        {d.games.length > 0 && <section className="panel">
          <div className="panel-head"><div><h2>Games</h2><p>Daily games run inside the group.</p></div></div>
          <div style={{ overflowX: "auto" }}><table className="org-table stack">
            <thead><tr><th>Game</th><th>Format</th><th>Starts</th></tr></thead>
            <tbody>{d.games.map(x => <tr key={x.id}>
              <td data-l="Game">{g.member ? <a href={`${space}/game/${x.id}`}><b>{x.name}</b></a> : <b>{x.name}</b>}{x.cancelled && <span className="pill grey" style={{ marginLeft: 6 }}>Cancelled</span>}</td>
              <td data-l="Format">{GAME[x.kind] || x.kind}, {x.rounds} {x.kind === "weekly" ? "weeks" : x.rounds === 1 ? "day" : "days"}</td>
              <td data-l="Starts" className="muted">{x.start_date}</td>
            </tr>)}</tbody>
          </table></div>
        </section>}
      </>}
    </AdminShell>
  );
}
