"use client";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Scene from "../../../components/Scene";
import { api, Msg, Confirm, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { usePlayMode, PlayBar, GameTools } from "../PlayMode";
import { LiveShare } from "../LiveShare";
import GameChat from "../GameChat";
import { PlayingCard } from "../cards/Deck";
import { useBackClose } from "../../../components/useBackClose";
import { deckFor, ROUND_CHOICES } from "../../../../lib/virarRules";
import "../../groups.css";
import "../games.css";
import "../howto.css";
import "../sketch.css";
import "../cards/cards.css";
import "./virar.css";

// Virar (27 Dec 2026, Judah): the family's calling card game, live on everyone's phones. Call how many hands you'll
// make, then make exactly that many. The server deals and checks every card (lib/virar.js, lib/virarRules.js).
const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
const SUIT_NAME = { s: "Spades", h: "Hearts", d: "Diamonds", c: "Clubs" };
const cardName = c => `${c[0] === "T" ? "10" : c[0]}${SUIT[c[1]]}`;
const signed = n => (n > 0 ? "+" : "") + n;
const listOf = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function useGame(slug) {
  const [s, setS] = useState(null), [err, setErr] = useState(null);
  const load = useCallback(() => {
    const w = new URLSearchParams(window.location.search).get("watch") === "1" ? "?watch=1" : "";
    return api(`/api/groups/${slug}/virar${w}`).then(r => { setS(p => ({ ...(p || {}), ...r })); setErr(null); }).catch(e => setErr(e.message));
  }, [slug]);
  const act = useCallback(async b => { const r = await api(`/api/groups/${slug}/virar`, { body: b }); setS(p => ({ ...(p || {}), ...r })); return r; }, [slug]);
  const live = s && s.game && s.game.status === "live";
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) load(); }, live ? 1800 : 4000); return () => clearInterval(t); }, [load, live]);
  return { s, err, act };
}
// Run an action and show what came back under the buttons.
function useRun(act) {
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  const run = async (b, ok) => {
    setMsg(null); setBusy(true);
    try { await act(b); if (ok) setMsg({ text: ok }); return true; }
    catch (e) { setMsg({ text: e.message, err: true }); return false; }
    finally { setBusy(false); }
  };
  return { msg, busy, run };
}

export default function Virar({ slug }) {
  const { s, err, act } = useGame(slug);
  const [fresh, setFresh] = useState(false), [watch, setWatch] = useState(false);
  const pm = usePlayMode("virar-" + slug);
  useEffect(() => { setWatch(new URLSearchParams(window.location.search).get("watch") === "1"); }, []);
  const g = s && s.game;
  const setup = s && !watch && (!g || (g.status === "over" && fresh));
  const live = g && !setup && g.status === "live";
  const title = g && !setup ? g.name : "Virar Fast";
  return (
    <div className={"g-inner vr-wrap" + (live ? " in-game" : "") + (watch ? " vr-watch" : "")}>
      {pm.on && live ? <PlayBar title={g.name} sub={`Round ${g.cur.round}`} onExit={pm.exit} /> :
        <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: title }]} />}
      {!live && <Scene compact slim>
        <h1>{title}</h1>
        {g && !setup && <p className="lede">{g.status === "open" ? `${g.hostName} opened the table. Sit down, then ${g.isHost ? "start when everyone’s here" : "wait for the start"}.` : "Game over. Here’s how it finished."}</p>}
      </Scene>}
      <main className={"page vr-page" + (live ? " vr-live" : "")}>
        {err && !s && <section className="card"><h2>Can’t open the table</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Shuffling the deck…</span></p></section>}
        {s && watch && !g && <section className="card center"><p>No Virar game on right now. It shows here as soon as one opens.</p></section>}
        {setup && <Setup s={s} act={act} onMade={() => setFresh(false)} />}
        {g && !setup && g.status === "open" && <Lobby g={g} act={act} watch={watch} />}
        {live && <>
          {!pm.on && !watch && <GameTools onFull={pm.enter}
            right={<a className="gt-full gt-watch" href={`/g/${slug}/virar?watch=1`} target="_blank" rel="noopener" title="Open the big-screen view for a TV or laptop" aria-label="Watch on TV">👀<span className="vr-wl"> Watch on TV</span></a>} />}
          <Table g={g} act={act} watch={watch} />
        </>}
        {g && !setup && g.status === "over" && <Over g={g} watch={watch} onNew={() => setFresh(true)} />}
        {s && !watch && !pm.on && <Rules open={!live && !(g && g.status === "over")} />}
      </main>
      {g && !setup && g.status !== "over" && <GameChat slug={slug} kind="virar" id={g.id} />}
      {!pm.on && <GroupTabLinks slug={slug} />}
    </div>
  );
}

