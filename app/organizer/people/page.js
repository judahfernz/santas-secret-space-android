"use client";
// Organizer panel → People (22 Dec 2026, super organizer only). See app/api/admin/people/route.js.
import { useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession } from "../../components/ui";
import "./people.css";

const when = t => t ? new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "–";
const STEP = { signed_in: "Signed in", wish_added: "Added a wish", wish_removed: "Removed a wish", santa_joined: "Joined a Secret Santa", group_joined: "Joined a group", group_created: "Made a group", group_asked: "Asked to join a group" };

export default function People() {
  const [session] = useSession();
  const [q, setQ] = useState(""), [d, setD] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const find = async v => { if (String(v).trim().length < 2) return; setBusy(true); setErr("");
    try { setD(await api(`/api/admin/people?q=${encodeURIComponent(String(v).trim())}`)); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  const search = e => { e && e.preventDefault(); find(q); };
  useEffect(() => { if (!session || !session.isSuper) return; const s = new URLSearchParams(location.search).get("q"); if (s) { setQ(s); find(s); } }, [session && session.isSuper]); // eslint-disable-line react-hooks/exhaustive-deps
  const restore = async id => { try { await api("/api/admin/people", { body: { action: "restore", id } }); setMsg("Put back on their wishlist."); search(); } catch (x) { setMsg(x.message); } };
  return (
    <AdminShell session={session} active="people" title="People" crumb="Website" next="/organizer/people"
      sub="Find anyone by name or email: their accounts, groups, wishlist, anything removed from it, and what they did recently.">
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        <form className="panel pp-search" onSubmit={search}>
          <label htmlFor="pp-q">Name or email</label>
          <div className="pp-row"><input id="pp-q" className="field" value={q} onChange={e => setQ(e.target.value)} placeholder="Jessel" autoFocus />
            <button className="btn red" disabled={busy || q.trim().length < 2}>{busy ? "Looking…" : "Look up"}</button></div>
        </form>
        {err && <p className="panel">{err}</p>}
        {msg && <p className="panel" role="status">{msg}</p>}
        {d && !d.people.length && <section className="panel"><p>Nobody matches “{q}”.</p></section>}
        {d && d.people.length > 1 && <section className="panel pp-warn"><b>{d.people.length} accounts match.</b> If these are the same person, they may be signing in with a different email than before. A wishlist belongs to the account (the email), so the other account’s list looks empty.</section>}
        {d && d.people.map(p => <section key={p.id} className="panel pp-card">
          <h2>{p.name || "(no name)"} <small>{p.email}</small></h2>
          <p className="pp-meta">Account made {when(p.created)} · Last seen {when(p.seen && p.seen.last)} · {p.seen ? p.seen.visits : 0} visits tracked</p>
          <div className="pp-cols">
            <div><h3>Groups</h3>{p.groups.length ? <ul>{p.groups.map((g, i) => <li key={i}>{g.name} <small>{g.role}{g.left_at ? ` · left ${when(g.left_at)}` : ""}</small></li>)}</ul> : <p className="muted">None</p>}
              <h3>Secret Santas</h3>{p.contests.length ? <ul>{p.contests.map((c, i) => <li key={i}>{c.name} <small>{c.status}</small></li>)}</ul> : <p className="muted">None</p>}</div>
            <div><h3>Wishlist now ({p.wishes.length})</h3>{p.wishes.length ? <ul>{p.wishes.map(w => <li key={w.id}>{w.title} <small>{w.price ? `${w.price} · ` : ""}added {when(w.created_at)}</small></li>)}</ul> : <p className="muted">Empty</p>}
              <h3>Removed from the wishlist ({p.removed.length})</h3>
              {p.removed.length ? <ul>{p.removed.map(w => <li key={w.id} className="pp-rm"><span>{w.title} <small>removed {when(w.removed_at)} by {w.by_self ? "themselves" : w.by_name || "someone"}{w.restored_at ? ` · put back ${when(w.restored_at)}` : ""}</small></span>
                {!w.restored_at && <button className="btn sm" onClick={() => restore(w.id)}>Put back</button>}</li>)}</ul>
                : <p className="muted">Nothing recorded. Removals are kept from 22 Dec 2026 onwards.</p>}</div>
          </div>
          <h3>Activity</h3>{p.steps.length ? <table className="pp-t"><thead><tr><th>What</th><th className="num">Times</th><th>First</th><th>Last</th></tr></thead>
            <tbody>{p.steps.map(s => <tr key={s.name}><td>{STEP[s.name] || s.name}</td><td className="num">{s.n}</td><td>{when(s.first)}</td><td>{when(s.last)}</td></tr>)}</tbody></table> : <p className="muted">No tracked activity (tracking started 22 Dec 2026).</p>}
        </section>)}
      </>}
    </AdminShell>
  );
}
