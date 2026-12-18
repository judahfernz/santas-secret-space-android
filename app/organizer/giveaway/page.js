"use client";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession } from "../../components/ui";
import "../traffic/traffic.css";
import "./giveaway.css";

// Organizer panel → Giveaway (super organizer only, 16 Dec 2026): how the Christmas giveaway is going, and every
// person who entered. Entries come from the giveaway's own store (see app/api/admin/giveaway/route.js).
const n = v => Number(v || 0).toLocaleString("en-GB");
const when = iso => iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "–";
const dayLabel = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const FILTERS = [["all", "Everyone"], ["complete", "Finished both steps"], ["unfinished", "Step 1 only"], ["test", "Test entries"]];

function csv(rows) {
  const head = ["name", "email", "phone", "instagram", "tagged", "pin", "finished", "entered_ist", "finished_ist", "test"];
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [head.join(","), ...rows.map(e => [e.name, e.email, e.phone, e.handle, e.tagged, e.pin, e.complete ? "yes" : "no", when(e.enteredAt), when(e.completedAt), e.test ? "yes" : "no"].map(q).join(","))].join("\n");
}

export default function Giveaway() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const load = () => { setErr(""); api("/api/admin/giveaway").then(setD).catch(e => setErr(e.message)); };
  useEffect(() => { if (session && session.isSuper) load(); }, [session]);
  const t = d && d.totals;
  const left = d ? Math.max(0, Math.ceil((Date.parse(d.closes) - Date.now()) / 864e5)) : null;
  const rows = useMemo(() => {
    if (!d) return [];
    const s = q.trim().toLowerCase();
    return d.entries.filter(e => (filter === "test" ? e.test : !e.test) && (filter === "complete" ? e.complete : filter === "unfinished" ? !e.complete : true)
      && (!s || [e.name, e.email, e.phone, e.handle, e.tagged].some(v => String(v).toLowerCase().includes(s))));
  }, [d, filter, q]);
  const dmax = d ? Math.max(1, ...d.days.map(x => x.entries)) : 1;
  const download = () => {
    const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `giveaway-entries-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const k = (label, value, sub) => <div className="stat"><small>{label}</small><b>{value}</b><span>{sub}</span></div>;
  return (
    <AdminShell session={session} active="giveaway" title="Giveaway" crumb="Instagram" next="/organizer/giveaway"
      actions={<button className="btn sm" onClick={load}>Refresh</button>}>
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        {err && <p className="flag">{err}</p>}
        <p className="tr-note">The Christmas giveaway at <a href="https://santassecret.space/giveaway" target="_blank" rel="noopener">santassecret.space/giveaway</a>. {d ? `Prize: ${d.prize}. Entries close 24 Dec, 11:59 pm India time; winner drawn on 25 Dec.` : ""} Test entries are left out of the counts.</p>
        <div className="a-stats tr-kpis">
          {k("People entered", t ? n(t.entries) : "–", t ? `${n(t.today)} today` : "")}
          {k("Finished both steps", t ? n(t.complete) : "–", t && t.entries ? `${Math.round((t.complete / t.entries) * 100)}% can win` : "")}
          {k("Step 1 only", t ? n(t.unfinished) : "–", "need to add who they tagged and PIN")}
          {k("Gave an Instagram name", t ? n(t.withHandle) : "–", "so we can check the follow")}
          {k("Follow-up emails sent", t ? n(t.emailed) : "–", "waiting on the email key")}
          {k("Days left to enter", left != null ? n(left) : "–", "closes 24 Dec")}
        </div>
        <section className="panel">
          <div className="panel-head"><div><h2>Entries per day</h2><p>Darker part: finished both steps. India time.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : !d.days.length ? <p className="empty">No entries yet.</p> :
            <div className="gv-days" role="img" aria-label="Entries per day">{d.days.map(x =>
              <div key={x.day} className="gv-day" title={`${dayLabel(x.day)}: ${x.entries} entered, ${x.complete} finished`}>
                <span className="gv-num">{x.entries}</span>
                <div className="gv-bar" style={{ height: `${Math.max(4, (x.entries / dmax) * 100)}%` }}><i style={{ height: `${x.entries ? (x.complete / x.entries) * 100 : 0}%` }} /></div>
                <small>{dayLabel(x.day)}</small>
              </div>)}</div>}
        </section>
        <section className="panel">
          <div className="panel-head gv-head">
            <div><h2>Everyone who entered</h2><p>{d ? `${n(rows.length)} shown` : ""}</p></div>
            <div className="gv-tools">
              <label className="gv-search"><span className="sr">Search entries</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, email, Instagram…" /></label>
              <button className="btn sm" onClick={download} disabled={!rows.length}>Download CSV</button>
            </div>
          </div>
          <div className="seg-a gv-filters" role="group" aria-label="Show">{FILTERS.map(([v, l]) => <button key={v} className={"btn sm" + (filter === v ? " red" : "")} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>)}</div>
          {!d ? <p className="empty">Loading…</p> : !rows.length ? <p className="empty">Nobody here yet.</p> :
            <div className="gv-scroll"><table className="tr-table gv-table">
              <thead><tr><th>Name</th><th>Instagram</th><th>Tagged</th><th>Email</th><th>Mobile</th><th>PIN</th><th>Status</th><th>Entered</th></tr></thead>
              <tbody>{rows.map(e => <tr key={e.id}>
                <td><b>{e.name || "–"}</b></td>
                <td>{e.handle ? <a href={`https://www.instagram.com/${e.handle}/`} target="_blank" rel="noopener">@{e.handle}</a> : <span className="muted">–</span>}</td>
                <td>{e.tagged ? <a href={`https://www.instagram.com/${e.tagged}/`} target="_blank" rel="noopener">@{e.tagged}</a> : <span className="muted">–</span>}</td>
                <td className="gv-wrap">{e.email}</td>
                <td>{e.phone || "–"}</td>
                <td>{e.pin || "–"}</td>
                <td><span className={"gv-chip " + (e.complete ? "ok" : "wait")}>{e.complete ? "Finished" : "Step 1 only"}</span></td>
                <td className="num">{when(e.enteredAt)}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
        <section className="panel">
          <h2>Before the draw on 25 Dec</h2>
          <ol className="gv-steps">
            <li>Download the CSV of <b>Finished both steps</b> after entries close.</li>
            <li>For each one, check on Instagram that the account follows @santassecretspace and has a comment tagging someone on a giveaway reel.</li>
            <li>Pick one at random (screen-recorded), announce the username, and email the winner. They have 48 hours to reply.</li>
          </ol>
        </section>
      </>}
    </AdminShell>
  );
}
