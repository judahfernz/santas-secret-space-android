"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Scene from "../../../components/Scene";
import { api, Msg, Confirm, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { SCREENS } from "./PartyScreens";
import "../../groups.css";
import "../games.css";
import "../howto.css";
import "../sketch.css";
import "../cards/cards.css";
import "./party.css";
import { LiveShare } from "../LiveShare";

// Party games (9 Dec 2026): ten clean, teen-friendly games for the group on everyone's phones.
// See lib/partyEngine.js for the rules. Everyone polls the party; faster while a game is on.
const ORDER = ["mostlikely", "never", "hotseat", "fib", "elf", "twotruths", "charades", "dares", "cards", "higherlower"];

function useParty(slug) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(() => api(`/api/groups/${slug}/party`).then(r => { setS(p => ({ ...(p || {}), ...r })); setErr(null); }).catch(e => setErr(e.message)), [slug]);
  const act = useCallback(async b => { const r = await api(`/api/groups/${slug}/party`, { body: b }); setS(p => ({ ...(p || {}), ...r })); return r; }, [slug]);
  const live = s && s.party && s.party.status !== "over";
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) load(); }, live ? 1500 : 4000); return () => clearInterval(t); }, [load, live]);
  return { s, err, act };
}

export default function Party({ slug, pick }) {
  const { s, err, act } = useParty(slug);
  const [fresh, setFresh] = useState(!!pick);
  const p = s && s.party;
  // 9 Dec 2026: opening party games when the last one had already finished goes straight to the picker.
  // (Someone who was playing when it ended still sees the results first.)
  const first = useRef(true);
  useEffect(() => { if (s && first.current) { first.current = false; if (p && p.status === "over") setFresh(true); } }, [s]);
  const setup = s && (!p || (p.status === "over" && fresh));
  const title = p && !setup ? p.info.name : "Party games";
  return (
    <div className={"g-inner" + (p && !setup ? " in-game-tabs" : "")}>
      <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: title }]} />
      <Scene compact slim>
        <h1>{p && !setup ? `${p.info.emoji} ${p.info.name}` : "🎉 Party games"}</h1>
        {p && !setup && <p className="lede">{p.status === "open" ? `${p.hostName} is the host. Join in, then ${p.isHost ? "start when everyone’s here" : "wait for the start"}.` : p.status === "live" ? `${p.hostName} is the host` : "Game over. Here’s the final score."}</p>}
        {setup && <p className="lede">Clean, friendly games for the whole group to play together on their phones.</p>}
      </Scene>
      <main className="page pt-page">
        {err && !s && <section className="card"><h2>Can’t open party games</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Blowing up the balloons…</span></p></section>}
        {setup && <Picker s={s} act={act} pick={pick} onMade={() => setFresh(false)} />}
        {p && !setup && <Game p={p} act={act} onNew={() => setFresh(true)} />}
      </main>
      <GroupTabLinks slug={slug} />
    </div>
  );
}

