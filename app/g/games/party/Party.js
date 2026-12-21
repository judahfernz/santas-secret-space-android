"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Scene from "../../../components/Scene";
import { api, Msg, Confirm, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { SCREENS as BASE_SCREENS } from "./PartyScreens";
import { EVE_SCREENS, EVE_HOW, EVE_SHORT, EVE_ORDER, eveStep, EveMore, EveOver } from "./EveScreens";
const SCREENS = { ...BASE_SCREENS, ...EVE_SCREENS };
const EVE_SET = new Set(EVE_ORDER);
import "../../groups.css";
import "../games.css";
import "../howto.css";
import "../sketch.css";
import "../cards/cards.css";
import "./party.css";
import GameIcon, { hasIcon } from "../GameIcon";
import { LiveShare } from "../LiveShare";
import GameChat from "../GameChat";
import { useBackClose } from "../../../components/useBackClose";

// Party games (9 Dec 2026): ten clean, teen-friendly games for the group on everyone's phones.
// See lib/partyEngine.js for the rules. Everyone polls the party; faster while a game is on.
const ORDER = ["mostlikely", "never", "hotseat", "fib", "elf", "twotruths", "charades", "dares", "cards", "higherlower"];

const HOW_BASE = {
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
};

// 20 Dec 2026 (Judah: "explain all the party games in a nice way, in a short way"): a one-line hook, how long a game
// takes, and what the room does (talk, type, act), shown on each game's card and in its sheet with the three steps.
const SHORT_BASE = {
  mostlikely: { hook: "Vote who in the room fits the prompt.", time: "10 min", does: ["Tap to vote", "Laugh about it"] },
  never: { hook: "Lose a finger for everything you’ve done.", time: "10 min", does: ["Tap I have", "Tell the stories"] },
  hotseat: { hook: "Answer out loud: truth or bluff?", time: "15 min", does: ["Talk", "Guess"] },
  fib: { hook: "Fake the missing word, then spot the real one.", time: "15 min", does: ["Type", "Vote"] },
  elf: { hook: "Everyone knows the secret place, except the elf.", time: "15 min", does: ["Talk", "Vote"] },
  twotruths: { hook: "Two true things and a fib: find the lie.", time: "15 min", does: ["Type", "Vote"] },
  charades: { hook: "Act out the word. No talking!", time: "10 min", does: ["Act", "Shout guesses"] },
  dares: { hook: "Spin the wheel for a quick, kind dare.", time: "10 min", does: ["Spin", "Do it"] },
  cards: { hook: "Flip a card and follow its rule.", time: "20 min", does: ["Flip", "Play along"] },
  higherlower: { hook: "Higher or lower? Bank points before you’re wrong.", time: "10 min", does: ["Guess", "Bank"] }
};

const HOW = { ...HOW_BASE, ...EVE_HOW }, SHORT = { ...SHORT_BASE, ...EVE_SHORT };

function useParty(slug) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(() => api(`/api/groups/${slug}/party`).then(r => { setS(p => ({ ...(p || {}), ...r })); setErr(null); }).catch(e => setErr(e.message)), [slug]);
  const act = useCallback(async b => { const r = await api(`/api/groups/${slug}/party`, { body: b }); setS(p => ({ ...(p || {}), ...r })); return r; }, [slug]);
  const live = s && s.party && s.party.status !== "over";
  useEffect(() => { load(); }, [load]);
  const racing = live && s.party.game === "race" && s.party.state && s.party.state.phase === "race";
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) load(); }, racing ? 400 : live ? 1500 : 4000); return () => clearInterval(t); }, [load, live, racing]);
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
      {setup && <Scene compact slim>
        <h1>🎉 Party games</h1>
        <p className="lede">Games for the whole room, on everyone’s phones.</p>
      </Scene>}
      <main className={"page pt-page" + (p && !setup ? " pt-ingame" : "")}>
        {err && !s && <section className="card"><h2>Can’t open party games</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Blowing up the balloons…</span></p></section>}
        {setup && <Picker s={s} act={act} pick={pick} onMade={() => setFresh(false)} />}
        {p && !setup && <Game p={p} act={act} onNew={() => setFresh(true)} />}
      </main>
      {p && !setup && p.status !== "over" && <GameChat slug={slug} kind="party" id={p.id} />}
      <GroupTabLinks slug={slug} />
    </div>
  );
}

