"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer, Confirm } from "../../../components/ui";
import { myTz } from "../../games/common";
import SpinMachine from "../../games/SpinMachine";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import "../../groups.css";
import "../../games/games.css";
import "../../games/spin.css";

const dayName = iso => new Date(iso + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const sym = r => (typeof r === "string" ? r : r.initials);

// Daily Spin: one free pull a day. The server decides the result first; the reels then spin and land on it.
export default function SpinPage() {
  const { slug } = useParams();
  const [session] = useSession();
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const [tab, setTab] = useState("play");
  const load = useCallback(() => api(`/api/groups/${slug}/spin?tz=${encodeURIComponent(myTz())}`).then(r => { setS(r); setErr(null); }).catch(e => setErr(e.message)), [slug]);
  useEffect(() => { if (session && session.signedIn) load(); }, [session, load]);
  const g = s && s.game;
  const fresh = s && (!g || (g.status === "over" && !s.running && tab === "new"));
  return (
    <div className={"g-inner" + (g ? " in-game-tabs" : "")}>
      <TopBar session={session} minimal />
      {session && session.signedIn && <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: g ? g.name : "Daily Spin" }]} />}
      <Scene compact slim>
        <h1>{g ? g.name : "Daily Spin"}</h1>
        {g && <p className="lede">{g.status === "over" ? "It’s over. Here’s how it went." : `${g.reels.name} reels. One free pull a day, ${g.daysLeft} ${g.daysLeft === 1 ? "day" : "days"} to go.`}</p>}
        {g && <div className="tabs g-scene-tabs" role="tablist">{[["play", "Spin"], ["board", "Leaderboard"], ["how", "How it works"]].map(([k, l]) =>
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>}
      </Scene>
      <main className="page">
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/spin`} title="Sign in to spin" autoFocus /></section>}
        {err && <section className="card"><h2>Can’t open the Daily Spin</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {s && (!g || fresh) && <StartSpin s={s} slug={slug} onStarted={v => { setS({ ...s, game: v, running: true }); setTab("play"); }} />}
        {g && !fresh && tab === "play" && <Play g={g} slug={slug} group={s.group} running={s.running} setG={v => setS({ ...s, game: v })} onNew={() => setTab("new")} />}
        {g && tab === "board" && <Board g={g} />}
        {g && tab === "how" && <How g={g} />}
      </main>
      <Footer />
      {session && session.signedIn && <GroupTabLinks slug={slug} />}
    </div>
  );
}

function StartSpin({ s, slug, onStarted }) {
  const [name, setName] = useState("Daily Spin");
  const [len, setLen] = useState("month");
  const [days, setDays] = useState(14);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const monthDays = Math.round((Date.parse(s.defaults.end) - Date.parse(s.defaults.today)) / 864e5) + 1;
  async function go() {
    setBusy(true); setMsg(null);
    try { const r = await api(`/api/groups/${slug}/spin`, { body: { action: "start", name, tz: myTz(), days: len === "month" ? null : days } }); onStarted(r.game); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card sp-start">
      <div className="sp-cab small" aria-hidden="true"><div className="sp-window">{["🎄", "🎁", "⭐"].map((x, i) => <div key={i} className="sp-reel"><span>{x}</span></div>)}</div></div>
      <h2>Start a Daily Spin for {s.group.name}</h2>
      <p className="muted">Everyone gets one free pull a day. About 3 in 10 pulls win points, one person who pulled is drawn as the lucky one each day, and the big draw at the end picks the winners. Anyone in the group can play; you can end it early.</p>
      <label htmlFor="sp-n">Name</label>
      <input id="sp-n" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
      <fieldset className="sp-len"><legend>How long</legend>
        <label className="check"><input type="radio" name="len" checked={len === "month"} onChange={() => setLen("month")} /> Until {dayName(s.defaults.end)} ({monthDays} days)</label>
        <label className="check"><input type="radio" name="len" checked={len === "days"} onChange={() => setLen("days")} /> A number of days:
          <input type="number" min={3} max={62} value={days} disabled={len !== "days"} onChange={e => setDays(Math.max(3, Math.min(62, Number(e.target.value) || 3)))} aria-label="Number of days" style={{ width: "5rem", marginLeft: ".5rem" }} /></label>
      </fieldset>
      <p className="hint">Days run on your time zone ({myTz().replace(/_/g, " ")}). No money is involved: pulls are free and can’t be bought.</p>
      <button className="btn red" disabled={busy || !name.trim()} onClick={go}>{busy ? "Setting up…" : "Start the Daily Spin"}</button>
      <Msg m={msg} />
    </section>
  );
}

function Play({ g, slug, group, running, setG, onNew }) {
  const [msg, setMsg] = useState(null);
  const p = g.today.pull;
  const shareText = p ? `🎰 ${g.name} in ${group.name}, ${dayName(g.day)}: ${p.reels.map(sym).join(" ")} ${p.points ? `+${p.points} points` : "no match, ticket saved 🎟️"}${g.me.streak > 1 ? ` 🔥${g.me.streak}` : ""}` : "";
  return (
    <>
      {g.status === "over" && <Winners g={g} running={running} onNew={onNew} />}
      {g.status !== "over" && <section className="card sp-play">
        <SpinMachine g={g} slug={slug} setG={setG} />
        {p && <ShareResult text={shareText} url={typeof window !== "undefined" ? `${window.location.origin}/g/${slug}/spin` : ""} />}
      </section>}
      <section className="sp-stats">
        <div><b>{g.me.points}</b><span>points{g.me.rank ? `, #${g.me.rank}` : ""}</span></div>
        <div><b>🎟️ {g.me.tickets}</b><span>{g.me.chance ? `${g.me.chance}% of the big draw` : "tickets"}</span></div>
        <div><b>{g.me.streak ? `🔥 ${g.me.streak}` : "0"}</b><span>days in a row</span></div>
        <div><b>{g.today.players}</b><span>pulled today</span></div>
      </section>
      {g.luckyDays.length > 0 && <section className="card sp-lucky">
        <h3>🍀 Lucky ones</h3>
        <ul>{g.luckyDays.map(d => <li key={d.day}><span>{dayName(d.day)}</span><b>{d.isMe ? "You!" : d.name}</b><small>1 of {d.players}</small></li>)}</ul>
      </section>}
      {g.recent.length > 0 && <section className="card sp-recent">
        <h3>Recent wins</h3>
        <ul>{g.recent.map((r, i) => <li key={i}><span className="sp-mini">{r.reels.map((x, k) => <i key={k}>{sym(x)}</i>)}</span><b>{r.isMe ? "You" : r.name}</b><small>+{r.points}</small></li>)}</ul>
      </section>}
      <Msg m={msg} />
      {g.canEnd && g.status === "live" && <p className="center sp-end"><Confirm ask="End it now and draw the winners?" yes="Yes, end it" onConfirm={async () => {
        try { const r = await api(`/api/groups/${slug}/spin`, { body: { action: "end" } }); setG(r.game); } catch (e) { setMsg({ text: e.message, err: true }); }
      }}>End the Daily Spin early</Confirm></p>}
    </>
  );
}

