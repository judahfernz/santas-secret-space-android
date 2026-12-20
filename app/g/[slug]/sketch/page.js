"use client";
import GameChat from "../../games/GameChat";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer, Confirm, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import "../../groups.css";
import { LiveShare } from "../../games/LiveShare";
import "../../games/games.css";
import "../../games/howto.css";
import "../../games/sketch.css";

// Sketch & Guess (8 Dec 2026): a live drawing game for the group. The host opens it, people join, the host starts it,
// and players take turns to draw a secret word while everyone else guesses. See lib/sketch.js for the rules.
export default function SketchPage() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Sketch &amp; Guess</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Sharpening the pencils…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/sketch`} title="Sign in to play Sketch & Guess" autoFocus /></section>}
        </main>
      </> : <Game slug={slug} />}
      <Footer />
    </>
  );
}

// Everyone polls the game: quickly while someone is drawing (so lines appear live), slower otherwise.
function useSketch(slug) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const since = useRef(0), skew = useRef(0), sink = useRef(null);
  const take = useCallback(r => {
    if (r.game && r.game.now) skew.current = Date.parse(r.game.now) - Date.now();
    if (r.game && r.game.strokes && r.game.strokes.length && sink.current) sink.current(r.game.strokes, r.game.turn);
    if (r.game && r.game.since) since.current = Math.max(since.current, r.game.since);
    setS(prev => ({ ...(prev || {}), ...r }));
  }, []);
  const load = useCallback(() => api(`/api/groups/${slug}/sketch?since=${since.current}`).then(r => { take(r); setErr(null); }).catch(e => setErr(e.message)), [slug, take]);
  const act = useCallback(async b => { const r = await api(`/api/groups/${slug}/sketch`, { body: { ...b, since: since.current } }); take(r); return r; }, [slug, take]);
  const live = s && s.game && s.game.status === "live" && s.game.turn && s.game.turn.started && !s.game.turn.result;
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(load, live ? 700 : 2000); return () => clearInterval(t); }, [load, live]);
  return { s, err, act, load, skew, sink, since };
}

function Game({ slug }) {
  const { s, err, act, skew, sink, since } = useSketch(slug);
  const [fresh, setFresh] = useState(false);
  const g = s && s.game;
  const showSetup = s && (!g || (g.status === "over" && fresh));
  const title = g && !showSetup ? g.name : "Sketch & Guess";
  return (
    <div className={"g-inner" + (g && !showSetup ? " in-game-tabs" : "")}>
      <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: title }]} />
      <Scene compact slim>
        <h1>{title}</h1>
        {g && !showSetup && <p className="lede">{g.status === "open" ? `${g.hostName} is the host. Join in, then ${g.host ? "start when everyone’s here" : "wait for the start"}.`
          : g.status === "live" && g.turn ? `Turn ${g.turn.n} of ${g.turn.total}${g.mode === "teams" ? " · Teams" : ""} · ${g.level === "advanced" ? "Advanced" : "Beginner"}` : "Game over. Here’s how it went."}</p>}
      </Scene>
      <main className="page sk-page">
        {err && !s && <section className="card"><h2>Can’t open Sketch &amp; Guess</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Sharpening the pencils…</span></p></section>}
        {showSetup && <Setup s={s} act={act} onMade={() => setFresh(false)} />}
        {g && !showSetup && g.status === "open" && <Lobby g={g} act={act} />}
        {g && !showSetup && g.status === "live" && g.turn && <Turn key={g.turn.id} g={g} act={act} skew={skew} sink={sink} since={since} />}
        {g && !showSetup && g.status === "over" && <Over g={g} onNew={() => setFresh(true)} />}
        {g && !showSetup && <Rules g={g} />}
      </main>
      {g && g.status !== "over" && <GameChat slug={slug} kind="sketch" id={g.id} />}
      <GroupTabLinks slug={slug} />
    </div>
  );
}

function Setup({ s, act, onMade }) {
  const [mode, setMode] = useState("solo");
  const [teams, setTeams] = useState(2);
  const [themes, setThemes] = useState(new Set());
  const [level, setLevel] = useState("beginner");
  const [secs, setSecs] = useState(60);
  const [rounds, setRounds] = useState(2);
  const [plays, setPlays] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const flip = k => setThemes(p => { const x = new Set(p); x.has(k) ? x.delete(k) : x.add(k); return x; });
  async function go() {
    setBusy(true); setMsg(null);
    try { await act({ action: "create", mode, teams, themes: [...themes], level, turnSecs: secs, rounds, hostPlays: plays }); onMade(); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card sk-setup">
      <h2>Start Sketch &amp; Guess for {s.group.name}</h2>
      <p className="muted">Players take turns to draw a secret word on their phone while everyone else guesses. Everyone in the group gets a notification to join.</p>
      <h3 className="g-sub">How do you want to play?</h3>
      <div className="sk-pick2">
        <button type="button" className={mode === "solo" ? "on" : ""} onClick={() => setMode("solo")}><b>🙋 Everyone for themselves</b><small>Guess right: 2 points. Your drawing gets guessed: 1 point.</small></button>
        <button type="button" className={mode === "teams" ? "on" : ""} onClick={() => setMode("teams")}><b>👥 Teams</b><small>Teams take turns. Only your own team guesses your drawing: 1 point a word.</small></button>
      </div>
      {mode === "teams" && <div className="sk-row"><span>Teams</span>{[2, 3, 4].map(n => <button key={n} type="button" className={"sk-chip" + (teams === n ? " on" : "")} onClick={() => setTeams(n)}>{n}</button>)}</div>}
      <h3 className="g-sub">Themes <small className="muted">(pick any; none picked means a mix of everything)</small></h3>
      <div className="sk-themes">{s.themes.map(t => <button key={t.key} type="button" className={"sk-theme" + (themes.has(t.key) ? " on" : "")} onClick={() => flip(t.key)} aria-pressed={themes.has(t.key)}>
        <span aria-hidden="true">{t.emoji}</span><b>{t.name}</b><small>{t.sample[level].join(", ")}…</small></button>)}</div>
      <h3 className="g-sub">Level</h3>
      <div className="sk-pick2">{s.levels.map(l => <button key={l.key} type="button" className={level === l.key ? "on" : ""} onClick={() => setLevel(l.key)}><b>{l.key === "beginner" ? "🌱" : "🔥"} {l.name}</b><small>{l.how}</small></button>)}</div>
      <div className="sk-row"><span>Time to draw</span>{s.turnSecs.map(n => <button key={n} type="button" className={"sk-chip" + (secs === n ? " on" : "")} onClick={() => setSecs(n)}>{n < 60 ? `${n}s` : `${n / 60} min`}{n === 60 ? " (classic)" : ""}</button>)}</div>
      <div className="sk-row"><span>Rounds</span>{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={"sk-chip" + (rounds === n ? " on" : "")} onClick={() => setRounds(n)}>{n}</button>)}<small className="muted">Everyone draws this many times.</small></div>
      <label className="sk-check"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /> I’m playing too (untick to just host: you’ll see each word and decide the guesses)</label>
      <Msg m={msg} />
      <button className="btn red wide" disabled={busy} onClick={go}>{busy ? "Opening…" : "Open the game"}</button>
    </section>
  );
}

function Lobby({ g, act }) {
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (b, ok) => { setBusy(true); setMsg(null); try { const r = await act(b); if (ok) setMsg({ text: typeof ok === "function" ? ok(r) : ok }); } catch (e) { setMsg({ text: e.message, err: true }); } finally { setBusy(false); } };
  const teamOf = i => g.players.filter(p => p.team === i);
  return (
    <section className="card sk-lobby">
      <h2>{g.players.length} {g.players.length === 1 ? "player" : "players"} so far</h2>
      <p className="muted">{g.themes.length > 6 ? "A mix of everything" : g.themes.join(", ")} · {g.level === "advanced" ? "Advanced" : "Beginner"} · {g.turnSecs < 60 ? `${g.turnSecs} seconds` : `${g.turnSecs / 60} min`} to draw · {g.rounds} {g.rounds === 1 ? "round" : "rounds"}</p>
      {g.mode === "teams" ? <div className="sk-teams">{g.teams.map(t => <div key={t.i} className="sk-team" style={{ "--tc": t.color }}>
        <h3>{t.name} team</h3>
        <ul>{teamOf(t.i).map(p => <li key={p.id}>{p.name}{p.id === g.me ? " (you)" : ""}
          {g.host && <select aria-label={`Move ${p.name}`} value={t.i} onChange={e => run({ action: "move", userId: p.id, team: Number(e.target.value) })}>{g.teams.map(x => <option key={x.i} value={x.i}>{x.name}</option>)}</select>}</li>)}
          {!teamOf(t.i).length && <li className="muted">Nobody yet</li>}</ul>
        {!g.joined || g.myTeam !== t.i ? <button className="btn sm" disabled={busy} onClick={() => run({ action: "join", team: t.i })}>{g.joined ? "Switch here" : "Join this team"}</button> : null}
      </div>)}</div>
        : <ul className="sk-players">{g.players.map(p => <li key={p.id}><span className="sk-av" aria-hidden="true">{p.name.slice(0, 1)}</span>{p.name}{p.id === g.me ? " (you)" : ""}</li>)}</ul>}
      {!g.joined && g.mode === "solo" && <button className="btn red wide" disabled={busy} onClick={() => run({ action: "join" })}>I’m in!</button>}
      {g.joined && !g.host && <p className="sk-wait">✅ You’re in. Waiting for {g.hostName} to start… <button className="linkbtn" onClick={() => run({ action: "leave" })}>Leave</button></p>}
      {g.host && <div className="sk-hostbar">
        <button className="btn red wide" disabled={busy} onClick={() => run({ action: "start" })}>Start the game</button>
        <div className="row"><LiveShare game="Sketch & Guess" label="Share the game" /><button className="btn sm" disabled={busy} onClick={() => run({ action: "notify" }, r => r.notified ? `Told ${r.notified.people} people.` : "Sent.")}>📣 Notify everyone</button>
          <Confirm className="linkbtn" ask="End this game for everyone?" yes="End game" onConfirm={() => run({ action: "end" })}>End game</Confirm></div>
      </div>}
      <Msg m={msg} />
    </section>
  );
}

const COLORS = ["#222222", "#C8102E", "#1F7A45", "#2463B5", "#C98A00", "#7A4A2A", "#8E44AD", "#FF8FB1"];
const SIZES = [4, 9, 18];

function Turn({ g, act, skew, sink, since }) {
  const t = g.turn;
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(null);
  const run = async (b, ok) => { setBusy(true); setMsg(null); try { const r = await act(b); if (ok) setMsg(ok(r)); return r; } catch (e) { setMsg({ text: e.message, err: true }); } finally { setBusy(false); } };
  useEffect(() => {
    if (!t.started || t.result) { setLeft(null); return; }
    const tick = () => setLeft(Math.max(0, Math.ceil((Date.parse(t.endsAt) - (Date.now() + skew.current)) / 1000)));
    tick(); const i = setInterval(tick, 250); return () => clearInterval(i);
  }, [t.started, t.result, t.endsAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const drawerTeam = g.mode === "teams" && t.team != null ? g.teams[t.team] : null;
  const myTurnToGuess = !t.mine && g.joined && (g.mode !== "teams" || g.myTeam === t.team);
  const canDecide = g.host || t.mine;
  return (
    <>
      <Scores g={g} />
      <section className={"card sk-turn" + (t.mine ? " mine" : "")} style={drawerTeam ? { "--tc": drawerTeam.color } : null}>
        <div className="sk-turn-head">
          <span className="sk-drawer">{t.mine ? "✏️ You’re drawing" : `✏️ ${t.drawerName} is drawing`}{drawerTeam ? ` for the ${drawerTeam.name} team` : ""}</span>
          {t.started && !t.result && left != null && <span className={"sk-clock" + (left <= 10 ? " low" : "")} aria-live="off">⏱ {left}s</span>}
        </div>
        {t.started && !t.result && left != null && <div className="sk-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (left / g.turnSecs) * 100)}%` }} /></div>}

        {!t.started && t.mine && <div className="sk-ready">
          <p><b>Your turn to draw!</b> Only you will see the word. You have {g.turnSecs < 60 ? `${g.turnSecs} seconds` : `${g.turnSecs / 60} minute${g.turnSecs > 60 ? "s" : ""}`}.</p>
          <p className="muted">No letters, numbers or talking. Point at your drawing, but no acting it out.</p>
          <button className="btn red wide sk-big" disabled={busy} onClick={() => run({ action: "begin" })}>Show me my word</button>
        </div>}
        {!t.started && !t.mine && <div className="sk-ready">
          <p><b>{t.drawerName}</b> is up next{drawerTeam ? ` for the ${drawerTeam.name} team` : ""}. Get ready to guess!</p>
          {g.host && <Confirm className="linkbtn" ask={`Skip ${t.drawerName}'s turn?`} yes="Skip" onConfirm={() => run({ action: "skip" })}>{t.drawerName} isn’t here: skip</Confirm>}
        </div>}

        {t.started && t.word && !t.result && <div className="sk-word"><small>{t.mine ? "Draw this" : "The word (only you see it)"}</small><b>{t.word}</b>{t.themeName && <span>{t.themeName}</span>}
          {t.mine && t.canChangeWord && <button className="linkbtn" disabled={busy} onClick={() => run({ action: "newword" })}>Too hard? Get a new word (first 10 s)</button>}</div>}
        {t.started && !t.word && !t.result && <div className="sk-hint" aria-label={`${t.letters.length} word${t.letters.length > 1 ? "s" : ""}`}>{t.themeName && <span>{t.themeName}</span>}
          <b>{t.letters.map((n, i) => <i key={i}>{"_ ".repeat(n).trim()}</i>)}</b></div>}

        {t.started && <Board g={g} t={t} act={act} sink={sink} since={since} />}

        {t.result && <div className={"sk-result " + t.result}>
          <small>{t.result === "guessed" ? "🎉 Got it!" : t.result === "skipped" ? "Skipped" : "⏰ Time’s up"}</small>
          <b>It was: {t.word}</b>
          <p>{t.result === "guessed" ? (g.mode === "teams" ? `${drawerTeam ? drawerTeam.name + " team" : "The team"} scores a point.` : t.guessedName ? `${t.guessedName} guessed it: +2 for ${t.guessedName}, +1 for ${t.drawerName}.` : "Guessed!")
            : t.result === "missed" ? "Nobody got it this time." : "No points this turn."}</p>
          {(g.host || t.mine) && <button className="btn red wide" disabled={busy} onClick={() => run({ action: "next" })}>{t.n >= t.total ? "See the final scores" : "Next turn →"}</button>}
          {!g.host && !t.mine && <p className="muted">Waiting for {g.hostName} or the next drawer to carry on…</p>}
          {t.result === "missed" && canDecide && <button className="linkbtn" disabled={busy} onClick={() => run({ action: "decide", got: true, who: null })} hidden={g.mode === "solo"}>Actually, they got it</button>}
        </div>}

        {t.started && !t.result && myTurnToGuess && <GuessBox act={act} />}
        {t.started && !t.result && !t.mine && g.mode === "teams" && g.joined && g.myTeam !== t.team && <p className="sk-note">It’s the {drawerTeam ? drawerTeam.name : "other"} team’s turn. Watch and keep quiet!</p>}

        {t.started && !t.result && canDecide && <Decide g={g} t={t} run={run} busy={busy} />}
        {t.started && t.result === "missed" && canDecide && g.mode === "solo" && <Decide g={g} t={t} run={run} busy={busy} late />}

        {g.guesses && g.guesses.length > 0 && <ul className="sk-guesses">{g.guesses.map((x, i) => <li key={i} className={x.correct ? "ok" : ""}><b>{x.mine ? "You" : x.who}</b> {x.text ? `“${x.text}”` : "guessed"}{x.correct ? " ✅" : ""}</li>)}</ul>}
        <Msg m={msg} />
      </section>
      {g.host && <div className="sk-hostend"><Confirm className="linkbtn" ask="End the game now? Scores so far are kept." yes="End game" onConfirm={() => run({ action: "end" })}>End the game</Confirm></div>}
      {g.history.length > 0 && <History g={g} />}
    </>
  );
}