// ---------- Choosing a game ----------
// 20 Dec 2026: one calm list in the app's own look (no rainbow tiles). Tap a game for its sheet: what it is in three
// steps, how long, what you'll do, and the settings with Start.
function Picker({ s, act, pick, onMade }) {
  const [game, setGame] = useState(ORDER.includes(pick) || EVE_SET.has(pick) ? pick : null);
  const G = s.games;
  return (
    <>
      {/* 21 Dec 2026 (Judah): the same rows and icons as the Games list. */}
      <h3 className="gm-sub">🎄 Christmas Eve games</h3>
      <div className="gm-live" aria-label="Christmas Eve games">{EVE_ORDER.map(k => <button key={k} type="button" className="gm-live-pick" onClick={() => setGame(k)}>
          <GameIcon k={k} />
          <span><b>{G[k].name}</b><small>{SHORT[k].hook} · {G[k].min > 1 ? `${G[k].min}+ players` : "Any number"} · {SHORT[k].time}</small></span>
          <span className="btn red sm">Play</span>
        </button>)}</div>
      <h3 className="gm-sub">🎉 Party games</h3>
      <div className="gm-live" aria-label="Party games">{ORDER.map(k => <button key={k} type="button" className="gm-live-pick" onClick={() => setGame(k)}>
          {hasIcon(k) ? <GameIcon k={k} /> : <span className="gm-live-ball spin" aria-hidden="true">{G[k].emoji}</span>}
          <span><b>{G[k].name}</b><small>{SHORT[k].hook} · {G[k].min > 1 ? `${G[k].min}+ players` : "Any number"} · {SHORT[k].time}</small></span>
          <span className="btn red sm">Play</span>
        </button>)}</div>
      {game && <GameSheet k={game} G={G} s={s} act={act} onMade={onMade} onClose={() => setGame(null)} />}
    </>
  );
}

