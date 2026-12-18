"use client";
import { useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, fmtDate } from "../../components/ui";

// Organizer panel → Technical settings (super organizer). Read-only: what's set up, what runs when. Values are never shown.
export default function Settings() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (session && session.isSuper) api("/api/admin/settings").then(setD).catch(e => setErr(e.message)); }, [session]);
  return (
    <AdminShell session={session} active="settings" title="Technical settings" crumb="Settings" next="/organizer/settings">
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        {err && <p className="flag">{err}</p>}
        <section className="panel">
          <div className="panel-head"><div><h2>Setup</h2><p>Settings live in Vercel → Project → Settings → Environment Variables. This page only shows whether each one is there.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : <ul className="health wide">{d.env.map(e => <li key={e.key} className={e.set ? "ok" : e.required ? "bad" : "warn"}>
            <b>{e.what}</b><span>{e.set ? "Set" : e.required ? "Missing (needed)" : "Not set (optional)"}</span><code>{e.key}</code></li>)}</ul>}
          {d && <p className="muted" style={{ marginTop: ".8rem" }}>Claude: {d.ai ? "working" : "not answering"} · model {d.model}{d.region ? ` · server region ${d.region}` : ""}</p>}
        </section>
        <LandingLookPanel session={session} />
        <section className="panel">
          <div className="panel-head"><div><h2>Scheduled jobs</h2></div></div>
          {d && <table className="org-table stack"><thead><tr><th>Job</th><th>When</th><th>What it does</th></tr></thead>
            <tbody>{d.jobs.map(j => <tr key={j.name}><td data-l="Job"><b>{j.name}</b></td><td data-l="When">{j.when}</td><td data-l="What it does" className="muted">{j.does}</td></tr>)}</tbody></table>}
        </section>
        <div className="ov-grid">
          <section className="panel"><div className="panel-head"><div><h2>Latest blog activity</h2></div></div>
            {d && (d.blog.length ? <ul className="ov-plain">{d.blog.map((b, i) => <li key={i}><b>{b.action}</b><small>{fmtDate(b.at)} · {b.detail}</small></li>)}</ul> : <p className="empty">None yet.</p>)}</section>
          <section className="panel"><div className="panel-head"><div><h2>Latest phone notifications</h2></div></div>
            {d && (d.push.length ? <ul className="ov-plain">{d.push.map((p, i) => <li key={i}><b>{p.kind}</b><small>{fmtDate(p.at)} · {p.sent} sent{p.failed ? `, ${p.failed} failed` : ""}</small></li>)}</ul> : <p className="empty">None yet.</p>)}</section>
        </div>
      </>}
    </AdminShell>
  );
}

// 11 Dec 2026: the landing page's look has its own page now (Organizer panel → Looks).
function LandingLookPanel() {
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>Landing page look</h2><p>Moved to its own page: <a href="/organizer/looks">Organizer panel → Looks</a>.</p></div></div>
    </section>
  );
}