// Who got it? Shouted guesses are decided here by the host or the drawer.
function Decide({ g, t, run, busy, late }) {
  if (g.mode === "teams") return (
    <div className="sk-decide"><span>Shouted out the right answer?</span>
      <button className="btn green" disabled={busy} onClick={() => run({ action: "decide", got: true })}>✅ The team got it</button>
      <button className="btn sm" disabled={busy} onClick={() => run({ action: "decide", got: false })}>Nobody got it</button></div>);
  const others = g.players.filter(p => p.id !== t.drawer);
  return (
    <div className="sk-decide"><span>{late ? "Someone did get it? Tap who:" : "Who shouted the right answer?"}</span>
      <div className="sk-who">{others.map(p => <button key={p.id} className="btn sm green" disabled={busy} onClick={() => run({ action: "decide", got: true, who: p.id })}>{p.name}</button>)}</div>
      {!late && <button className="btn sm" disabled={busy} onClick={() => run({ action: "decide", got: false })}>Nobody got it</button>}
    </div>);
}

function GuessBox({ act }) {
  const [v, setV] = useState("");
  const [msg, setMsg] = useState(null);
  async function send(e) {
    e.preventDefault(); const text = v.trim(); if (!text) return;
    setV("");
    try { const r = await act({ action: "guess", text }); setMsg(r.correct ? { text: "🎉 You got it!" } : { text: `Not “${text}”. Keep trying!`, err: true }); }
    catch (x) { setMsg({ text: x.message, err: true }); }
  }
  return (
    <form className="sk-guess" onSubmit={send}>
      <input value={v} onChange={e => setV(e.target.value)} maxLength={60} placeholder="Type your guess (or shout it out!)" aria-label="Your guess" autoComplete="off" />
      <button className="btn red" disabled={!v.trim()}>Guess</button>
      <Msg m={msg} />
    </form>
  );
}

