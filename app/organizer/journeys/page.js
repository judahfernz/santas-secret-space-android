"use client";
// Organizer panel → Journeys (22 Dec 2026, super organizer only): where people get stuck inside the app.
// Funnels (how many get from one step to the next), errors people were shown, taps that didn't respond, slow screens
// and server calls, where visits end, and any single visit step by step. See lib/journeys.js.
import { useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession } from "../../components/ui";
import "../traffic/traffic.css";
import "./journeys.css";

const RANGES = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]];
const n = v => Number(v || 0).toLocaleString("en-GB");
const secs = s => s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`;
const ms = v => v == null ? "–" : v < 1000 ? `${v} ms` : `${(v / 1000).toFixed(1)} s`;
const when = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
const SCREEN = { "/g/(group)": "Group · Home", "/g/(group)#games": "Group · Games", "/g/(group)#chat": "Group · Chat", "/g/(group)#people": "Group · People", "/g/(group)#me": "Group · Me",
  "/g/(group)/party": "Party and Christmas Eve games", "/g/(group)/poker": "Texas Hold’em", "/g/(group)/virar": "Virar", "/g/(group)/tombola": "Tombola", "/g/(group)/capsule": "Time capsule", "/g/(group)/wishes": "Wishes jar",
  "/c/(invite)": "Secret Santa page", "/g/join/(invite)": "Group invite link", "/groups": "My groups", "/planner": "Christmas planner", "/profile": "Profile", "/signin": "Sign in", "/go": "Opening the app" };
const sn = s => SCREEN[s] || SCREEN[String(s).replace(/#.*$/, "")] && `${SCREEN[String(s).replace(/#.*$/, "")]} (${String(s).split("#")[1]})` || s;

function Table({ title, sub, rows, cols, empty = "Nothing yet in this period." }) {
  return <section className="panel tr-panel">
    <div className="panel-head"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></div>
    {!rows ? <p className="empty">Loading…</p> : !rows.length ? <p className="empty">{empty}</p> :
      <table className="tr-table"><thead><tr>{cols.map((c, i) => <th key={i} className={i ? "num" : ""}>{c[0]}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c, j) => <td key={j} className={j ? "num" : ""}>{c[1](r)}</td>)}</tr>)}</tbody></table>}
  </section>;
}

function Funnel({ f }) {
  const top = Math.max(1, f.steps[0].n);
  return <div className="jr-funnel">
    <h3>{f.name}</h3>
    <ol>{f.steps.map((s, i) => {
      const prev = i ? f.steps[i - 1].n : null, drop = prev ? Math.round((1 - s.n / prev) * 100) : null;
      return <li key={i}><span className="jr-fl">{s.label}</span><span className="jr-fb"><i style={{ width: `${Math.max(2, s.n / top * 100)}%` }} /></span>
        <b>{n(s.n)}</b>{drop != null && prev > 0 && <em className={drop >= 50 ? "bad" : ""}>{drop > 0 ? `−${drop}%` : "kept all"}</em>}</li>;
    })}</ol>
  </div>;
}