function Winners({ g, running, onNew }) {
  return (
    <section className="card sp-winners">
      <h2>🏆 The big draw</h2>
      {g.winners.length ? <ol>{g.winners.map(w => <li key={w.place}><b>{w.isMe ? "You!" : w.name}</b><span>{w.tickets} of {w.total} tickets ({Math.round((w.tickets / w.total) * 100)}% chance)</span></li>)}</ol>
        : <p className="muted">Nobody pulled, so there was nothing to draw.</p>}
      {g.board[0] && <p>Most points: <b>{g.board[0].isMe ? "you" : g.board[0].name}</b> with {g.board[0].points}.</p>}
      {!running && <button className="btn red" onClick={onNew}>Start another Daily Spin</button>}
    </section>
  );
}

function Board({ g }) {
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Leaderboard</h2>
      {!g.board.length ? <p className="muted">Nobody has pulled yet.</p> :
        <div className="table-wrap"><table className="sp-table">
          <thead><tr><th>#</th><th>Name</th><th>Points</th><th>Tickets</th><th>Days</th><th>🍀</th></tr></thead>
          <tbody>{g.board.map((b, i) => <tr key={b.id} className={b.isMe ? "me" : ""}><td>{i + 1}</td><td>{b.isMe ? "You" : b.name}{b.jackpots ? ` ${"🎰".repeat(Math.min(3, b.jackpots))}` : ""}</td><td>{b.points}</td><td>{b.tickets}</td><td>{b.days}</td><td>{b.lucky || ""}</td></tr>)}</tbody>
        </table></div>}
      <p className="hint">Points decide the leaderboard. Tickets are chances in the big draw: {g.totalTickets} in the hat so far.</p>
    </section>
  );
}

function How({ g }) {
  const o = g.odds;
  return (
    <section className="card sp-how">
      <h2 style={{ marginTop: 0 }}>How it works</h2>
      <ul>
        <li><b>One free pull a day</b> each, from midnight to midnight on {g.tz.replace(/_/g, " ")} time. Pulls can’t be bought, and there’s no money anywhere.</li>
        <li><b>The real odds:</b> three of a kind {o.jackpot} in 100 pulls ({o.points.jackpot} points), a pair {o.pair} in 100 ({o.points.pair} points), no match the rest. The reels always show your real result.</li>
        <li><b>Family faces:</b> sometimes a jackpot is three faces of someone in the group, and they get {o.points.face} points too.</li>
        <li><b>Lucky one of the day:</b> after each day, one person who pulled is drawn at random for {o.points.daily} points. The more people pull, the longer the odds, but someone always wins.</li>
        <li><b>Tickets:</b> {o.tickets.pull} for every day you pull, {o.tickets.pair} more for a pair and {o.tickets.jackpot} more for a jackpot.</li>
        <li><b>The big draw</b> on the last day picks 1 winner (2 with 6 or more players, 3 with 12 or more), each with a chance equal to their share of the tickets. Nobody can win twice.</li>
        <li><b>Golden pull:</b> every 7 days in a row, your next pull counts double.</li>
        <li>Every pull and draw is decided on the server and kept on record.</li>
      </ul>
      <p className="muted">These reels: {g.reels.symbols.join(" ")} ({g.reels.name}). They change with the season and the group’s occasions.</p>
    </section>
  );
}

function ShareResult({ text, url }) {
  const [msg, setMsg] = useState(null);
  const full = `${text}\n${url}`;
  return (
    <div className="sp-share">
      {typeof navigator !== "undefined" && navigator.share && <button className="btn sm" onClick={() => navigator.share({ text, url }).catch(() => {})}>Share</button>}
      <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(full); setMsg({ text: "Copied." }); } catch { setMsg({ text: full }); } }}>Copy</button>
      <Msg m={msg} />
    </div>
  );
}