// The drawing. The drawer draws (strokes go to the server in small batches); everyone else watches it appear.
function Board({ g, t, act, sink, since }) {
  const cv = useRef(null), items = useRef([]), lastPt = useRef({}), drew = useRef(false), queue = useRef([]), cur = useRef(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const canDraw = t.mine && t.started && !t.result;
  const ctx = () => cv.current && cv.current.getContext("2d");
  const paint = (it, c) => {
    if (it.clear || it.undo) return;
    const prev = lastPt.current[it.s];
    c.strokeStyle = it.c; c.fillStyle = it.c; c.lineWidth = it.w; c.lineCap = "round"; c.lineJoin = "round";
    const pts = prev ? [prev, ...it.p] : it.p;
    if (pts.length === 1) { c.beginPath(); c.arc(pts[0][0], pts[0][1], it.w / 2, 0, Math.PI * 2); c.fill(); }
    else { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
    lastPt.current[it.s] = it.p[it.p.length - 1];
  };
  const redraw = () => {
    const c = ctx(); if (!c) return;
    c.fillStyle = "#fff"; c.fillRect(0, 0, 1000, 750); lastPt.current = {};
    let list = [];
    for (const it of items.current) { if (it.clear) list = []; else if (it.undo) list = list.filter(x => x.s !== it.undo); else list.push(it); }
    for (const it of list) paint(it, c);
  };
  const apply = list => {
    let full = false;
    for (const it of list) { items.current.push(it); if (it.clear || it.undo) full = true; }
    if (full) redraw(); else { const c = ctx(); if (c) for (const it of list) paint(it, c); }
  };
  useEffect(() => {
    redraw();
    sink.current = (list, turn) => {
      if (!turn || turn.id !== t.id) return;
      if (t.mine && drew.current) return;   // the drawer already has their own lines
      apply(list);
    };
    return () => { sink.current = null; };
  }, [t.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Send queued strokes every 250 ms while drawing.
  useEffect(() => {
    if (!canDraw) return;
    const i = setInterval(() => { flushCur(); if (!queue.current.length) return; const batch = queue.current.splice(0, 40); act({ action: "strokes", items: batch }).catch(() => {}); }, 250);
    return () => clearInterval(i);
  }, [canDraw]); // eslint-disable-line react-hooks/exhaustive-deps
  const flushCur = () => { const s = cur.current; if (s && s.pend.length) { queue.current.push({ s: s.s, c: s.c, w: s.w, p: s.pend }); s.pend = []; } };
  const pos = e => { const r = cv.current.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 750)]; };
  const down = e => {
    if (!canDraw) return; e.preventDefault(); cv.current.setPointerCapture(e.pointerId); drew.current = true;
    const s = { s: (Date.now() % 1e9) + Math.floor(Math.random() * 1000), c: eraser ? "#ffffff" : color, w: eraser ? 36 : size, pend: [] };
    cur.current = s; const p = pos(e); s.pend.push(p);
    const it = { s: s.s, c: s.c, w: s.w, p: [p] }; items.current.push(it); paint(it, ctx());
  };
  const move = e => {
    const s = cur.current; if (!s || !canDraw) return; e.preventDefault();
    const p = pos(e); const lp = lastPt.current[s.s]; if (lp && Math.abs(lp[0] - p[0]) + Math.abs(lp[1] - p[1]) < 3) return;
    s.pend.push(p); const it = { s: s.s, c: s.c, w: s.w, p: [p] }; items.current.push(it); paint(it, ctx());
  };
  const up = () => { flushCur(); cur.current = null; };
  const undo = () => { const last = [...items.current].reverse().find(x => x.s && !x.clear && !x.undo); if (!last) return; const it = { undo: last.s }; items.current.push(it); queue.current.push(it); redraw(); };
  const clear = () => { const it = { clear: true }; items.current.push(it); queue.current.push(it); redraw(); };
  return (
    <div className={"sk-board" + (canDraw ? " drawing" : "")}>
      <canvas ref={cv} width={1000} height={750} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        aria-label={canDraw ? "Drawing area: draw your word here" : `${t.drawerName}'s drawing`} role="img" />
      {canDraw && <div className="sk-tools">
        <div className="sk-colors">{COLORS.map(c => <button key={c} type="button" className={!eraser && color === c ? "on" : ""} style={{ background: c }} aria-label={`Colour ${c}`} onClick={() => { setColor(c); setEraser(false); }} />)}</div>
        <div className="sk-sizes">{SIZES.map(n => <button key={n} type="button" className={!eraser && size === n ? "on" : ""} onClick={() => { setSize(n); setEraser(false); }} aria-label={`Pen size ${n}`}><i style={{ width: n / 1.5 + 4, height: n / 1.5 + 4 }} /></button>)}
          <button type="button" className={eraser ? "on" : ""} onClick={() => setEraser(!eraser)}>🧽 Rubber</button>
          <button type="button" onClick={undo}>↶ Undo</button>
          <Confirm className="" ask="Clear the whole drawing?" yes="Clear" onConfirm={clear}>🗑 Clear</Confirm></div>
      </div>}
    </div>
  );
}

function Scores({ g }) {
  if (g.mode === "teams") return (
    <div className="sk-scores teams">{g.teams.map(t => <div key={t.i} style={{ "--tc": t.color }} className={g.myTeam === t.i ? "me" : ""}><b>{t.points}</b><span>{t.name}</span></div>)}</div>);
  const list = [...g.players].sort((a, b) => b.points - a.points);
  return <div className="sk-scores">{list.map(p => <div key={p.id} className={p.id === g.me ? "me" : ""}><b>{p.points}</b><span>{p.name}</span></div>)}</div>;
}

function History({ g }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card sk-history">
      <button className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>Words so far</b><small>{g.history.length} drawn</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <ol>{g.history.map(h => <li key={h.n}><b>{h.word}</b> <span className="muted">drawn by {h.drawer}{g.mode === "teams" && h.team != null ? ` (${g.teams[h.team].name})` : ""}</span> {h.result === "guessed" ? `✅${h.by ? ` ${h.by}` : ""}` : h.result === "skipped" ? "⏭" : "⏰"}</li>)}</ol>}
    </section>
  );
}