function Visit({ id, onClose }) {
  const [ev, setEv] = useState(null);
  useEffect(() => { api(`/api/admin/journeys?session=${id}`).then(r => setEv(r.events)).catch(() => setEv([])); }, [id]);
  const ICON = { screen: "📄", tap: "👆", error: "⚠️", rage: "😤", crash: "💥", api: "⏱", perf: "🚀", leave: "↩︎" };
  return <section className="panel jr-visit">
    <div className="panel-head"><div><h2>One visit, step by step</h2><p>What they saw, tapped, and what went wrong, in order.</p></div><button className="btn sm" onClick={onClose}>Close</button></div>
    {!ev ? <p className="empty">Loading…</p> : <ol className="jr-steps">{ev.filter(e => e.kind !== "leave").map((e, i) => <li key={i} className={"k-" + e.kind}>
      <time>{new Date(e.at).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" })}</time><span aria-hidden="true">{ICON[e.kind] || "·"}</span>
      <span>{e.kind === "screen" ? <>Opened <b>{sn(e.screen)}</b></> : e.kind === "tap" ? <>Tapped <b>{e.name}</b></> : e.kind === "error" ? <>Was shown <b>“{e.props && e.props.msg}”</b> ({e.name})</>
        : e.kind === "rage" ? <>Tapped <b>{e.name}</b> again and again</> : e.kind === "crash" ? <>The page crashed: {e.props && e.props.msg}</> : e.kind === "api" ? <>{e.props && e.props.n} calls to {e.name}, about {ms(e.props && e.props.avg)}</>
        : e.kind === "perf" ? <>Page loaded in {ms(e.props && e.props.load)}</> : e.name}</span></li>)}</ol>}
  </section>;
}

export default function Journeys() {
  const [session] = useSession();
  const [days, setDays] = useState(7), [d, setD] = useState(null), [err, setErr] = useState(""), [visit, setVisit] = useState(null);
  useEffect(() => { if (session && session.isSuper) { setD(null); api(`/api/admin/journeys?days=${days}`).then(setD).catch(e => setErr(e.message)); } }, [session, days]);
  const o = d && d.overview;
  const k = (label, value, sub) => <div className="stat"><small>{label}</small><b>{value}</b><span>{sub}</span></div>;
  return (
    <AdminShell session={session} active="journeys" title="Journeys" crumb="Website" next="/organizer/journeys"
      actions={<div className="seg-a" role="group" aria-label="Period">{RANGES.map(([v, l]) => <button key={v} className={"btn sm" + (days === v ? " red" : "")} aria-pressed={days === v} onClick={() => setDays(v)}>{l}</button>)}</div>}>
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        {err && <p className="flag">{err}</p>}
        <p className="tr-note">What people do inside the app: screens, taps (the button’s label only, never anything typed), errors they were shown, slow screens, and key steps. Browsers set to “Do not track” are left out. Times are India time.</p>
        <div className="a-stats tr-kpis">
          {k("People", o ? n(o.users) : "–", "signed in")}
          {k("Visits", o ? n(o.sessions) : "–", o ? `${o.screensPerSession} screens each` : "")}
          {k("Typical visit", o ? secs(o.medianSecs) : "–", "median length")}
          {k("Errors shown", o ? n(o.errors) : "–", o ? `${n(o.crashes)} crashes` : "")}
          {k("Frustrated taps", o ? n(o.rage) : "–", "same spot, 3 times in a second")}
        </div>
        <section className="panel"><div className="panel-head"><div><h2>Funnels</h2><p>How many people get from each step to the next. Big drops (red) are where people get stuck.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : <div className="jr-funnels">{d.funnels.map(f => <Funnel key={f.key} f={f} />)}</div>}</section>
        <div className="tr-grid">
          <Table title="Errors people were shown" sub="The message, where, and how many people saw it." rows={d && d.errors} empty="No errors shown. 🎉"
            cols={[["Message", r => <><b>{r.msg || "Error"}</b><small className="jr-sub">{sn(r.screen)} · {r.route}{r.status ? ` · ${r.status}` : ""}</small></>], ["Times", r => n(r.n)], ["People", r => n(r.people)], ["Last", r => when(r.last)]]} />
          <Table title="Frustrated taps" sub="The same button tapped 3 times in a second: it was slow, or didn’t look like it worked." rows={d && d.rage} empty="None. 🎉"
            cols={[["Where", r => <><b>{r.name}</b><small className="jr-sub">{sn(r.screen)}</small></>], ["Times", r => n(r.n)], ["Visits", r => n(r.sessions)]]} />
          <Table title="Where visits end" sub="The last screen of each visit. A screen high here may be a dead end." rows={d && d.exits} cols={[["Screen", r => sn(r.screen)], ["Visits ended", r => n(r.n)]]} />
          <Table title="Slowest server calls" sub="Average and slowest, as people experienced them." rows={d && d.api && d.api.filter(r => r.calls > 0)}
            cols={[["Call", r => r.route], ["Calls", r => n(r.calls)], ["Average", r => <span className={r.avg > 1500 ? "jr-bad" : ""}>{ms(r.avg)}</span>], ["Slowest", r => ms(r.max)], ["Failed", r => n(r.errs)]]} />
          <Table title="Slowest pages" sub="Time until the page finished loading." rows={d && d.pages}
            cols={[["Screen", r => sn(r.screen)], ["Loads", r => n(r.n)], ["Average", r => <span className={r.load > 4000 ? "jr-bad" : ""}>{ms(r.load)}</span>], ["Slowest 10%", r => ms(r.p90)]]} />
          <Table title="Most used screens" rows={d && d.screens} cols={[["Screen", r => sn(r.screen)], ["Views", r => n(r.views)], ["People", r => n(r.people)], ["Time there", r => r.avg_ms ? secs(Math.round(r.avg_ms / 1000)) : "–"]]} />
          <Table title="Most tapped" rows={d && d.taps} cols={[["Button", r => <><b>{r.name}</b><small className="jr-sub">{sn(r.screen)}</small></>], ["Taps", r => n(r.n)]]} />
          <Table title="Crashes" rows={d && d.crashes} empty="No crashes. 🎉" cols={[["Error", r => <><b>{r.msg}</b><small className="jr-sub">{sn(r.screen)}</small></>], ["Times", r => n(r.n)], ["Last", r => when(r.last)]]} />
          <Table title="Devices" rows={d && d.devices} cols={[["Device", r => r.device || "Other"], ["Visits", r => n(r.n)]]} />
        </div>
        {visit && <Visit id={visit} onClose={() => setVisit(null)} />}
        <Table title="Recent visits" sub="Tap a visit to see it step by step." rows={d && d.sessions}
          cols={[["Who", r => <button className="linkbtn" onClick={() => { setVisit(r.session); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{r.name || "Signed out"}</button>], ["Started", r => when(r.start)],
            ["Length", r => secs(Math.round((new Date(r.last) - new Date(r.start)) / 1000))], ["Screens", r => n(r.screens)],
            ["Problems", r => r.errors || r.rage ? <span className="jr-bad">{r.errors} errors · {r.rage} frustrated</span> : "–"], ["Ended on", r => sn(r.ended)]]} />
      </>}
    </AdminShell>
  );
}
