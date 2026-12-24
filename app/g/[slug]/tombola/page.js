"use client";
import GameChat from "../../games/GameChat";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer, Confirm } from "../../../components/ui";
import { ClaimSpot, useTombola, Cage, useMarks, Ticket, Pattern, useWinFlash, WinFlash, callOf, Chart, LuckyDraw } from "../../games/Tombola";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import "../../groups.css";
import { LiveShare } from "../../games/LiveShare";
import "../../games/games.css";
import "../../games/tombola.css";
import { usePlayMode, PlayButton, PlayBar, GameTools } from "../../games/PlayMode";
import TombolaShow from "../../games/TombolaShow";

// Live Tombola (Housie): the caller rolls, everyone watches the same ball pop out and crosses it off their tickets.
export default function TombolaPage() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Live Tombola</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/tombola`} title="Sign in to play Live Tombola" autoFocus /></section>}
        </main>
      </> : <Game slug={slug} />}
      <Footer />
    </>
  );
}

function Game({ slug }) {
  const [s, setS, err] = useTombola(slug);
  const [tab, setTab] = useState("play");
  const [fresh, setFresh] = useState(false);
  const g = s && s.game;
  const flash = useWinFlash(g);
  const showSetup = s && (!g || (g.status === "over" && fresh));
  const pm = usePlayMode("tombola-" + slug);   // full screen on a phone (17 Dec 2026)
  const [watch, setWatch] = useState(false);
  useEffect(() => { setWatch(new URLSearchParams(window.location.search).get("watch") === "1"); }, []);
  useEffect(() => { if (pm.on) setTab("play"); }, [pm.on]);
  const inGame = !!(g && !showSetup && !watch);
  return (
    <div className={"g-inner" + (inGame ? " in-game" : "")}>
      <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: g && !showSetup ? g.name : "Live Tombola" }]} />
      <Scene compact slim>
        <h1>{g && !showSetup ? g.name : "Live Tombola"}</h1>
        {g && !showSetup && <p className="lede">{g.status === "open" ? `${g.caller} is calling. Take your tickets before the first ball.` : g.status === "live" ? `${g.caller} is calling. Ball ${g.calls.length} of 90.` : "Game over. Here’s how it went."}</p>}
        {g && !showSetup && !watch && <div className="tabs g-scene-tabs" role="tablist">{[["play", "Play"], ["board", "Board"], ["how", "How it works"]].map(([k, l]) =>
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>}
      </Scene>
      <main className="page tb-page">
        {err && !s && <section className="card"><h2>Can’t open Live Tombola</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Polishing the cage…</span></p></section>}
        {/* 19 Dec 2026 (Judah): the watch screen (for a TV or laptop) is one tap away inside the game, not only on Home. */}
        {inGame && !pm.on && <GameTools onFull={tab === "play" && g.status !== "over" ? pm.enter : null}
          right={<a className="gt-full gt-watch" href={`/g/${slug}/tombola?watch=1`} target="_blank" rel="noopener" title="Open the big-screen view for a TV or laptop" aria-label="Watch on TV">👀<span className="gt-wl"> Watch on TV</span></a>}>
          <div className="seg gt-tabs" role="tablist">{[["play", "Play"], ["board", "Board"], ["how", "How it works"]].map(([k, l]) =>
            <button key={k} type="button" role="tab" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
        </GameTools>}
        {showSetup && <Setup s={s} slug={slug} onMade={r => { setS({ ...s, ...r }); setFresh(false); setTab("play"); }} />}
        {g && !showSetup && watch && <TombolaShow g={g} />}
        {g && !showSetup && !watch && tab === "play" && <Play g={g} slug={slug} setS={r => setS({ ...s, ...r })} onNew={() => setFresh(true)} pm={pm} />}
        {g && !showSetup && !watch && tab === "board" && <Board g={g} />}
        {g && !showSetup && !watch && tab === "how" && <How g={g} />}
      </main>
      <WinFlash flash={flash} />
      <GroupTabLinks slug={slug} />
    </div>
  );
}

function Setup({ s, slug, onMade }) {
  const [name, setName] = useState("Live Tombola");
  const [picked, setPicked] = useState(new Set(s.defaults));
  const [fh, setFh] = useState(1);
  const [max, setMax] = useState(6);
  const [mine, setMine] = useState(0);
  const [mode, setMode] = useState("room");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const flip = k => setPicked(p => { const x = new Set(p); x.has(k) ? x.delete(k) : x.add(k); return x; });
  async function go() {
    setBusy(true); setMsg(null);
    try { onMade(await api(`/api/groups/${slug}/tombola`, { body: { action: "create", name, prizes: [...picked], fullHouses: fh, maxTickets: max, tickets: mine || undefined, mode } })); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card tb-setup">
      <h2>Call a Live Tombola for {s.group.name}</h2>
      <p className="muted">You roll the cage and everyone crosses the numbers off on their phone. Everyone gets a notification to take their tickets.</p>
      <fieldset className="tb-modes"><legend>How are you playing?</legend>
        {[["room", "🏠 Together in one room", "You read each number out loud first. Players see it on their phone only when you roll the next ball. Nobody is told they’ve won: they have to call out, and you check their ticket here."],
          ["online", "📱 Everyone on their phones", "Each ball pops out on every phone at the same moment, and prizes are found and announced automatically. Best when people are in different places."]].map(([k, t, d]) =>
          <label key={k} className={"tb-mode" + (mode === k ? " on" : "")}><input type="radio" name="tb-mode" checked={mode === k} onChange={() => setMode(k)} /><span><b>{t}</b><small>{d}</small></span></label>)}
      </fieldset>
      <label htmlFor="tb-n">Name</label>
      <input id="tb-n" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
      <fieldset className="tb-prizes"><legend>Prizes (as well as Full house)</legend>
        {s.catalog.map(p => (
          <label key={p.key} className={"tb-prize-pick" + (picked.has(p.key) ? " on" : "")}>
            <input type="checkbox" checked={picked.has(p.key)} onChange={() => flip(p.key)} />
            <Pattern p={p} />
            <span><b>{p.name}</b>{p.alt && <small className="notranslate"> ({p.alt})</small>}<small>{p.how}</small></span>
          </label>
        ))}
      </fieldset>
      <fieldset className="seg-field"><legend>Full house</legend>
        <div className="seg" role="radiogroup">{[[1, "1 full house"], [2, "2 full houses"]].map(([v, l]) =>
          <button key={v} type="button" role="radio" aria-pressed={fh === v} aria-checked={fh === v} onClick={() => setFh(v)}>{l}</button>)}</div>
        <p className="hint">With 2, the game carries on after the first full house until a second ticket is full.</p>
      </fieldset>
      <fieldset className="seg-field"><legend>Tickets each, at most</legend>
        <div className="seg" role="radiogroup">{[1, 2, 3, 4, 5, 6].map(v =>
          <button key={v} type="button" role="radio" aria-pressed={max === v} aria-checked={max === v} onClick={() => setMax(v)}>{v}</button>)}</div>
        <p className="hint">Each ticket has 15 numbers. 6 tickets make a full sheet with every number from 1 to 90 once.</p>
      </fieldset>
      <fieldset className="seg-field"><legend>Your own tickets</legend>
        <div className="seg" role="radiogroup">{[0, 1, 2, 3, 4, 5, 6].filter(v => v <= max).map(v =>
          <button key={v} type="button" role="radio" aria-pressed={mine === v} aria-checked={mine === v} onClick={() => setMine(v)}>{v === 0 ? "Just calling" : v}</button>)}</div>
      </fieldset>
      <button className="btn red" disabled={busy || !name.trim()} onClick={go}>{busy ? "Setting up…" : "Open for tickets"}</button>
      <Msg m={msg} />
    </section>
  );
}

function Play({ g, slug, setS, onNew, pm }) {
  const called = new Set(g.calls.map(c => c.num));
  const m = useMarks(g.id);
  const { marks, toggle, setAuto } = m;
  // Players cross off every number themselves (that's the game); only the caller can have them marked automatically.
  const auto = g.isCaller && m.auto;
  const [msg, setMsg] = useState(null);
  const act = async (action, extra = {}) => {
    setMsg(null);
    try { const r = await api(`/api/groups/${slug}/tombola`, { body: { action, ...extra } }); setS({ game: r.game, open: r.open }); return r; } catch (e) { setMsg({ text: e.message, err: true }); return null; }
  };  const roller = useRoll(g, act);

  const winsOf = id => g.prizes.filter(p => p.winners.some(w => w.isMe && w.ticket === id)).map(p => p.name);
  const callNo = g.turning ? g.turning.seq : (g.rolled ?? g.calls.length);
  return (
    <>
      <PlayBar title={g.name} sub={g.status === "over" ? "Game over" : callNo ? `Call ${callNo} of 90` : g.isCaller ? "You’re calling" : `${g.caller} is calling`} onExit={pm.exit} />
      {g.status === "over" && <Results g={g} onNew={onNew} act={act} />}
      <section className="card tb-live">
        {g.status !== "over" && <GameChat slug={slug} kind="tombola" id={g.id} />}
        <Cage g={g} side={g.isCaller && g.status !== "over" ? <RollBox g={g} act={act} r={roller} /> : null} />
        {g.isCaller && g.status !== "over" && <Caller g={g} act={act} slug={slug} setS={setS} r={roller} />}
        {!g.isCaller && !g.calls.length && g.status !== "over" && <p className="muted center">{g.closed ? `Entries are closed. Waiting for ${g.caller} to roll the first ball…` : `Waiting for ${g.caller} to roll the first ball…`}</p>}
        <Recent g={g} chart={!(g.isCaller && g.status !== "over")} />
        {g.mode === "room" && !g.isCaller && g.status !== "over" && <p className="tb-roomnote">🏠 Listen to {g.caller}: each number shows here when the next ball is rolled. Got a prize? <b>Stand up and call it out!</b> Nobody is told automatically.</p>}
      </section>
      <div className="tb-rest">
      <Msg m={msg} />
      {g.canJoin && <Join g={g} act={act} />}
      {g.tickets.length > 0 && <section className="tb-mine">
        <div className="tb-mine-head"><h2>Your tickets</h2>
          {g.isCaller && <label className="check"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Mark for me</label>}</div>
        {!auto && <p className="hint on-page">{g.mode === "room" ? "Tap a number to cross it off as soon as you hear it." : "Tap a number to cross it off. Called numbers you haven’t crossed off glow softly."}</p>}
        {g.spotlight && !g.isCaller && <ClaimSpot s={g.spotlight} called={called} />}
        <div className="tb-tickets">{g.tickets.map(t => <Ticket key={t.id} t={t} called={called} marks={marks} toggle={toggle} auto={auto} wins={winsOf(t.id)} room={g.mode === "room"} />)}</div>
      </section>}
      <Prizes g={g} />
      </div>
    </>
  );
}

// The caller's controls, kept short so they fit on one phone screen with the cage (18 Dec 2026):
// the ball to read out on one line, the big Roll button, then one row: View chart · Someone called out? · End game.
// "Someone called out?" opens the check right under that row and closes itself once the caller decides.
// The caller's roll (with Auto roll), shared by the roll button beside the globe and the Auto picker below it.
function useRoll(g, act) {
  const [autoRoll, setAutoRoll] = useState(0);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const roll = async () => { if (busy || g.turning) return; setBusy(true); await act("roll"); setBusy(false); };
  useEffect(() => {
    if (!autoRoll || g.status === "over") return;
    ref.current = setInterval(() => { if (!document.hidden) roll(); }, autoRoll * 1000);
    return () => clearInterval(ref.current);
  }, [autoRoll, g.status]); // eslint-disable-line react-hooks/exhaustive-deps
  return { roll, busy, autoRoll, setAutoRoll };
}
// Beside the globe: the number to read out (in the room) and the big roll button.
function RollBox({ g, act, r }) {
  const room = g.mode === "room", started = g.calls.length > 0;
  return (
    <div className="tb-rollbox">
      {room && g.held && !g.turning && <div className="tb-held" role="status"><b>Say it out loud: {g.held.num}</b>
        <button type="button" className="btn sm" onClick={() => act("show")}>Show now</button></div>}
      <button className="btn red big tb-roll" disabled={r.busy || !!g.turning} onClick={r.roll}>{g.turning ? "Rolling…" : started ? "Roll the next ball" : "Roll the first ball"}</button>
    </div>
  );
}

function Caller({ g, act, slug, setS, r }) {
  const { autoRoll, setAutoRoll } = r;
  const [panel, setPanel] = useState("");   // "", "claim" or "chart"
  const room = g.mode === "room";
  const started = g.calls.length > 0;
  return (
    <div className="tb-caller">
      <div className={"ctrl-row tb-ctrl" + (room ? "" : " online")}>
        {started && <button type="button" className={"btn sm" + (panel === "chart" ? " on" : "")} aria-expanded={panel === "chart"} onClick={() => setPanel(panel === "chart" ? "" : "chart")}>View chart</button>}
        {room && started && <button type="button" className={"btn sm gold" + (panel === "claim" ? " on" : "")} aria-expanded={panel === "claim"} onClick={() => setPanel(panel === "claim" ? "" : "claim")}>Called out?</button>}
        {!room && <label className="tb-auto">Auto <select value={autoRoll} onChange={e => setAutoRoll(Number(e.target.value))}>
          <option value={0}>Off</option><option value={8}>8 s</option><option value={12}>12 s</option><option value={20}>20 s</option>
        </select></label>}
        <Confirm className="btn sm" ask="End the game now? Prizes not yet won stay unwon." yes="Yes, end it" onConfirm={() => act("end")}>End game</Confirm>
      </div>
      {panel === "claim" && <Claims g={g} slug={slug} setS={setS} onDone={() => setPanel("")} />}
      {panel === "chart" && <Chart g={g} onClose={() => setPanel("")} />}
      {!started && <Entries g={g} act={act} />}
      {started && <Notify act={act} slim />}
    </div>
  );
}

// Before the first ball (caller only): who has joined and with how many tickets, Notify everyone, and
// Close entries and start.
function Entries({ g, act }) {
  return (
    <div className="tb-entries">
      <div className="tb-entries-head"><b>{g.players.length} {g.players.length === 1 ? "person has" : "people have"} joined</b><small>{g.totalTickets} {g.totalTickets === 1 ? "ticket" : "tickets"} in all</small></div>
      {g.players.length > 0 ? <ul className="tb-joined">{g.players.map((p, i) => <li key={i}><span>{p.isMe ? `${p.name} (you)` : p.name}</span><i>{p.tickets}</i></li>)}</ul>
        : <p className="hint" style={{ margin: ".3rem 0" }}>Nobody yet. Tap Notify everyone so they get a link straight to this game.</p>}
      <Notify act={act} />
      {g.closed ? <p className="tb-closed">🔒 Entries are closed. Roll the first ball when you’re ready.</p>
        : <Confirm className="btn gold wide" danger={false} ask={`Close entries with ${g.players.length} ${g.players.length === 1 ? "player" : "players"} and ${g.totalTickets} ${g.totalTickets === 1 ? "ticket" : "tickets"}? Nobody can take tickets after this.`} yes="Close and start" onConfirm={() => act("close")}>Close entries and start the game</Confirm>}
    </div>
  );
}
function Notify({ act, slim = false }) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  return <div className={"tb-notify" + (slim ? " slim" : "")}>
    <LiveShare game="Live Tombola" label="Share the game" />
    <button type="button" className="btn sm" disabled={busy} onClick={async () => { setBusy(true); setDone(""); const r = await act("notify"); if (r && r.notified) setDone(`Sent to ${r.notified.people} ${r.notified.people === 1 ? "person" : "people"} (phone, and ${r.notified.emails} ${r.notified.emails === 1 ? "email" : "emails"}).`); setBusy(false); }}>{busy ? "Sending…" : "📣 Notify everyone"}</button>
    {(!slim || done) && <small>{done || "A phone notification and an email with a link straight to this game."}</small>}
  </div>;
}

function Recent({ g, chart: showChart = true }) {
  const [chart, setChart] = useState(false);
  const last5 = (g.turning ? g.calls.slice(-5) : g.calls.slice(-6, -1)).reverse();
  if (!g.calls.length) return null;
  return <>
    <div className="tb-recent">{last5.length > 0 && <><span>Before that:</span>{last5.map(c => <i key={c.seq} className={"tb-chip b" + (c.num % 5)}>{c.num}</i>)}</>}
      {showChart && <button type="button" className="btn sm tb-chartbtn" onClick={() => setChart(true)}>View chart</button>}</div>
    {chart && <Chart g={g} onClose={() => setChart(false)} />}
  </>;
}

// In the room: someone calls out a prize. The caller picks who and which prize; the server checks their tickets
// against every ball rolled so far. Then Give the prize (it's announced to everyone) or Not this time.
function Claims({ g, slug, setS, onDone }) {
  const [who, setWho] = useState("");
  const [prize, setPrize] = useState("");
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const latest = g.calls.length ? g.calls[g.calls.length - 1].seq : 0;
  // Prizes still to win, plus any won on this very ball (a second person calling out shares it).
  const keys = [...new Set(g.prizes.filter(p => !p.winners.length || p.winners.some(w => w.ball === latest)).map(p => p.key))];
  const nameOfPrize = k => (g.prizes.find(p => p.key === k && !p.winners.length) || g.prizes.find(p => p.key === k)).name;
  async function run(body) {
    setBusy(true); setMsg(null);
    try { const r = await api(`/api/groups/${slug}/tombola`, { body }); setS({ game: r.game, open: r.open }); return r; }
    catch (e) { setMsg({ text: e.message, err: true }); return null; }
    finally { setBusy(false); }
  }
  const pname = who ? (g.players.find(p => p.id === who) || {}).name : "";
  const ago = c => c.atSeq - c.completedSeq;
  return (
    <div className="tb-claims" role="region" aria-label="Check a claim">
      <p className="hint">Checked against every ball so far, including the one you just read out. Nobody sees it until you give the prize.</p>
      <div className="tb-claim-form">
        <select aria-label="Who called out" value={who} onChange={e => { setWho(e.target.value); setCheck(null); }}>
          <option value="">Who called out?</option>{g.players.map(p => <option key={p.id} value={p.id}>{p.isMe ? `${p.name} (you)` : p.name}</option>)}
        </select>
        <select aria-label="Which prize" value={prize} onChange={e => { setPrize(e.target.value); setCheck(null); }}>
          <option value="">Which prize?</option>{keys.map(k => <option key={k} value={k}>{nameOfPrize(k)}</option>)}
        </select>
        <button className="btn red" disabled={busy || !who || !prize || !latest} onClick={async () => { const r = await run({ action: "claim", userId: who, prize }); if (r) setCheck(r.check); }}>Check the ticket</button>
      </div>
      {check && <div className={"tb-check " + (check.valid ? "ok" : "no")} role="status">
        {check.valid ? <>
          <b>✓ {pname}’s ticket {check.ticket} has {nameOfPrize(prize)}.</b>
          <span>{ago(check) === 0 ? "Completed on this ball." : `Completed on ball ${check.completedSeq}, ${ago(check)} ${ago(check) === 1 ? "ball" : "balls"} ago. Your call whether that’s too late.`}{check.sharing ? " Someone was already given it on this ball, so they’d share it." : ""}</span>
          <div className="row"><button className="btn gold" disabled={busy} onClick={async () => { if (await run({ action: "decide", id: check.id, give: true })) { setCheck(null); setWho(""); setPrize(""); onDone && onDone(); } }}>Give the prize</button>
            <button className="btn" disabled={busy} onClick={async () => { if (await run({ action: "decide", id: check.id, give: false })) { setCheck(null); onDone && onDone(); } }}>Not this time</button></div>
        </> : <>
          <b>✗ Not yet: {pname} doesn’t have {nameOfPrize(prize)}.</b>
          <span>Closest is ticket {check.ticket}, which still needs {check.missing.join(", ")}. Nothing has been given.</span>
          <div className="row"><button className="btn" disabled={busy} onClick={async () => { if (await run({ action: "decide", id: check.id, give: false })) { setCheck(null); onDone && onDone(); } }}>Let it go</button>
            <button className="btn red" disabled={busy} onClick={async () => { if (await run({ action: "decide", id: check.id, give: false, cancel: true })) { setCheck(null); setWho(""); setPrize(""); onDone && onDone(); } }}>Cancel ticket {check.ticket}</button></div>
          <small>A false call? Cancelling ticket {check.ticket} means it can’t win anything for the rest of the game. {pname} still sees it, marked Cancelled.</small>
        </>}
      </div>}
      <Msg m={msg} />
      {g.claims && g.claims.length > 0 && <details className="tb-claimsofar"><summary>Claims so far ({g.claims.length})</summary><ul className="tb-claimlog">{g.claims.map(c => <li key={c.id}>
        <span>{c.valid ? "✓" : "✗"} <b>{c.name}</b> · {(g.prizes.find(p => p.key === c.prize && p.place === c.place) || {}).name || c.prize} · ball {c.atSeq}{c.ticket ? ` · ticket ${c.ticket}` : ""}</span>
        <small>{c.decision === "given" ? "Given" : c.decision === "cancelled" ? "Ticket cancelled" : c.decision === "refused" ? (c.valid ? "Not given" : "Didn’t have it") : "Waiting"}</small></li>)}</ul></details>}
    </div>
  );
}

function Join({ g, act }) {
  const have = g.tickets.length;
  const [n, setN] = useState(Math.max(have + 1, 1));
  if (have >= g.maxTickets) return null;
  return (
    <section className="card tb-join">
      <h2>{have ? "Take more tickets" : "Take your tickets"}</h2>
      <div className="seg" role="radiogroup" aria-label="How many tickets">{Array.from({ length: g.maxTickets }, (_, i) => i + 1).filter(v => v > have).map(v =>
        <button key={v} type="button" role="radio" aria-pressed={n === v} aria-checked={n === v} onClick={() => setN(v)}>{v}</button>)}</div>
      <p className="hint">{n === 6 ? "A full sheet: every number from 1 to 90 is on one of your tickets." : `${n * 15} numbers to watch.`} Free, and you can add more until the first ball.</p>
      <button className="btn gold" onClick={() => act("join", { tickets: n })}>Take {n} {n === 1 ? "ticket" : "tickets"}</button>
    </section>
  );
}

function Prizes({ g }) {
  return (
    <section className="card tb-prizelist">
      <h2>Prizes</h2>
      <ul>{g.prizes.map(p => (
        <li key={p.key + p.place} className={p.winners.length ? "won" : ""}>
          <Pattern p={p} />
          <span className="tb-pz"><b>{p.name}</b>{p.alt && <small className="notranslate"> {p.alt}</small>}</span>
          <span className="tb-pw">{p.winners.length ? p.winners.map((w, i) => <b key={i}>{w.isMe ? "You!" : w.name}<small> · ball {w.ball}</small></b>) : <small className="muted">Not won yet</small>}</span>
        </li>
      ))}</ul>
    </section>
  );
}

function Results({ g, onNew, act }) {
  const winners = g.prizes.filter(p => p.winners.length);
  const d = g.draw;
  return (
    <section className="card tb-results">
      <h2>🏆 Game over</h2>
      {/* 24 Dec 2026 (Judah): the lucky draw. It shows on everyone's phone and on the watch screen. */}
      {d && <LuckyDraw d={d} />}
      {g.isCaller && !d && act && <div className="tb-draw-ask">
        <p><b>🪣 Lucky draw</b><br />All {g.entries} {g.entries === 1 ? "ticket goes" : "tickets go"} into the bucket and one wins. Put the watch screen on first: everyone sees the bucket shake.</p>
        <button className="btn red wide" onClick={() => act("draw")}>Do the lucky draw</button>
      </div>}
      {g.isCaller && d && !d.spinning && act && <p className="center"><Confirm className="linkbtn" ask={`Draw again? ${d.winner.name}’s win is replaced by a new draw from the same bucket. Use this if the winner isn’t here.`} yes="Draw again" onConfirm={() => act("draw")}>Draw again</Confirm></p>}
      {winners.length ? <ul>{winners.map(p => <li key={p.key + p.place}><span>{p.name}</span><b>{p.winners.map(w => (w.isMe ? "You" : w.name)).join(", ")}</b></li>)}</ul>
        : <p className="muted">No prizes were won.</p>}
      <p className="muted">{g.calls.length} balls were called. {g.players.length} played.</p>
      <button className={g.isCaller && !d ? "btn" : "btn red"} onClick={onNew}>Call another game</button>
    </section>
  );
}

function Board({ g }) {
  const called = new Set(g.calls.map(c => c.num));
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>All 90 numbers</h2>
      <div className="tb-board">{Array.from({ length: 90 }, (_, i) => i + 1).map(n => <span key={n} className={called.has(n) ? (n === g.last ? "last" : "on") : ""}>{n}</span>)}</div>
      <h3>Players</h3>
      {g.players.length ? <ul className="tb-players">{g.players.map((p, i) => <li key={i}>{p.isMe ? "You" : p.name}<small>{p.tickets} {p.tickets === 1 ? "ticket" : "tickets"}</small></li>)}</ul> : <p className="muted">Nobody has taken tickets yet.</p>}
    </section>
  );
}

function How({ g }) {
  return (
    <section className="card tb-how">
      <h2 style={{ marginTop: 0 }}>How it works</h2>
      <ol>
        <li><b>Tickets.</b> Take 1 to {g.maxTickets} free tickets before the first ball. Each has 3 rows and 9 columns, with 5 numbers in every row (15 in all). The first column holds 1 to 9, the next 10 to 19, and so on up to 80 to 90. 6 tickets make a full sheet with every number from 1 to 90 exactly once.</li>
        {g.mode === "room" ? <>
        <li><b>The cage.</b> {g.caller} rolls and reads each number out loud. It shows on your phone when the next ball is rolled, so listen! Balls are drawn at random on the server, and no number comes out twice.</li>
        <li><b>Crossing off.</b> Tap a number on your ticket as soon as you hear it. Your marks are only for you.</li>
        <li><b>Prizes.</b> Nobody is told they’ve won. When your ticket has a prize, stand up and call it out. {g.caller} checks your ticket in the app against every ball called and gives you the prize; then everyone sees it. If two people call out on the same ball, they share it.{g.fullHouses === 2 ? " After the first full house, the game goes on until a second ticket is full." : ""} The game ends when every prize is given, or when {g.caller} ends it.</li>
        </> : <>
        <li><b>The cage.</b> {g.caller} rolls. Everyone sees the cage turn and the same ball pop out at the same moment. Balls are drawn at random on the server, and no number comes out twice.</li>
        <li><b>Crossing off.</b> Tap a number on your ticket when it’s called. Nobody else can mark it for you, and your marks are only for you.</li>
        <li><b>Prizes.</b> They’re checked against the balls actually called, so you don’t need to shout first and wrong claims can’t happen. If two tickets complete a prize on the same ball, they share it.{g.fullHouses === 2 ? " After the first full house, the game goes on until a second ticket is full." : ""} The game ends when every prize is won.</li>
        </>}
      </ol>
      <h3>The prizes in this game</h3>
      <ul className="tb-howlist">{g.prizes.map(p => <li key={p.key + p.place}><Pattern p={p} /><span><b>{p.name}</b>{p.alt && <span className="notranslate"> ({p.alt})</span>}: {p.how}</span></li>)}</ul>
      <p className="hint">No money is involved: tickets are free and can’t be bought. Any real prizes are up to your family.</p>
    </section>
  );
}
