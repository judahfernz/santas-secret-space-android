"use client";
import { useEffect, useState } from "react";
import AdminShell, { ContestRows } from "../AdminShell";
import { api, useSession, fmtDate } from "../../components/ui";

// Super organizer only: every organizer and every Secret Santa. Matches stay hidden here too.
export default function AllOrganizers() {
  const [session] = useSession();
  const [data, setData] = useState(null);
  const [owner, setOwner] = useState(null);
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (session && session.signedIn) api("/api/admin/organizers").then(setData).catch(e => setErr(e.message)); }, [session]);

  async function open(o) {
    setOwner(o); setList(null); window.scrollTo({ top: 0 });
    try {
      setList((await api(o.all ? "/api/admin/contests?scope=all" : `/api/admin/contests?owner=${encodeURIComponent(o.email)}`)).contests);
    } catch (e) { setErr(e.message); }
  }

  const title = owner ? (owner.all ? "Every Secret Santa" : `${owner.name || owner.email}`) : "All organizers";
  return (
    <AdminShell session={session} active="santas" title={title} next="/organizer/all"
      crumb={owner ? <a href="/organizer/all" onClick={e => { e.preventDefault(); setOwner(null); }}>← All organizers</a> : <a href="/organizer/santas">← All Secret Santas</a>}>
      {session && session.signedIn && !session.isSuper
        ? <section className="panel"><h2>Super organizer only</h2><p className="muted">This page is only for the super organizer.</p></section>
        : <>
          {err && <p className="flag">{err}</p>}
          {!owner && <>
            <div className="a-stats">
              <div className="stat"><small>Organizers</small><b>{data ? data.organizers.length : "–"}</b><span>running a Secret Santa</span></div>
              <div className="stat"><small>Secret Santas</small><b>{data ? data.totals.contests : "–"}</b><span>created in total</span></div>
              <div className="stat"><small>People joined</small><b>{data ? data.totals.entries : "–"}</b><span>sign-ups</span></div>
              <div className="stat"><small>Accounts</small><b>{data ? data.totals.users : "–"}</b><span>confirmed emails</span></div>
            </div>
            <section className="panel">
              <div className="panel-head"><div><h2>Organizers</h2><p>Open an organizer to see their Secret Santas. You can manage any of them, but nobody can see who drew whom.</p></div>
                <button className="btn sm" onClick={() => open({ all: true })}>See every Secret Santa</button></div>
              {!data ? <p className="empty">Loading…</p> : !data.organizers.length ? <p className="empty">No organizers yet.</p> :
                <div style={{ overflowX: "auto" }}><table className="org-table">
                  <thead><tr><th>Organizer</th><th>Secret Santas</th><th>People</th><th>Latest</th></tr></thead>
                  <tbody>{data.organizers.map(o => <tr key={o.email}>
                    <td><button onClick={() => open(o)}>{o.name || o.email}</button><div className="sub">{o.email}</div></td>
                    <td>{o.contests}{o.locked ? <span className="muted"> ({o.locked} drawn)</span> : null}</td>
                    <td>{o.people}</td>
                    <td className="muted">{fmtDate(o.last_contest, false)}</td>
                  </tr>)}</tbody>
                </table></div>}
            </section>
          </>}
          {owner && <section className="panel">
            <div className="panel-head"><div><h2>{owner.all ? "Every Secret Santa" : `${owner.name || owner.email}’s Secret Santas`}</h2>{!owner.all && <p>{owner.email}</p>}</div></div>
            <ContestRows list={list} showOwner={!!owner.all} />
          </section>}
        </>}
    </AdminShell>
  );
}