function Over({ g, onNew }) {
  const [party, setParty] = useState(true);
  useEffect(() => { const i = setTimeout(() => setParty(false), 4000); return () => clearTimeout(i); }, []);
  const rows = g.mode === "teams" ? [...g.teams].sort((a, b) => b.points - a.points).map(t => ({ k: t.i, name: `${t.name} team`, points: t.points, color: t.color }))
    : [...g.players].sort((a, b) => b.points - a.points).map(p => ({ k: p.id, name: p.name, points: p.points }));
  const top = rows.length ? rows[0].points : 0;
  const winners = rows.filter(r => r.points === top && top > 0);
  return (
    <section className="card sk-over">
      <Confetti show={party} />
      <h2>{winners.length === 1 ? `🏆 ${winners[0].name} ${g.mode === "teams" ? "win" : "wins"}!` : winners.length > 1 ? `🏆 A tie: ${winners.map(w => w.name).join(" and ")}!` : "Game over"}</h2>
      <ol className="sk-final">{rows.map((r, i) => <li key={r.k} style={r.color ? { "--tc": r.color } : null}><span>{i + 1}</span><b>{r.name}</b><em>{r.points} {r.points === 1 ? "point" : "points"}</em></li>)}</ol>
      {g.history.length > 0 && <p className="muted">{g.history.filter(h => h.result === "guessed").length} of {g.history.length} words guessed.</p>}
      {g.host ? <button className="btn red wide" onClick={onNew}>Play again</button> : <p className="muted">Ask {g.hostName} to start another round!</p>}
      {g.history.length > 0 && <History g={g} />}
    </section>
  );
}