function Setup({ s, act, onMade }) {
  // 31 Dec 2026 (Judah): the first question is how you're playing. Real cards at the table: only the scorer.
  // On the app: the app deals to everyone's phones (the table settings below).
  const [how, setHow] = useState(null);
  const [rounds, setRounds] = useState(0), [plays, setPlays] = useState(true);
  const { msg, busy, run } = useRun(act);
  const scorer = `/virar-fast/scorer?group=${encodeURIComponent(s.group.slug)}`;
  return (
    <section className="card vr-setup">
      <h2>How are you playing Virar Fast?</h2>
      <div className="vr-how" role="radiogroup" aria-label="How are you playing?">
        <button type="button" role="radio" aria-checked={how === "real"} className={"vr-how-o" + (how === "real" ? " on" : "")} onClick={() => setHow("real")}>
          <span className="vr-how-e" aria-hidden="true">🃏</span><b>With real cards</b><small>You deal a real pack at the table. One phone keeps score: tap what everyone calls and makes, and the points add up.</small>
        </button>
        <button type="button" role="radio" aria-checked={how === "app"} className={"vr-how-o" + (how === "app" ? " on" : "")} onClick={() => setHow("app")}>
          <span className="vr-how-e" aria-hidden="true">📱</span><b>On the app</b><small>Everyone plays on their own phone. The app deals, checks every call and keeps score. For 3 to 10 players.</small>
        </button>
      </div>
      {how === "real" && <>
        <p className="muted">Scores stay on this phone. Use any number of rounds; the scorer won’t let the calls add up to the cards each.</p>
        <a className="btn red wide" href={scorer}>Open the scorer</a>
      </>}
      {how === "app" && <>
        <p className="muted">The app takes the right cards out for the number of players. Everyone in {s.group.name} gets a notification to sit down.</p>
        <h3 className="g-sub">Rounds</h3>
        <div className="ct-row">{ROUND_CHOICES.map(n => <button key={n} type="button" aria-pressed={rounds === n} className={"sk-chip" + (rounds === n ? " on" : "")} onClick={() => setRounds(n)}>{n || "Until we stop"}</button>)}</div>
        <label className="ct-check"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /> I’m playing too</label>
        <button className="btn red wide" disabled={busy} onClick={async () => { if (await run({ action: "create", rounds, hostPlays: plays })) onMade(); }}>{busy ? "Setting up…" : "Open the table"}</button>
      </>}
      <Msg m={msg} />
    </section>
  );
}

// Which cards come out for this many players, in words and pictures.
function CardsOut({ n }) {
  const { cards, removed } = deckFor(n);
  return (
    <div className="vr-out">
      <p><b>{n} players: {cards} cards each.</b> {removed.length ? `${plural(removed.length, "card")} ${removed.length === 1 ? "comes" : "come"} out:` : "The whole deck is used."}</p>
      {removed.length > 0 && <div className="vr-out-cards">{removed.map(c => <PlayingCard key={c} c={c} size="sm" />)}</div>}
    </div>
  );
}

