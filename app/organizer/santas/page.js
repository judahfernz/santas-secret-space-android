"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell, { ContestRows } from "../AdminShell";
import { api, Msg, useSession, fmtDate } from "../../components/ui";

function NewContest({ needName, onCancel }) {
  const [f, setF] = useState({ name: "", budget: "", exchangeOn: "", place: "", closeAt: "", rules: "", organizerName: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function create() {
    if (needName && !f.organizerName.trim()) { setMsg({ text: "Add your name so people know who invited them.", err: true }); return; }
    setBusy(true);
    try {
      const r = await api("/api/admin/contests", { body: { ...f, closeAt: f.closeAt ? new Date(f.closeAt).toISOString() : "" } });
      window.location.href = `/organizer/${r.id}?new=1`;
    } catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="panel" id="new">
      <div className="panel-head"><div><h2>New Secret Santa</h2><p>You’ll get an invite link to share as soon as it’s created.</p></div></div>
      {needName && <><label className="first" htmlFor="on">Your name</label>
        <input id="on" maxLength={60} value={f.organizerName} onChange={e => setF({ ...f, organizerName: e.target.value })} placeholder="Shown on the invite, e.g. Judah" /></>}
      <label className={needName ? "" : "first"} htmlFor="cn">Name of your Secret Santa</label>
      <input id="cn" maxLength={80} autoFocus value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. D’Souza Family Christmas 2026" />
      <div className="grid2">
        <div><label htmlFor="cb">Budget</label><input id="cb" maxLength={40} value={f.budget} onChange={e => setF({ ...f, budget: e.target.value })} placeholder="e.g. ₹1,500" /></div>
        <div><label htmlFor="cd">Gift exchange day</label><input id="cd" type="date" value={f.exchangeOn} onChange={e => setF({ ...f, exchangeOn: e.target.value })} /></div>
      </div>
      <label htmlFor="cc">Draw names automatically on <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <input id="cc" type="datetime-local" value={f.closeAt} onChange={e => setF({ ...f, closeAt: e.target.value })} />
      <label htmlFor="cr">House rules <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <textarea id="cr" value={f.rules} onChange={e => setF({ ...f, rules: e.target.value })} placeholder={"e.g. Stick to the budget.\nWrap it and add a name tag."} />
      <div className="row" style={{ marginTop: "1rem" }}>
        <button className="btn red" disabled={busy || !f.name.trim()} onClick={create}>{busy ? "Creating…" : "Create and get my invite link"}</button>
        {onCancel && <button className="btn" onClick={onCancel}>Cancel</button>}
      </div>
      <Msg m={msg} />
    </section>
  );
}

// Organizer panel → Secret Santas. Organizers see theirs; the super organizer sees every one, with "Mine" and "By organizer" as filters.
export default function SantasPage() {
  const [session] = useSession();
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [showNew, setShowNew] = useState(false);
  const isSuper = !!(session && session.isSuper);
  const [scope, setScope] = useState(null);
  const all = isSuper && scope !== "mine";
  const load = useCallback(async () => {
    setList(null);
    try { setList((await api(all ? "/api/admin/contests?scope=all" : "/api/admin/contests")).contests); } catch (e) { setErr(e.message); }
  }, [all]);
  useEffect(() => { if (session && session.signedIn) load(); }, [session, load]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("new") === "1") setShowNew(true);
    // "New Secret Santa" in the sidebar, clicked while already on this page.
    const on = () => { setShowNew(true); window.scrollTo({ top: 0, behavior: "smooth" }); };
    window.addEventListener("ss-new-contest", on);
    return () => window.removeEventListener("ss-new-contest", on);
  }, []);

  const mine = list || [];
  const seg = isSuper && <div className="seg-a" role="group" aria-label="Show">
    <button className={"btn sm" + (all ? " red" : "")} aria-pressed={all} onClick={() => setScope("all")}>All</button>
    <button className={"btn sm" + (all ? "" : " red")} aria-pressed={!all} onClick={() => setScope("mine")}>Mine</button>
    <a className="btn sm" href="/organizer/all">By organizer</a></div>;
  const people = mine.reduce((n, c) => n + (c.people || 0), 0);
  const drawn = mine.filter(c => c.status === "locked").length;
  const upcoming = mine.filter(c => c.status === "open" && c.close_at && new Date(c.close_at) > new Date()).sort((a, b) => new Date(a.close_at) - new Date(b.close_at))[0];
  const first = session && session.profile && session.profile.name ? session.profile.name.split(/\s+/)[0] : "";
  const others = all ? [] : (session && session.contests || []).filter(j => !mine.some(c => c.slug === j.slug));

  return (
    <AdminShell session={session} active={showNew ? "new" : "santas"} title={all ? "All Secret Santas" : "My Secret Santas"} crumb={first ? `Hi ${first} 👋` : "Secret Santas"} pitch next={showNew ? "/organizer/santas?new=1" : "/organizer/santas"}
      actions={!showNew && <button className="btn red" onClick={() => { setShowNew(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>+ New Secret Santa</button>}>
      {err && <p className="flag">{err}</p>}
      {showNew && session && session.signedIn && <NewContest needName={!(session.profile && session.profile.name)} onCancel={() => { setShowNew(false); history.replaceState(null, "", "/organizer/santas"); }} />}

      <div className="a-stats">
        <div className="stat"><small>Secret Santas</small><b>{list ? mine.length : "–"}</b><span>{all ? "on the site" : "you run or help run"}</span></div>
        <div className="stat"><small>People joined</small><b>{list ? people : "–"}</b><span>across all of them</span></div>
        <div className="stat"><small>Names drawn</small><b>{list ? drawn : "–"}</b><span>of {mine.length}</span></div>
        <div className="stat"><small>Next draw</small><b>{upcoming ? fmtDate(upcoming.close_at, false).replace(/ \d{4}$/, "") : "–"}</b><span>{upcoming ? upcoming.name : "none scheduled"}</span></div>
      </div>

      <section className="panel">
        <div className="panel-head"><div><h2>{all ? "Every Secret Santa" : "Your Secret Santas"}</h2><p>Open one to manage people, the draw and settings.{all ? " Nobody, you included, can see who drew whom." : ""}</p></div>{seg}</div>
        {list && !list.length
          ? <div className="empty"><b>No Secret Santas yet</b><p>Create one, share the invite link, and draw names when everyone’s in.</p>
              <button className="btn red" onClick={() => setShowNew(true)}>+ New Secret Santa</button></div>
          : <ContestRows list={list} showOwner={all} joined={new Set((session && session.contests || []).map(c => c.slug))} />}
      </section>

      {others.length > 0 && <section className="panel">
        <div className="panel-head"><div><h2>Secret Santas you’ve joined</h2><p>Run by someone else. You’re taking part as a Santa.</p></div></div>
        <ul className="chip-list">{others.map(c => <li key={c.slug}><a href={`/c/${c.slug}`} style={{ color: "inherit" }}>{c.name}</a></li>)}</ul>
      </section>}
    </AdminShell>
  );
}