function Rules({ g }) {
  const [open, setOpen] = useState(g.status === "open");
  return (
    <section className={"card gm-rules sk-rules" + (open ? " open" : "")}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>How to play</b><small>Draw the secret word. Everyone else guesses.</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <div className="gm-rules-body">
        <ol>
          <li>Players take turns to draw. When it’s your turn, tap <b>Show me my word</b>: only you see it, and the clock starts.</li>
          <li>Draw on your phone. Everyone else sees your drawing appear live on theirs.</li>
          <li><b>No letters, numbers or talking</b>, and no acting it out. You can point at your drawing and nod when someone gets close.</li>
          <li>{g.mode === "teams" ? "Only your own team guesses your drawing. The other teams watch quietly." : "Everyone else guesses."} Shout it out, or type it in the box (a typed right answer counts straight away).</li>
          <li>For shouted guesses, the host or the drawer taps who got it, or Nobody got it.</li>
          <li>Stuck with a hard word? The drawer can swap it once, in the first 10 seconds.</li>
        </ol>
        <div className="gm-rules-pts"><b>Points</b><span>{g.mode === "teams" ? "1 point for your team for every word it guesses. The team with the most points at the end wins." : "2 points for guessing right, 1 point for the drawer when their drawing is guessed. Most points at the end wins."}</span></div>
      </div>}
    </section>
  );
}