// ---------- Choosing a game ----------
function Picker({ s, act, pick, onMade }) {
  const [game, setGame] = useState(ORDER.includes(pick) ? pick : null);
  const [rounds, setRounds] = useState(null);
  const [minutes, setMinutes] = useState(5);
  const [secs, setSecs] = useState(60), [level, setLevel] = useState("beginner");
  const [packs, setPacks] = useState(["silly", "talent", "kind", "festive"]);
  const [plays, setPlays] = useState(true);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(null);
  const G = s.games;
  const ROUNDS = { mostlikely: [5, 10, 15], never: [10, 15, 25], hotseat: [1, 2, 3], fib: [4, 6, 8], elf: [2, 3, 5], higherlower: [2, 3, 5], charades: [1, 2, 3], dares: [2, 3, 5] };
  const RLABEL = { mostlikely: "prompts", never: "prompts", hotseat: "turns each", fib: "facts", elf: "rounds", higherlower: "turns each", charades: "turns each", dares: "spins each" };
  const DEF = { mostlikely: 10, never: 15, hotseat: 2, fib: 6, elf: 3, higherlower: 3, charades: 2, dares: 3 };
  async function go() {
    setBusy(true); setMsg(null);
    try { await act({ action: "create", game, hostPlays: plays, settings: { rounds: rounds || DEF[game], minutes, secs, level, packs } }); onMade(); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <>
      <section className="pt-grid" aria-label="Party games">{ORDER.map(k => <button key={k} type="button" className={"pt-tile pt-" + k + (game === k ? " on" : "")} aria-pressed={game === k} onClick={() => { setGame(k); setRounds(null); }}>
        <span className="pt-emoji" aria-hidden="true">{G[k].emoji}</span><b>{G[k].name}</b><small>{G[k].blurb}</small><em>{G[k].min > 1 ? `${G[k].min}+ players` : "Any number"}</em></button>)}</section>
      {game && <section className="card pt-setup">
        <h2>{G[game].emoji} {G[game].name}</h2>
        <p className="muted">{G[game].blurb}</p>
        {ROUNDS[game] && <><h3 className="g-sub">How long?</h3><div className="ct-row">{ROUNDS[game].map(n => <button key={n} type="button" className={"sk-chip" + ((rounds || DEF[game]) === n ? " on" : "")} onClick={() => setRounds(n)}>{n} {RLABEL[game]}</button>)}</div></>}
        {game === "elf" && <><h3 className="g-sub">Time to ask questions each round</h3><div className="ct-row">{[3, 5, 8].map(n => <button key={n} type="button" className={"sk-chip" + (minutes === n ? " on" : "")} onClick={() => setMinutes(n)}>{n} minutes</button>)}</div></>}
        {game === "charades" && <><h3 className="g-sub">Time per turn</h3><div className="ct-row">{[45, 60, 90].map(n => <button key={n} type="button" className={"sk-chip" + (secs === n ? " on" : "")} onClick={() => setSecs(n)}>{n} seconds</button>)}</div>
          <h3 className="g-sub">Words</h3><div className="ct-row">{[["beginner", "Easy"], ["advanced", "Harder"]].map(([k, l]) => <button key={k} type="button" className={"sk-chip" + (level === k ? " on" : "")} onClick={() => setLevel(k)}>{l}</button>)}</div></>}
        {game === "dares" && <><h3 className="g-sub">Kinds of dares</h3><div className="ct-row">{Object.entries(s.packs).map(([k, l]) => <button key={k} type="button" className={"sk-chip" + (packs.includes(k) ? " on" : "")} aria-pressed={packs.includes(k)} onClick={() => setPacks(p => p.includes(k) ? (p.length > 1 ? p.filter(x => x !== k) : p) : [...p, k])}>{l}</button>)}</div></>}
        {game === "twotruths" && <p className="muted small">Everyone writes their three statements first; then you start the voting. Anything rude is blocked, and you can hide any entry.</p>}
        {game === "fib" && <p className="muted small">Anything rude is blocked, and you can hide any answer someone types.</p>}
        <label className="ct-check"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /> I’m playing too (as well as hosting)</label>
        <button className="btn red wide" disabled={busy} onClick={go}>{busy ? "Setting up…" : `Start ${G[game].name}`}</button>
        <p className="muted small">Everyone in the group gets a notification to join.</p>
        <Msg m={msg} />
      </section>}
    </>
  );
}

// ---------- The game ----------
function Game({ p, act, onNew }) {
  const [msg, setMsg] = useState(null);
  const st = p.state, N = id => p.names[id] || "Someone";
  const run = async (b, ok) => { setMsg(null); try { const r = await act(b); if (ok) setMsg({ text: typeof ok === "function" ? ok(r) : ok }); } catch (e) { setMsg({ text: e.message, err: true }); } };
  const mv = (move, data, ok) => run({ action: "move", move, data }, ok);
  const props = { p, st, N, mv, run };
  if (p.status === "over") return <Over {...props} onNew={onNew} />;
  return (
    <>
      {p.status === "open" ? <Lobby {...props} /> : <>
        <Scores {...props} />
        {!p.joined && <section className="card pt-join"><p>Jump in! You’ll join from the next round.</p><button className="btn red wide" onClick={() => run({ action: "join" })}>Join the game</button></section>}
        <section className={"card pt-stage pt-" + p.game}>{SCREENS[p.game] ? SCREENS[p.game](props) : null}</section>
      </>}
      <Msg m={msg} />
      {p.isHost && <HostBar {...props} />}
      {p.joined && !p.isHost && <p className="center"><button className="linkbtn" onClick={() => run({ action: "leave" })}>Leave the game</button></p>}
      <Rules p={p} />
    </>
  );
}

function Lobby({ p, st, N, run }) {
  return (
    <section className="card pt-lobby">
      <h2>Who’s playing?</h2>
      <ul className="pt-people">{st.order.map(id => <li key={id}><span className="ct-av">{N(id).slice(0, 1)}</span>{N(id)}{id === p.me ? " (you)" : ""}</li>)}</ul>
      {!st.order.length && <p className="muted">Nobody yet.</p>}
      {!p.joined ? <button className="btn red wide" onClick={() => run({ action: "join" })}>Join the game</button> : <p className="muted">You’re in. {p.isHost ? `Start when everyone’s here (at least ${p.info.min}).` : `Waiting for ${p.hostName} to start.`}</p>}
      {p.isHost && <button className="btn red wide" disabled={st.order.length < p.info.min} onClick={() => run({ action: "start" })}>Start the game</button>}
    </section>
  );
}

function Scores({ p, st, N }) {
  const rows = st.order.map(id => ({ id, n: st.scores[id] || 0 })).sort((a, b) => b.n - a.n);
  const label = p.game === "never" ? "fingers" : "pts";
  return (
    <section className="pt-scores" aria-label="Scores">
      {rows.map(r => <span key={r.id} className={"pt-score" + (r.id === p.me ? " me" : "") + (st.turn === r.id ? " turn" : "")}><b>{N(r.id)}</b><i>{r.n} {label}</i></span>)}
      {st.turnsLeft != null && <span className="pt-left">{st.turnsLeft} turns left</span>}
    </section>
  );
}

function HostBar({ p, st, N, mv, run }) {
  const [give, setGive] = useState(false);
  const canReveal = ["mostlikely", "never", "hotseat", "fib", "elf", "twotruths"].includes(p.game) && ["vote", "answer"].includes(st.phase);
  const canNext = st.phase === "reveal" || (p.game === "cards" && st.last) || (p.game === "charades" && st.timeUp);
  const turnGame = ["hotseat", "cards", "higherlower", "charades", "dares"].includes(p.game);
  return (
    <section className="card pt-host">
      <h3>🎩 You’re the host</h3>
      <div className="ct-row">
        <LiveShare game={p.info ? p.info.name : "a party game"} label="Share the game" />
        {p.status === "open" && <button className="btn sm" onClick={() => run({ action: "notify" }, r => `Told ${r.notified ? r.notified.people : 0} people.`)}>📣 Notify everyone</button>}
        {p.status === "live" && canReveal && <button className="btn sm red" onClick={() => mv("reveal")}>Reveal now</button>}
        {p.status === "live" && p.game === "fib" && st.phase === "write" && <button className="btn sm red" onClick={() => mv("vote")}>Start voting</button>}
        {p.status === "live" && p.game === "elf" && st.phase === "talk" && <button className="btn sm red" onClick={() => mv("vote")}>Time to vote</button>}
        {p.status === "live" && p.game === "twotruths" && st.phase === "write" && <button className="btn sm red" disabled={!st.written.length} onClick={() => mv("begin")}>Start voting ({st.written.length} ready)</button>}
        {p.status === "live" && canNext && <button className="btn sm red" onClick={() => mv("next")}>Next</button>}
        {p.status === "live" && turnGame && st.turn && <Confirm className="btn sm" ask={`Skip ${N(st.turn)}’s turn?`} yes="Skip" onConfirm={() => mv("skipturn")}>Skip turn</Confirm>}
        {p.status === "live" && <button className="btn sm" onClick={() => setGive(!give)}>Give a point</button>}
        <Confirm className="btn sm" ask="End the game for everyone?" yes="End game" onConfirm={() => run({ action: "end" })}>End game</Confirm>
      </div>
      {give && <div className="ct-row">{st.order.map(id => <button key={id} className="sk-chip" onClick={() => mv("award", { target: id }, `+1 for ${N(id)}`)}>+1 {N(id)}</button>)}</div>}
    </section>
  );
}

function Over({ p, st, N, onNew }) {
  const [party, setParty] = useState(true);
  useEffect(() => { const i = setTimeout(() => setParty(false), 4000); return () => clearTimeout(i); }, []);
  const rows = st.order.map(id => ({ id, n: st.scores[id] || 0 })).sort((a, b) => b.n - a.n);
  const top = rows.length ? rows[0].n : 0, winners = top > 0 ? rows.filter(r => r.n === top) : [];
  return (
    <section className="card sk-over pt-over">
      <Confetti show={party} />
      <h2>{p.game === "cards" ? "🃏 That’s the whole deck!" : winners.length === 1 ? `🏆 ${N(winners[0].id)} wins!` : winners.length > 1 ? `🏆 A tie: ${winners.map(w => N(w.id)).join(" and ")}!` : "Game over"}</h2>
      {p.game !== "cards" && <ol className="sk-final">{rows.map((r, i) => <li key={r.id}><span>{i + 1}</span><b>{N(r.id)}</b><em>{r.n} {p.game === "never" ? (r.n === 1 ? "finger" : "fingers") : r.n === 1 ? "point" : "points"}</em></li>)}</ol>}
      {/* 9 Dec 2026: anyone can start the next one once a game is over (it used to be the host only, which left everyone else stuck). */}
      <button className="btn red wide" onClick={onNew}>{p.isHost ? "Play another party game" : "Start a new party game"}</button>
    </section>
  );
}

function Rules({ p }) {
  const [open, setOpen] = useState(p.status === "open");
  const R = {
    mostlikely: ["A prompt appears, like “Who is most likely to become famous?”", "Everyone taps who fits best. Votes are secret until the reveal.", "Whoever gets the most votes gets a point, and so does everyone who voted for them."],
    never: ["Everyone starts with five fingers.", "A prompt appears, like “Never have I ever built a snowman.” Done it? Tap I have and lose a finger.", "The reveal shows who has and who hasn’t. Most fingers left at the end wins."],
    hotseat: ["Take turns in the hot seat. A fun question appears.", "The person in the hot seat answers out loud, truthfully or with a believable bluff, then secretly taps which.", "Everyone else guesses truth or bluff. Right guesses get a point; the hot seat gets a point for everyone fooled."],
    fib: ["A surprising true fact appears with a word missing.", "Everyone types a believable fake answer.", "Then everyone tries to pick the real answer from all the fakes. 2 points for the real one, 1 point every time your fib fools someone."],
    elf: ["Everyone sees the same secret place, except one person: the elf.", "Take turns asking each other questions about the place, out loud, without giving it away.", "When time’s up, everyone votes for who they think the elf is. The elf can guess the place at any time. Catch the elf for a point; the elf gets 2 for getting away and 2 for guessing the place."],
    cards: ["Take turns flipping a card. Every card has a rule or a mini challenge for the room.", "Some cards bring up a fun question or a dare from the wheel.", "Keep going until the deck runs out. The host can give points for great answers."],
    higherlower: ["A card is face up. On your turn, guess whether the next card is higher or lower (aces are high).", "Every right guess is a point and you keep going. Bank your points and pass whenever you like.", "A wrong guess ends your turn. The same card again changes nothing."],
    charades: ["On your turn, a word appears on your phone only.", "Act it out with no talking, sounds or pointing at things in the room. Everyone shouts guesses.", "Tap Got it and who guessed: you both get a point. You can skip three words a turn."],
    twotruths: ["Everyone writes three statements about themselves: two true, one made up, and taps which is the lie.", "Then each person’s three come up in turn, and everyone else votes on the lie.", "A point for spotting it; the writer gets a point for everyone fooled."],
    dares: ["On your turn, spin the wheel.", "Do the dare it lands on: everything is quick, kind and safe to do in the room.", "Do it for a point, or pass."]
  }[p.game];
  return (
    <section className={"card gm-rules" + (open ? " open" : "")}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>How to play</b><small>{p.info.blurb}</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <div className="gm-rules-body"><ol>{R.map((x, i) => <li key={i}>{x}</li>)}</ol>
        <div className="gm-rules-pts"><b>Keep it kind</b><span>All the questions and dares are written to be clean and friendly for every age. Anything players type is checked, and the host can hide any answer.</span></div></div>}
    </section>
  );
}