function Lobby({ g, act, watch }) {
  const { msg, busy, run } = useRun(act);
  const n = g.people.length;
  return (
    <section className="card vr-lobby">
      <h2>{plural(n, "player")} at the table</h2>
      <ul className="vr-seats">{g.people.map(p => <li key={p.id}><span className="ct-av">{p.name.slice(0, 1)}</span><b>{p.name}{p.me ? " (you)" : ""}</b>
        {g.isHost && !p.me && !watch && <button type="button" className="linkbtn" aria-label={`Remove ${p.name}`} onClick={() => run({ action: "remove", userId: p.id })}>Remove</button>}</li>)}</ul>
      {n >= g.min ? <CardsOut n={n} /> : <p className="muted">Virar needs at least {g.min} players.</p>}
      <p className="muted small">Whoever calls the most hands picks trumps each round. {g.rounds ? `${g.rounds} rounds.` : `Play until ${g.isHost ? "you end" : `${g.hostName} ends`} the game.`}</p>
      {!watch && <>
        {g.isHost && <button className="btn red wide" disabled={busy || n < g.min} onClick={() => run({ action: "start" })}>{n < g.min ? `Waiting for ${plural(g.min - n, "more player")}` : `Deal to ${n} players`}</button>}
        {!g.seated && n < g.max && <button className={"btn wide" + (g.isHost ? "" : " red")} disabled={busy} onClick={() => run({ action: "join" }, "You’re in. Waiting for the deal.")}>Sit down</button>}
        <div className="ct-row">
          <LiveShare game="Virar" label="Invite" />
          {g.seated && <button className="btn sm" onClick={() => run({ action: "leave" })}>Leave the table</button>}
          {g.isHost && <Confirm className="btn sm" ask="Close this table?" yes="Close it" onConfirm={() => run({ action: "end" })}>Close the table</Confirm>}
        </div>
        <Msg m={msg} />
      </>}
    </section>
  );
}

// ---------- The table ----------
function Table({ g, act, watch }) {
  const c = g.cur, n = c.seats.length;
  const { msg, busy, run } = useRun(act);
  const [sheet, setSheet] = useState(false);
  const closeSheet = useCallback(() => setSheet(false), []);
  // The table is drawn from your own chair: you're bottom left, then everyone clockwise in playing order.
  const at = Math.max(0, c.seats.findIndex(p => p.me));
  const seats = c.seats.map((_, i) => c.seats[(at + i) % n]);
  const down = Math.ceil(n / 2);
  // Once a hand is won it stays on the table until the winner leads the next one.
  const showLast = !c.trick.length && c.last;
  const pile = showLast ? c.last.cards : c.trick;
  const cardOf = Object.fromEntries(pile.map(x => [x.by, x.c]));
  const turn = c.seats.find(p => p.id === c.turn);
  const winner = showLast && c.seats.find(p => p.id === c.last.by);
  const status = c.phase === "scored" ? `Round ${c.round} is done` : c.phase === "call" ? (c.myTurn ? "Your call" : `${turn ? turn.name : ""} is calling`)
    : c.phase === "trump" ? (c.myTurn ? "You pick trumps" : `${turn ? turn.name : ""} is picking trumps`)
    : c.myTurn ? (c.trick.length ? "Your turn" : "You lead") : turn ? `${turn.name} ${c.trick.length ? "to play" : "leads"}` : "";
  const Seat = p => (
    <div key={p.id} className={"vr-seat" + (p.id === c.turn ? " turn" : "") + (p.me ? " me" : "") + (showLast && p.id === c.last.by ? " won" : "") + (p.gone ? " gone" : "")}>
      <div className="vr-spot">{cardOf[p.id] ? <PlayingCard key={cardOf[p.id]} c={cardOf[p.id]} size="md" glow={!!showLast && p.id === c.last.by} /> : <span className="pc pc-md pc-slot" />}</div>
      <b>{p.me ? "You" : p.name}</b>
      <span className={"vr-count" + (p.call === null || c.phase === "call" || c.phase === "trump" ? "" : p.made === p.call ? " hit" : p.made > p.call ? " over" : "")} aria-label={p.call === null ? "Hasn’t called yet" : `Made ${p.made}, called ${p.call}`}>{p.call === null ? "–" : c.phase === "call" || c.phase === "trump" ? `calls ${p.call}` : `${p.made} of ${p.call}`}</span>
      <small>{p.gone ? "Left" : `${p.total} pts`}</small>
      {p.id === c.dealer && <i className="vr-d" title="Dealer" aria-label="Dealer">D</i>}
    </div>
  );
  return (
    <section className="vr-game">
      <div className="ct-felt vr-felt">
        <span className="ct-felt-ring" />
        <div className="ct-felt-top">
          <span className="ct-street">Round {c.round}{g.rounds ? ` of ${g.rounds}` : ""}</span>
          <span className="ct-street">{c.trump ? <>Trumps <span className={"vr-suit " + c.trump} role="img" aria-label={SUIT_NAME[c.trump]}>{SUIT[c.trump]}</span></> : c.phase === "call" || c.phase === "trump" ? "Trumps not picked yet" : "No trumps"}</span>
          <button type="button" className="vr-pill" onClick={() => setSheet(true)}>Scores</button>
        </div>
        <div className="vr-side" style={{ "--n": n - down }}>{seats.slice(down).reverse().map(Seat)}</div>
        <div className="vr-mid" role="status" aria-live="polite">
          <b>{status}</b>
          <small>{winner ? `${winner.me ? "You" : winner.name} won that hand. ` : ""}{c.phase === "call" ? `Called so far: ${c.called}. ${c.cards} hands to win.` : c.phase === "trump" ? `Highest call: ${turn ? turn.call : ""}. ${c.called} called, ${c.cards} hands to win.` : c.phase === "play" ? `Hand ${Math.min(c.tricks + 1, c.cards)} of ${c.cards} · ${c.called} called` : ""}</small>
        </div>
        <div className="vr-side" style={{ "--n": down }}>{seats.slice(0, down).map(Seat)}</div>
      </div>
      {c.phase === "scored" ? <RoundEnd g={g} run={run} busy={busy} watch={watch} />
        : c.hand ? <Mine key={c.round} c={c} run={run} busy={busy} /> : watch ? null : <section className="card vr-dock center"><p>{g.seated ? "You’ll be dealt in from the next round." : "You’re watching this game."}</p></section>}
      {!watch && <>
        <Msg m={msg} />
        {!g.seated && <Ask g={g} run={run} />}
        <Tools g={g} run={run} turn={turn} />
      </>}
      {sheet && <Sheet title="Scorecard" onClose={closeSheet}><Scorecard g={g} /></Sheet>}
    </section>
  );
}

