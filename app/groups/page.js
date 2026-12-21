"use client";
import { useEffect, useState } from "react";
import Scene from "../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer } from "../components/ui";
import { KIND_LABEL, KIND_ICON, MyBirthday } from "../g/shared";
import "../g/groups.css";

function CreateGroup({ mine, hasName, onMade }) {
  const [name, setName] = useState("");
  const [myName, setMyName] = useState("");
  const [kind, setKind] = useState("family");
  const [from, setFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function create() {
    setBusy(true); setMsg(null);
    try { const r = await api("/api/groups", { body: { name, kind, fromContestId: from || undefined, myName } }); onMade(r.slug); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card wrapped" id="start-group" style={{ scrollMarginTop: "6rem" }}>
      <h2>Start a group</h2>
      <p className="hint" style={{ marginTop: ".3rem" }}>A group stays together year after year. Start a Secret Santa in it any time, and everyone in the group hears about it.</p>
      {!hasName && <><label htmlFor="gm">Your name</label><input id="gm" value={myName} maxLength={60} onChange={e => setMyName(e.target.value)} placeholder="What the family calls you" /></>}
      <label htmlFor="gn">Group name</label>
      <input id="gn" value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="e.g. The D’Souza Family" />
      <label>What kind of group?</label>
      <div className="seg">{Object.entries(KIND_LABEL).map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND_ICON[k]} {l}</button>)}</div>
      {kind === "family" && <p className="hint">Family groups also get a family tree and a birthday calendar.</p>}
      {mine.length > 0 && <>
        <label htmlFor="gf">Start from a Secret Santa you run (optional)</label>
        <select id="gf" value={from} onChange={e => setFrom(e.target.value)}>
          <option value="">No, start empty</option>
          {mine.map(c => <option key={c.id} value={c.id}>{c.name} ({c.people} people)</option>)}
        </select>
        {from && <p className="hint">Everyone in it joins the group, and it becomes the group’s first Secret Santa. Nothing in it changes.</p>}
      </>}
      <button className="btn red wide" disabled={busy || !name.trim()} onClick={create}>{busy ? "Creating…" : "Create the group"}</button>
      <Msg m={msg} />
    </section>
  );
}

export default function GroupsPage() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [mine, setMine] = useState([]);
  const [err, setErr] = useState(null);
  const [wantNew, setWantNew] = useState(false);
  useEffect(() => { setWantNew(new URLSearchParams(window.location.search).get("new") === "1"); }, []);
  // From "Start a group" anywhere in the app: jump straight to the form.
  useEffect(() => {
    if (!wantNew || !d) return;
    const el = document.getElementById("start-group");
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(() => document.getElementById("gn")?.focus({ preventScroll: true }), 400); }
  }, [wantNew, d]);
  useEffect(() => {
    if (!session || !session.signedIn) return;
    api("/api/groups").then(setD).catch(e => setErr(e.message));
    api("/api/admin/contests").then(r => setMine((r.contests || []).filter(c => c.role === "owner" || c.role === "co"))).catch(() => {});
  }, [session]);
  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact>
        <h1>My groups</h1>
        <p className="lede">Your family, your team, your friends. Join once, then every Secret Santa and birthday happens in one place.</p>
      </Scene>
      <main className="page">
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next={wantNew ? "/groups?new=1" : "/groups"} title="Sign in to see your groups" autoFocus /></section>}
        {err && <section className="card"><p>{err}</p></section>}
        {d && <>
          <section className="card">
            <h2>Your groups</h2>
            {d.groups.length ? <ul className="g-list" style={{ marginTop: ".8rem" }}>{d.groups.map(g => <li key={g.slug}><a href={`/g/${g.slug}`}>
              <span className="g-ico" aria-hidden="true">{KIND_ICON[g.kind] || "🎁"}</span>
              <span className="g-t"><b>{g.name}</b><small>{KIND_LABEL[g.kind] || "Group"}, {g.members} {g.members === 1 ? "member" : "members"}{g.role === "admin" ? ", you’re an admin" : ""}</small></span>
              {g.waiting > 0 && <span className="g-nb">{g.waiting} to join</span>}
            </a></li>)}</ul>
              : <p className="muted" style={{ marginTop: ".5rem" }}>You’re not in a group yet. Groups are invite-only: ask someone to send you their group link, or start your own below.</p>}
          </section>
          {/* 21 Dec 2026: the Christmas planner covers all your groups, so it's reachable from here too. */}
          <a className="card g-planner" href="/planner" style={{ display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "inherit" }}>
            <span className="g-ico" aria-hidden="true">📅</span>
            <span className="g-t" style={{ flex: 1 }}><b>Christmas planner</b><small style={{ display: "block" }}>Gifts, plans and every Secret Santa day from all your groups, in one calendar</small></span>
            <span aria-hidden="true">›</span>
          </a>
          <div>
            <CreateGroup mine={mine} hasName={!!d.name} onMade={slug => { window.location.href = `/g/${slug}`; }} />
          </div>
        </>}
      </main>
      <Footer />
    </>
  );
}