// Short clips on the explainer of five party games (20 Dec 2026, Higgsfield, about 29 credits). Served from /art.
const CLIP = { mostlikely: "pt-mostlikely", never: "pt-never", charades: "pt-charades", hotseat: "pt-hotseat", dares: "pt-dares" };
function Clip({ k }) {
  const [still, setStill] = useState(false);
  useEffect(() => { setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  if (!CLIP[k]) return hasIcon(k) ? <div className="pt2-icon"><GameIcon k={k} big /></div> : null;
  const n = CLIP[k];
  return still ? <img className="pt2-clip" src={`/art/${n}.jpg`} alt="" />
    : <video className="pt2-clip" src={`/art/${n}.mp4`} poster={`/art/${n}.jpg`} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" />;
}

function GameSheet({ k, G, s, act, onMade, onClose }) {
  useBackClose(true, onClose);
  const [rounds, setRounds] = useState(null);
  const [minutes, setMinutes] = useState(5);
  const [secs, setSecs] = useState(60), [level, setLevel] = useState("beginner");
  const [packs, setPacks] = useState(["silly", "talent", "kind", "festive"]);
  const [plays, setPlays] = useState(true);
  const [steals, setSteals] = useState(3), [finalSwap, setFinalSwap] = useState(true), [custom, setCustom] = useState(""), [pack, setPack] = useState("both"), [mins, setMins] = useState(90), [steps, setSteps] = useState(0);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(null);
  const ROUNDS = { oddone: [2, 3, 5], forehead: [1, 2, 3], carol: [1, 2, 3], parcel: [5, 8, 10], race: [1, 3, 5], mostlikely: [5, 10, 15], never: [10, 15, 25], hotseat: [1, 2, 3], fib: [4, 6, 8], elf: [2, 3, 5], higherlower: [2, 3, 5], charades: [1, 2, 3], dares: [2, 3, 5] };
  const RLABEL = { oddone: "rounds", forehead: "turns each", carol: "turns each", parcel: "layers", race: "races", mostlikely: "prompts", never: "prompts", hotseat: "turns each", fib: "facts", elf: "rounds", higherlower: "turns each", charades: "turns each", dares: "spins each" };
  const DEF = { oddone: 3, forehead: 2, carol: 2, parcel: 8, race: 3, mostlikely: 10, never: 15, hotseat: 2, fib: 6, elf: 3, higherlower: 3, charades: 2, dares: 3 };
  useEffect(() => { const e = ev => ev.key === "Escape" && onClose(); document.addEventListener("keydown", e); return () => document.removeEventListener("keydown", e); }, [onClose]);
  async function go() {
    setBusy(true); setMsg(null);
    try { await act({ action: "create", game: k, hostPlays: plays, settings: { rounds: rounds || DEF[k], minutes: k === "missions" ? mins : minutes, secs, level, packs, steals, final: finalSwap, custom, pack, steps } }); onMade(); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  const chip = (on, label, onClick, key) => <button key={key} type="button" className={"sk-chip" + (on ? " on" : "")} aria-pressed={on} onClick={onClick}>{label}</button>;
  return createPortal(
    <div className="pt2-back" onClick={onClose}>
      <section className="pt2-sheet" role="dialog" aria-modal="true" aria-labelledby="pt2-h" onClick={e => e.stopPropagation()}>
        <div className="pt2-head"><span className="pt2-pic big" aria-hidden="true">{G[k].emoji}</span>
          <div><h2 id="pt2-h">{G[k].name}</h2><p>{SHORT[k].hook}</p></div>
          <button type="button" className="ic-btn on-light" aria-label="Close" title="Close" onClick={onClose}>✕</button></div>
        <Clip k={k} />
        <div className="pt2-tags big"><i>👥 {G[k].min > 1 ? `${G[k].min} or more players` : "Any number of players"}</i><i>⏱ About {SHORT[k].time}</i>{SHORT[k].does.map(d => <i key={d}>{d}</i>)}</div>
        <h3 className="g-sub">How it plays</h3>
        <ol className="pt2-steps">{HOW[k].map((x, i) => <li key={i}>{x}</li>)}</ol>
        {ROUNDS[k] && <><h3 className="g-sub">How long?</h3><div className="ct-row">{ROUNDS[k].map(n => chip((rounds || DEF[k]) === n, `${n} ${RLABEL[k]}`, () => setRounds(n), n))}</div></>}
        {k === "elf" && <><h3 className="g-sub">Time to ask questions each round</h3><div className="ct-row">{[3, 5, 8].map(n => chip(minutes === n, `${n} minutes`, () => setMinutes(n), n))}</div></>}
        {k === "charades" && <><h3 className="g-sub">Time per turn</h3><div className="ct-row">{[45, 60, 90].map(n => chip(secs === n, `${n} seconds`, () => setSecs(n), n))}</div>
          <h3 className="g-sub">Words</h3><div className="ct-row">{[["beginner", "Easy"], ["advanced", "Harder"]].map(([v, l]) => chip(level === v, l, () => setLevel(v), v))}</div></>}
        {k === "swap" && <><h3 className="g-sub">A gift freezes after</h3><div className="ct-row">{[2, 3, 4].map(n => chip(steals === n, `${n} steals`, () => setSteals(n), n))}</div>
          <label className="ct-check"><input type="checkbox" checked={finalSwap} onChange={e => setFinalSwap(e.target.checked)} /> The first player gets one last swap at the end</label></>}
        {(k === "forehead" || k === "carol") && <><h3 className="g-sub">Time per turn</h3><div className="ct-row">{[45, 60, 90].map(n => chip(secs === n, `${n} seconds`, () => setSecs(n), n))}</div></>}
        {k === "forehead" && <><h3 className="g-sub">Add your own words (optional)</h3><textarea className="field" rows={2} value={custom} onChange={e => setCustom(e.target.value)} placeholder="Family names, in-jokes, places… separated by commas" /></>}
        {k === "carol" && <><h3 className="g-sub">Songs</h3><div className="ct-row">{[["both", "Carols and kids’ songs"], ["carols", "Carols"], ["kids", "Kids’ songs"]].map(([v, l]) => chip(pack === v, l, () => setPack(v), v))}</div></>}
        {k === "missions" && <><h3 className="g-sub">How long does it run?</h3><div className="ct-row">{[30, 60, 90, 120].map(n => chip(mins === n, n < 60 ? `${n} minutes` : `${n / 60} ${n === 60 ? "hour" : "hours"}`, () => setMins(n), n))}</div></>}
        {k === "telephone" && <><h3 className="g-sub">How long is each chain?</h3><div className="ct-row">{[[0, "Everyone"], [4, "4 steps"], [6, "6 steps"]].map(([v, l]) => chip(steps === v, l, () => setSteps(v), v))}</div></>}
        {k === "babyphoto" && <p className="muted small">Photos are only seen by people in this group, and nobody sees whose is whose until it’s guessed.</p>}
        {k === "dares" && <><h3 className="g-sub">Kinds of dares</h3><div className="ct-row">{Object.entries(s.packs).map(([v, l]) => chip(packs.includes(v), l, () => setPacks(packs.includes(v) ? packs.filter(x => x !== v) : [...packs, v]), v))}</div></>}
        {(k === "twotruths" || k === "fib") && <p className="muted small">Anything rude is blocked, and you can hide any answer someone types.</p>}
        <label className="ct-check"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /> I’m playing too (as well as hosting)</label>
        <button className="btn red big wide" disabled={busy || (k === "dares" && !packs.length)} onClick={go}>{busy ? "Setting up…" : `Start ${G[k].name}`}</button>
        <p className="muted small center">Everyone in the group gets a notification to join.</p>
        <Msg m={msg} />
      </section>
    </div>, document.body);
}

// ---------- The game ----------
function Game({ p, act, onNew }) {
  const [msg, setMsg] = useState(null);
  const st = p.state, N = id => p.names[id] || "Someone";
  const run = async (b, ok) => { setMsg(null); try { const r = await act(b); if (ok) setMsg({ text: typeof ok === "function" ? ok(r) : ok }); } catch (e) { setMsg({ text: e.message, err: true }); } };
  const mv = (move, data, ok) => run({ action: "move", move, data }, ok);
  const props = { p, st, N, mv, run, act };
  if (p.status === "over") return <Over {...props} onNew={onNew} />;
  return (
    <>
      <div className="pt2-status"><span className="pt2-pic sm" aria-hidden="true">{p.info.emoji}</span><b>{p.info.name}</b>
        <small>{p.status === "open" ? `${p.isHost ? "You’re" : p.hostName + " is"} the host` : st.turn ? (st.turn === p.me ? "Your turn" : `${N(st.turn)}’s turn`) : `${p.hostName} is hosting`}</small></div>
      {p.status === "open" ? <Lobby {...props} /> : <>
        <Scores {...props} />
        {!p.joined && <section className="card pt-join"><p>Jump in! You’ll join from the next round.</p><button className="btn red wide" onClick={() => run({ action: "join" })}>Join the game</button></section>}
        <section className={"card pt-stage pt-" + p.game}>{SCREENS[p.game] ? SCREENS[p.game](props) : null}
          {p.isHost && <HostBar {...props} />}</section>
      </>}
      <Msg m={msg} />
      {p.joined && !p.isHost && <p className="center"><button className="linkbtn" onClick={() => run({ action: "leave" })}>Leave the game</button></p>}
      <Rules p={p} />
    </>
  );
}

function Lobby({ p, st, N, run }) {
  const need = Math.max(0, p.info.min - st.order.length);
  return (
    <section className="card pt-lobby">
      <p className="pt2-line">{need ? `Waiting for ${need} more ${need === 1 ? "player" : "players"}` : `${st.order.length} ${st.order.length === 1 ? "player" : "players"} ready`}</p>
      <ul className="pt-people">{st.order.map(id => <li key={id}><span className="ct-av">{N(id).slice(0, 1)}</span>{N(id)}{id === p.me ? " (you)" : ""}</li>)}</ul>
      {!st.order.length && <p className="muted">Nobody yet.</p>}
      {!p.joined ? <button className="btn red big wide" onClick={() => run({ action: "join" })}>Join the game</button>
        : p.isHost ? <button className="btn red big wide" disabled={st.order.length < p.info.min} onClick={() => run({ action: "start" })}>{need ? `Start (needs ${p.info.min})` : "Start the game"}</button>
        : <p className="muted center">You’re in. Waiting for {p.hostName} to start.</p>}
      {p.isHost && <HostBar p={p} st={st} N={N} run={run} mv={() => {}} />}
    </section>
  );
}

function Scores({ p, st, N }) {
  if (p.game === "swap") return null;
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
  const [more, setMore] = useState(false), [give, setGive] = useState(false);
  const canReveal = ["mostlikely", "never", "hotseat", "fib", "elf", "twotruths"].includes(p.game) && ["vote", "answer"].includes(st.phase);
  const canNext = st.phase === "reveal" || (p.game === "cards" && st.last) || (p.game === "charades" && st.timeUp);
  const turnGame = ["hotseat", "cards", "higherlower", "charades", "dares"].includes(p.game);
  const live = p.status === "live";
  // The host's next step for this round, if there is one, as the one big button.
  const step = EVE_SET.has(p.game) ? eveStep(p, st, mv) : !live ? null
    : canReveal ? ["Reveal now", () => mv("reveal")]
    : p.game === "fib" && st.phase === "write" ? ["Start voting", () => mv("vote")]
    : p.game === "elf" && st.phase === "talk" ? ["Time to vote", () => mv("vote")]
    : p.game === "twotruths" && st.phase === "write" ? [`Start voting (${st.written.length} ready)`, () => mv("begin"), !st.written.length]
    : canNext ? ["Next", () => mv("next")] : null;
  return (
    <div className="pt2-host">
      {step && <button className="btn red big wide" disabled={!!step[2]} onClick={step[1]}>{step[0]}</button>}
      <div className="pt2-hostrow">
        <LiveShare game={p.info ? p.info.name : "a party game"} label="Share" />
        {!live && <button className="btn sm" onClick={() => run({ action: "notify" }, r => `Told ${r.notified ? r.notified.people : 0} people.`)}>Notify</button>}
        {live && <button className="btn sm" aria-expanded={more} onClick={() => { setMore(!more); setGive(false); }}>⋯ More</button>}
        <Confirm className="btn sm" ask="End the game for everyone?" yes="End game" onConfirm={() => run({ action: "end" })}>End game</Confirm>
      </div>
      {more && <div className="panel pt2-more">
        <button className="btn sm" onClick={() => setGive(!give)}>Give a point</button>
        {turnGame && st.turn && <Confirm className="btn sm" ask={`Skip ${N(st.turn)}’s turn?`} yes="Skip" onConfirm={() => mv("skipturn")}>Skip {N(st.turn)}’s turn</Confirm>}
        <EveMore p={p} st={st} mv={mv} />
        {give && <div className="ct-row">{st.order.map(id => <button key={id} className="sk-chip" onClick={() => mv("award", { target: id }, `+1 for ${N(id)}`)}>+1 {N(id)}</button>)}</div>}
      </div>}
    </div>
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
      <h2>{p.game === "swap" ? "🎁 Every gift has a home!" : p.game === "cards" ? "🃏 That’s the whole deck!" : winners.length === 1 ? `🏆 ${N(winners[0].id)} wins!` : winners.length > 1 ? `🏆 A tie: ${winners.map(w => N(w.id)).join(" and ")}!` : "Game over"}</h2>
      {p.game !== "cards" && p.game !== "swap" && <ol className="sk-final">{rows.map((r, i) => <li key={r.id}><span>{i + 1}</span><b>{N(r.id)}</b><em>{r.n} {p.game === "never" ? (r.n === 1 ? "finger" : "fingers") : r.n === 1 ? "point" : "points"}</em></li>)}</ol>}
      <EveOver p={p} st={st} N={N} />
      {/* 9 Dec 2026: anyone can start the next one once a game is over (it used to be the host only, which left everyone else stuck). */}
      <button className="btn red wide" onClick={onNew}>{p.isHost ? "Play another party game" : "Start a new party game"}</button>
    </section>
  );
}

function Rules({ p }) {
  const [open, setOpen] = useState(p.status === "open");
  const R = HOW[p.game];
  return (
    <section className={"card gm-rules" + (open ? " open" : "")}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>How to play</b><small>{p.info.blurb}</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <div className="gm-rules-body"><ol>{R.map((x, i) => <li key={i}>{x}</li>)}</ol>
        <div className="gm-rules-pts"><b>Keep it kind</b><span>All the questions and dares are written to be clean and friendly for every age. Anything players type is checked, and the host can hide any answer.</span></div></div>}
    </section>
  );
}

// 21 Dec 2026 (Judah): the party games list inside Games → Start a game, so it opens right there like Live games.
// Starting one goes to the party page, where the game runs.
export function PartyInline({ slug }) {
  const { s, err, act } = useParty(slug);
  if (err) return <p className="msg err">{err}</p>;
  if (!s || !s.games) return <p className="muted small">Loading party games…</p>;
  return <Picker s={s} act={act} onMade={() => { window.location.href = `/g/${slug}/party`; }} />;
}