// Your cards, and the one thing you can do now: call, pick trumps, or play a card.
function Mine({ c, run, busy }) {
  const [pick, setPick] = useState(null), [num, setNum] = useState(null);
  useEffect(() => { setPick(null); setNum(null); }, [c.phase, c.tricks]);
  const playing = c.myTurn && c.phase === "play", calling = c.myTurn && c.phase === "call", picking = c.myTurn && c.phase === "trump";
  const [suit, setSuit] = useState(null);
  const can = x => !playing || c.legal.includes(x);
  const go = x => run({ action: "play", c: x });
  const lead = c.trick[0] && c.trick[0].c[1];
  const rows = c.hand.length > 9 ? [c.hand.slice(0, Math.ceil(c.hand.length / 2)), c.hand.slice(Math.ceil(c.hand.length / 2))] : [c.hand];
  return (
    <section className={"card vr-dock" + (c.myTurn ? " mine" : "")}>
      <div className="vr-hand" aria-label="Your cards">{rows.map((r, i) => <div key={i} className="vr-row">{r.map(x =>
        <button key={x} type="button" className={"vr-card" + (pick === x ? " up" : "") + (can(x) ? "" : " no")} aria-pressed={pick === x} disabled={playing && !can(x)}
          onClick={() => { if (pick === x && playing && !busy) go(x); else setPick(pick === x ? null : x); }}><PlayingCard c={x} size="lg" /></button>)}</div>)}</div>
      {calling && <>
        <div className="vr-nums" style={{ "--n": c.cards < 9 ? c.cards + 1 : Math.ceil((c.cards + 1) / 2) }} role="group" aria-label="Your call">{Array.from({ length: c.cards + 1 }, (_, i) => <button key={i} type="button" disabled={c.blocked === i} aria-pressed={num === i} className={num === i ? "on" : ""} onClick={() => setNum(i)}>{i}</button>)}</div>
        {c.blocked !== null && <p className="muted small center">You can’t call {c.blocked}: the calls can’t add up to {c.cards}.</p>}
        <button className="btn red wide" disabled={busy || num === null} onClick={() => run({ action: "call", n: num })}>{num === null ? "How many hands will you make?" : `Call ${num}`}</button>
      </>}
      {picking && <>
        <div className="vr-suits" role="group" aria-label="Trumps">{["s", "h", "c", "d", "none"].map(k => <button key={k} type="button" aria-pressed={suit === k} className={k + (suit === k ? " on" : "")} onClick={() => setSuit(k)}><span aria-hidden="true">{SUIT[k] || "✕"}</span>{SUIT_NAME[k] || "None"}</button>)}</div>
        <button className="btn red wide" disabled={busy || !suit} onClick={() => run({ action: "trump", suit })}>{suit === "none" ? "Play with no trumps" : suit ? `Make ${SUIT_NAME[suit].toLowerCase()} trumps` : "You called the most: pick trumps"}</button>
      </>}
      {playing && <button className="btn red wide" disabled={busy || !pick || !can(pick)} onClick={() => go(pick)}>{pick ? `Play ${cardName(pick)}` : lead && c.hand.some(x => x[1] === lead) ? `Follow ${SUIT[lead]}: pick a card` : "Pick a card"}</button>}
      {!c.myTurn && <p className="vr-wait muted">{c.phase === "call" ? "Look at your cards while the others call." : c.phase === "trump" ? "Play starts once trumps are picked." : "Waiting for the others."}</p>}
    </section>
  );
}

function RoundEnd({ g, run, busy, watch }) {
  const c = g.cur;
  const few = g.people.length < g.min;
  return (
    <section className="card vr-dock">
      <table className="vr-round"><caption className="sr-only">Round {c.round}</caption>
        <thead><tr><th scope="col">Player</th><th scope="col">Called</th><th scope="col">Made</th><th scope="col">Points</th><th scope="col">Total</th></tr></thead>
        <tbody>{[...c.seats].sort((a, b) => b.total - a.total).map(p => <tr key={p.id} className={p.me ? "me" : ""}><th scope="row">{p.name}</th><td>{p.call}</td><td>{p.made}</td><td className={p.pts > 0 ? "up" : p.pts < 0 ? "down" : ""}>{signed(p.pts)}</td><td><b>{p.total}</b></td></tr>)}</tbody></table>
      {few ? <p className="muted center">Virar needs at least {g.min} players for another round.</p>
        : g.canDeal && !watch ? <button className="btn red wide" disabled={busy} onClick={() => run({ action: "deal" })}>Deal round {c.round + 1}</button>
          : <p className="muted center">{g.nextDealer ? `${g.nextDealer.name} deals next.` : ""}</p>}
    </section>
  );
}

function Ask({ g, run }) {
  if (g.myAsk) return <p className="vr-asked">Waiting for {g.hostName} to let you in. <button className="linkbtn" onClick={() => run({ action: "unask" })}>Stop asking</button></p>;
  if (g.people.length >= g.max) return null;
  return <button className="btn gold wide" onClick={() => run({ action: "join" })}>{g.isHost ? "Join from the next round" : "Ask to join"}</button>;
}

function Tools({ g, run, turn }) {
  const others = g.people.filter(p => !p.me);
  return (
    <>
      {g.requests.map(r => <div key={r.id} className="ct-ask" role="status"><span>🪑 <b>{r.name}</b> wants to play</span>
        <button className="btn sm" onClick={() => run({ action: "let", userId: r.id, yes: false })}>Not now</button>
        <button className="btn green sm" onClick={() => run({ action: "let", userId: r.id, yes: true }, `${r.name} is in from the next round.`)}>Let in</button></div>)}
      <details className="card vr-tools">
        <summary><b>{g.isHost ? "Host tools" : "Table options"}</b></summary>
        <div className="ct-row">
          <LiveShare game="Virar" label="Invite" />
          {g.isHost && turn && !turn.me && <Confirm className="btn sm" ask={`Move for ${turn.name}? The app makes the smallest call it can, picks their longest suit as trumps, or plays their lowest card.`} yes="Move for them" onConfirm={() => run({ action: "playfor", userId: turn.id })}>Move for {turn.name}</Confirm>}
          {g.isHost && others.map(p => <Confirm key={p.id} className="btn sm" ask={`Take ${p.name} out of the game? The app finishes this round for them, and their score stays.`} yes="Remove" onConfirm={() => run({ action: "remove", userId: p.id }, `${p.name} has left the game.`)}>Remove {p.name}</Confirm>)}
          {g.seated && <Confirm className="btn sm" ask={`Leave the game? The app finishes this round for you, and your score stays.${g.isHost ? " The next player becomes the host." : ""}`} yes="Leave" onConfirm={() => run({ action: "leave" })}>Leave the game</Confirm>}
          {g.isHost && <Confirm className="btn sm" ask={g.cur.phase === "scored" ? "End the game for everyone?" : "End the game now? This round won’t count."} yes="End the game" onConfirm={() => run({ action: "end" })}>End the game</Confirm>}
        </div>
      </details>
    </>
  );
}

// Every round so far: what each person called, and the points they got for it.
function Scorecard({ g }) {
  const ps = g.players;
  if (!g.history.length) return <p className="muted">The first round is still being played.</p>;
  return (
    <div className="vr-scroll" tabIndex={0} role="region" aria-label="Scorecard">
      <table className="vr-card-t">
        <thead><tr><th scope="col">Round</th>{ps.map(p => <th key={p.id} scope="col">{p.name}</th>)}</tr></thead>
        <tbody>{g.history.map(h => <tr key={h.n}><th scope="row">{h.n}{h.trump ? <span className={"vr-suit-l " + h.trump}> {SUIT[h.trump]}</span> : null}</th>{ps.map(p => { const r = h.rows[p.id]; return <td key={p.id}>{r ? <><b className={r.pts > 0 ? "up" : r.pts < 0 ? "down" : ""}>{signed(r.pts)}</b><small>{r.made} of {r.call}</small></> : "–"}</td>; })}</tr>)}</tbody>
        <tfoot><tr><th scope="row">Total</th>{ps.map(p => <td key={p.id}><b>{p.total}</b></td>)}</tr></tfoot>
      </table>
      <p className="muted small">The small numbers are hands made, out of hands called.</p>
    </div>
  );
}

function Sheet({ title, onClose, children }) {
  useBackClose(true, onClose);
  useEffect(() => { const k = e => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return createPortal(<div className="ct-sheet-back" onClick={onClose}><section className="ct-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
    <div className="ct-sheet-head"><b>{title}</b><button type="button" className="ct-sheet-x" onClick={onClose} aria-label="Close">✕</button></div>{children}</section></div>, document.body);
}

function Over({ g, onNew, watch }) {
  const [party, setParty] = useState(true);
  useEffect(() => { const i = setTimeout(() => setParty(false), 4000); return () => clearTimeout(i); }, []);
  const played = g.history && g.history.length;
  const st = played ? [...g.players].sort((a, b) => b.total - a.total) : [];
  const top = st.filter(p => p.total === st[0].total);
  return (
    <section className="card sk-over vr-over">
      <Confetti show={party && st.length > 0} />
      <h2>{!played ? "No rounds were finished" : top.length > 1 ? `🏆 ${listOf(top.map(p => p.name))} tie on ${top[0].total}!` : `🏆 ${top[0].name} wins with ${top[0].total}!`}</h2>
      {st.length > 0 && <><ol className="sk-final">{st.map(p => <li key={p.id}><span>{st.findIndex(x => x.total === p.total) + 1}</span><b>{p.name}</b><em>{p.total}</em></li>)}</ol><Scorecard g={g} /></>}
      {!watch && <button className="btn red wide" onClick={onNew}>Open a new table</button>}
    </section>
  );
}

function Rules({ open: o }) {
  const [open, setOpen] = useState(o);
  return (
    <section className={"card gm-rules" + (open ? " open" : "")}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>How to play</b><small>Call how many hands you’ll make, then make exactly that many.</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <div className="gm-rules-body"><ol>
        <li>Everyone gets the same number of cards. If the deck doesn’t divide evenly, the lowest cards come out first: the 2s, then the 3s. With 6 players the four 2s come out and everyone gets 8.</li>
        <li>Starting after the dealer, everyone <b>calls</b> how many hands they’ll make. The calls can’t add up to the number of cards each person holds, so the dealer, who calls last, has one number they can’t say.</li>
        <li>Whoever called the most hands picks <b>trumps</b> for the round, or decides to play with none. If two people tie, it’s the one who called first.</li>
        <li>The player after the dealer leads. Follow the suit that was led if you can; if you can’t, play anything. The highest trump wins the hand, or the highest card of the suit led if nobody played a trump. The winner leads the next one.</li>
        <li><b>Make exactly your call</b> and you score double it: call 3, make 3, score 6. Calling 0 and making 0 scores 0.</li>
        <li><b>Miss it, over or under,</b> and you lose your call plus the difference: call 5, make 4, score −6. Call 1, make 2, score −2.</li>
        <li><b>Bonus:</b> call and make every hand for 50 extra, or all but one for 25 extra. With 8 cards, that’s 66 for 8 and 39 for 7.</li>
        <li>The deal moves round one place each round. The highest total at the end wins.</li>
      </ol></div>}
    </section>
  );
}
