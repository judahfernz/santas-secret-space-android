"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Scene from "../../../components/Scene";
import { api, Msg, Confirm, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { usePlayMode, PlayBar, GameTools } from "../PlayMode";
import { LiveShare } from "../LiveShare";
import GameChat from "../GameChat";
import { N, CENTRE, POINTS, PREMIUM, DIST, checkPlay } from "../../../../lib/wordtilesRules";
import "../../groups.css";
import "../games.css";
import "../howto.css";
import "../sketch.css";
import "../cards/cards.css";
import "./tiles.css";
import { useBackClose } from "../../../components/useBackClose";

// Word Tiles (20 Dec 2026, Judah): the classic crossword tile game, live for a group. Tap a tile on your rack, then a
// square on the board. Tap a tile you've put down to take it back. The server checks every word (lib/wordtiles.js).
const PLABEL = { TW: "3W", DW: "2W", TL: "3L", DL: "2L" };
const PNAME = { TW: "Triple word", DW: "Double word", TL: "Triple letter", DL: "Double letter" };

function useGame(slug) {
  const [s, setS] = useState(null), [err, setErr] = useState(null);
  const load = useCallback(() => api(`/api/groups/${slug}/wordtiles`).then(r => { setS(p => ({ ...(p || {}), ...r })); setErr(null); }).catch(e => setErr(e.message)), [slug]);
  const act = useCallback(async b => { const r = await api(`/api/groups/${slug}/wordtiles`, { body: b }); setS(p => ({ ...(p || {}), ...r })); return r; }, [slug]);
  const live = s && s.game && s.game.status === "live";
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) load(); }, live ? 2000 : 4000); return () => clearInterval(t); }, [load, live]);
  return { s, err, act };
}

export default function WordTiles({ slug }) {
  const { s, err, act } = useGame(slug);
  const [fresh, setFresh] = useState(false);
  const pm = usePlayMode("wordtiles-" + slug);
  const [watch, setWatch] = useState(false);
  useEffect(() => { setWatch(new URLSearchParams(window.location.search).get("watch") === "1"); }, []);
  useEffect(() => { document.documentElement.classList.add("wt-on"); return () => document.documentElement.classList.remove("wt-on"); }, []);
  const g = s && s.game;
  const setup = s && (!g || (g.status === "over" && fresh));
  const live = g && !setup && g.status === "live";
  const title = g && !setup ? g.name : "Word Tiles";
  return (
    <div className={"g-inner wt-wrap" + (live ? " in-game" : "") + (watch ? " wt-watch" : "")}>
      {pm.on && live ? <PlayBar title={g.name} sub={g.myTurn ? "Your turn" : g.turn ? `${(g.players.find(p => p.id === g.turn) || {}).name}’s turn` : ""} onExit={pm.exit} /> :
        <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: title }]} />}
      {!live && <Scene compact slim>
        <h1>{title}</h1>
        {g && !setup && <p className="lede">{g.status === "open" ? `${g.hostName} opened the table. Sit down, then ${g.isHost ? "start when everyone’s here" : "wait for the start"}.` : "Game over. Here’s how it finished."}</p>}
      </Scene>}
      <main className={"page wt-page" + (live ? " wt-live" : "")}>
        {err && !s && <section className="card"><h2>Can’t open the table</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Shaking the tile bag…</span></p></section>}
        {setup && <Setup s={s} act={act} onMade={() => setFresh(false)} />}
        {g && !setup && g.status === "open" && <Lobby g={g} act={act} />}
        {live && <>
          {!pm.on && !watch && <GameTools onFull={pm.enter}
            right={<a className="gt-full gt-watch" href={`/g/${slug}/wordtiles?watch=1`} target="_blank" rel="noopener" title="Open the big-screen view for a TV or laptop" aria-label="Watch on TV">👀<span className="gt-wl"> Watch on TV</span></a>} />}
          <Board g={g} act={act} watch={watch} />
        </>}
        {g && !setup && g.status === "over" && <Over g={g} onNew={() => setFresh(true)} />}
        {g && !setup && !pm.on && !watch && <Rules open={g.status === "open"} />}
      </main>
      {g && !setup && g.status !== "over" && <GameChat slug={slug} kind="tiles" id={g.id} />}
      {!pm.on && <GroupTabLinks slug={slug} />}
    </div>
  );
}

function Setup({ s, act, onMade }) {
  const [timer, setTimer] = useState(0), [plays, setPlays] = useState(true);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(null);
  async function go() {
    setBusy(true); setMsg(null);
    try { await act({ action: "create", timer, hostPlays: plays }); onMade(); } catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card wt-setup">
      <h2>Open a Word Tiles table for {s.group.name}</h2>
      <p className="muted">The classic crossword tile game for 2 to 4 players: 100 tiles, 7 on each rack, a 15 × 15 board with bonus squares. Every word is checked as it’s played. Everyone in the group gets a notification to sit down.</p>
      <h3 className="g-sub">Time for each turn</h3>
      <div className="ct-row">{(s.timers || [0, 2, 3, 5, 10]).map(m => <button key={m} type="button" className={"sk-chip" + (timer === m ? " on" : "")} onClick={() => setTimer(m)}>{m ? `${m} min` : "No limit"}</button>)}</div>
      {timer > 0 && <p className="muted small">If someone takes longer than {timer} minutes, their turn passes.</p>}
      <label className="ct-check"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /> I’m playing too</label>
      <button className="btn red wide" disabled={busy} onClick={go}>{busy ? "Setting up…" : "Open the table"}</button>
      <Msg m={msg} />
    </section>
  );
}

function Lobby({ g, act }) {
  const [msg, setMsg] = useState(null);
  const run = async (b, ok) => { setMsg(null); try { await act(b); if (ok) setMsg({ text: ok }); } catch (e) { setMsg({ text: e.message, err: true }); } };
  const n = g.waiting.length;
  return (
    <section className="card wt-lobby">
      <div className="wt-lobby-tiles" aria-hidden="true">{"WORDS".split("").map((l, i) => <span key={i} className="wt-tile big"><b>{l}</b><i>{POINTS[l]}</i></span>)}</div>
      <h2>{n} of {g.max} seats taken</h2>
      <ul className="wt-seats">{g.waiting.map(p => <li key={p.id}><span className="ct-av">{p.name.slice(0, 1)}</span><b>{p.name}{p.me ? " (you)" : ""}</b></li>)}
        {Array.from({ length: Math.max(0, g.max - n) }).map((_, i) => <li key={"e" + i} className="empty">Empty seat</li>)}</ul>
      {g.timer > 0 && <p className="muted small">{g.timer} minutes a turn.</p>}
      <div className="ct-row">
        {!g.seated && n < g.max && <button className="btn red" onClick={() => run({ action: "join" }, "You’re in. Waiting for the start.")}>Sit down</button>}
        {g.seated && <button className="btn sm" onClick={() => run({ action: "leave" })}>Leave the table</button>}
        {g.isHost && <button className="btn red" disabled={n < 2} onClick={() => run({ action: "start" })}>{n < 2 ? "Waiting for a second player" : `Start with ${n} players`}</button>}
        <LiveShare game="Word Tiles" label="Invite" />
        {g.isHost && <Confirm className="btn sm" ask="Close this table?" yes="Close it" onConfirm={() => run({ action: "end" })}>Close the table</Confirm>}
      </div>
      <Msg m={msg} />
    </section>
  );
}

// The board, the scores, your rack and your moves.
function Board({ g, act, watch }) {
  const [pending, setPending] = useState([]);           // [{ i, k, l, blank }] tiles you've put down this turn
  const [sel, setSel] = useState(null);                 // rack position picked
  const [order, setOrder] = useState([]);               // your rack in the order you like it
  const [swap, setSwap] = useState(null);               // positions picked to swap, or null
  const [blankAt, setBlankAt] = useState(null);         // a square waiting for a blank's letter
  const [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(null);             // "moves" | "bag" | null
  const rackKey = (g.rack || []).join("");
  useEffect(() => { setOrder((g.rack || []).map((l, k) => k)); setPending([]); setSel(null); setSwap(null); }, [rackKey]);
  useEffect(() => { if (!g.myTurn) { setPending([]); setSwap(null); } }, [g.myTurn]);
  const used = new Set(pending.map(p => p.k));
  const board = useMemo(() => { const b = [...g.board]; pending.forEach(p => { b[p.i] = p.blank ? p.l.toLowerCase() : p.l; }); return b; }, [g.board, pending]);
  const pendAt = Object.fromEntries(pending.map(p => [p.i, p]));
  const lastCells = new Set((g.last && g.last.kind === "play" && g.last.cells) || []);
  const preview = useMemo(() => pending.length ? checkPlay(g.board, g.rack || [], pending.map(p => ({ i: p.i, l: p.l, blank: p.blank })), () => true) : null, [pending, g.board, g.rack]);
  const turnName = g.turn && (g.players.find(p => p.id === g.turn) || {}).name;
  const left = useTimer(g);

  function tapSquare(i) {
    if (watch || !g.myTurn || swap) return;
    if (pendAt[i]) { setPending(pending.filter(p => p.i !== i)); return; }
    if (g.board[i] || sel === null) return;
    const l = g.rack[sel];
    if (l === "?") { setBlankAt({ i, k: sel }); return; }
    setPending([...pending, { i, k: sel, l, blank: false }]);
    const next = order.find(k => k !== sel && !used.has(k));
    setSel(next === undefined ? null : next);
  }
  function tapRack(k) {
    if (!g.myTurn) { setSel(k === sel ? null : k); return; }
    if (swap) { setSwap(swap.includes(k) ? swap.filter(x => x !== k) : [...swap, k]); return; }
    setSel(k === sel ? null : k);
  }
  async function send(b, ok) {
    setBusy(true); setMsg(null);
    try { const r = await act(b); setPending([]); setSwap(null); setSel(null); if (ok) setMsg({ text: typeof ok === "function" ? ok(r) : ok }); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    setBusy(false);
  }
  const shuffle = () => { const o = [...order]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } setOrder(o); };
  const recall = () => { setPending([]); setSel(null); };
  const me = g.players.find(p => p.me);

  return (
    <section className="wt-game">
      <div className="wt-top">
        <ol className="wt-scores">{g.players.map(p => <li key={p.id} className={(p.id === g.turn ? "on " : "") + (p.gone ? "gone" : "")}>
          <span className="ct-av">{p.name.slice(0, 1)}</span><span><b>{p.name}{p.me ? " (you)" : ""}</b><small>{p.gone ? "Left" : `${p.tiles} tiles`}</small></span><em>{p.score}</em></li>)}</ol>
        <div className="wt-status" role="status" aria-live="polite">
          {g.myTurn ? <b className="wt-yours">Your turn{left !== null ? ` · ${left}` : ""}</b> : <span>{turnName ? `${turnName}’s turn` : ""}{left !== null && turnName ? ` · ${left}` : ""}</span>}
          {g.last && <span className="wt-last">{lastText(g.last)}</span>}
          <span className="wt-stat-btns">
            <button type="button" className="wt-pill" onClick={() => setSheet("bag")} aria-label={`${g.bag} tiles in the bag`}>🎒 {g.bag}</button>
            <button type="button" className="wt-pill" onClick={() => setSheet("moves")} aria-label="Moves so far">🕘 Moves</button>
          </span>
        </div>
      </div>

      <div className="wt-boardbox">
        <div className="wt-board" role="grid" aria-label="Board">
          {board.map((c, i) => {
            const p = PREMIUM[i], pend = pendAt[i];
            return <button key={i} type="button" role="gridcell" className={"wt-sq" + (p ? " p-" + p : "") + (i === CENTRE ? " star" : "") + (c ? " has" : "") + (pend ? " pend" : "") + (lastCells.has(i) ? " last" : "")}
              onClick={() => tapSquare(i)} aria-label={c ? `${c.toUpperCase()}${c !== c.toUpperCase() ? " (blank)" : ""}` : i === CENTRE ? "Centre star" : p ? PNAME[p] : "Empty"} tabIndex={c && !pend ? -1 : 0}>
              {c ? <span className={"wt-tile" + (c !== c.toUpperCase() ? " blank" : "")}><b>{c.toUpperCase()}</b>{c === c.toUpperCase() && <i>{POINTS[c]}</i>}</span>
                : i === CENTRE ? <span className="wt-star" aria-hidden="true">★</span> : p ? <span className="wt-pl" aria-hidden="true">{PLABEL[p]}</span> : null}
            </button>;
          })}
        </div>
      </div>

      {g.rack && <div className="wt-dock">
        {g.myTurn && pending.length > 0 && <p className={"wt-preview" + (preview && preview.error ? " bad" : "")}>{preview && preview.error ? preview.error : `${preview.words.map(w => w.w).join(", ")}: ${preview.score} points${preview.bingo ? " (with the 50 bonus!)" : ""}`}</p>}
        {swap && <p className="wt-preview">Tap the tiles to swap, then Swap.</p>}
        <div className="wt-rack" aria-label="Your tiles">
          {order.map(k => used.has(k) ? null : <button key={k} type="button" className={"wt-tile rack" + (sel === k ? " sel" : "") + (swap && swap.includes(k) ? " swap" : "") + (g.rack[k] === "?" ? " blank" : "")} onClick={() => tapRack(k)} aria-pressed={sel === k} aria-label={g.rack[k] === "?" ? "Blank tile" : g.rack[k]}>
            <b>{g.rack[k] === "?" ? "" : g.rack[k]}</b><i>{POINTS[g.rack[k]] || ""}</i></button>)}
        </div>
        <div className="wt-btns">
          <button type="button" className="wt-ico" onClick={pending.length ? recall : shuffle} aria-label={pending.length ? "Take your tiles back" : "Shuffle your tiles"} title={pending.length ? "Take back" : "Shuffle"}>{pending.length ? "↩" : "🔀"}</button>
          {g.myTurn && !swap && <>
            <button type="button" className="btn sm" disabled={busy || g.bag < 7} title={g.bag < 7 ? "Swapping needs at least 7 tiles in the bag" : ""} onClick={() => { recall(); setSwap([]); }}>Swap</button>
            <Confirm className="btn sm" ask="Pass your turn?" yes="Pass" onConfirm={() => send({ action: "pass" }, "You passed.")}>Pass</Confirm>
            <button type="button" className="btn red wt-play" disabled={busy || !pending.length || !!(preview && preview.error)} onClick={() => send({ action: "play", tiles: pending.map(p => ({ i: p.i, l: p.l, blank: p.blank })) }, r => r.last ? `${r.last.words.map(w => w.w).join(", ")}: ${r.last.score} points${r.last.bingo ? " 🎉" : ""}` : null)}>
              {busy ? "Checking…" : pending.length && preview && !preview.error ? `Play · ${preview.score}` : "Play"}</button>
          </>}
          {g.myTurn && swap && <>
            <button type="button" className="btn sm" onClick={() => setSwap(null)}>Cancel</button>
            <button type="button" className="btn red wt-play" disabled={busy || !swap.length} onClick={() => send({ action: "exchange", letters: swap.map(k => g.rack[k]) }, "Swapped. Your turn passes.")}>Swap {swap.length || ""} {swap.length === 1 ? "tile" : "tiles"}</button>
          </>}
          {!g.myTurn && <span className="wt-wait">{turnName ? `Waiting for ${turnName}…` : ""}</span>}
        </div>
        <Msg m={msg} />
      </div>}
      {!g.rack && <div className="wt-dock wt-onlook">
        <span className="muted small">You’re watching.</span>
        {!watch && <JoinAsk g={g} act={act} />}
      </div>}
      {g.isHost && !watch && <HostTools g={g} act={act} />}
      {blankAt && <Sheet title="Which letter is the blank?" onClose={() => setBlankAt(null)}>
        <div className="wt-abc">{"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(l => <button key={l} type="button" className="wt-tile" onClick={() => {
          setPending([...pending, { i: blankAt.i, k: blankAt.k, l, blank: true }]); setBlankAt(null);
          const next = order.find(k => k !== blankAt.k && !used.has(k)); setSel(next === undefined ? null : next);
        }}><b>{l}</b></button>)}</div>
        <p className="muted small">A blank scores 0, whatever letter it stands for.</p>
      </Sheet>}
      {sheet === "moves" && <Sheet title="Moves so far" onClose={() => setSheet(null)}>
        {g.moves.length ? <ol className="wt-moves">{g.moves.map(m => <li key={m.n}><b>{m.name}</b> {moveText(m)}</li>)}</ol> : <p className="muted">No moves yet.</p>}
      </Sheet>}
      {sheet === "bag" && <Sheet title={`${g.bag} tiles in the bag`} onClose={() => setSheet(null)}><Unseen g={g} /></Sheet>}
    </section>
  );
}

function lastText(l) {
  if (l.kind === "play") return `${l.name} played ${l.words.map(w => w.w).join(", ")} for ${l.score}${l.bingo ? " (all 7 tiles!)" : ""}`;
  if (l.kind === "exchange") return `${l.name} swapped ${l.count} ${l.count === 1 ? "tile" : "tiles"}`;
  if (l.kind === "timed-out") return `${l.name} ran out of time`;
  if (l.kind === "skip") return `${l.name}’s turn was skipped`;
  return `${l.name} passed`;
}
function moveText(m) {
  if (m.kind === "play") return <>played {m.words.map(w => `${w.w} (${w.score})`).join(", ")}{m.bingo ? " +50" : ""} · <b>{m.score}</b></>;
  if (m.kind === "exchange") return `swapped ${m.count} ${m.count === 1 ? "tile" : "tiles"}`;
  if (m.kind === "timed-out") return "ran out of time";
  if (m.kind === "skip") return "was skipped by the host";
  return "passed";
}

// Every tile you haven't seen yet: in the bag or on someone else's rack.
function Unseen({ g }) {
  const left = { ...DIST };
  g.board.forEach(c => { if (c) { const k = c === c.toUpperCase() ? c : "?"; left[k]--; } });
  (g.rack || []).forEach(l => { left[l]--; });
  const total = Object.values(left).reduce((a, b) => a + b, 0);
  return <>
    <p className="muted small">{total} tiles you haven’t seen yet (in the bag or on other racks).</p>
    <div className="wt-unseen">{Object.entries(left).map(([l, n]) => <span key={l} className={n ? "" : "none"}><span className="wt-tile"><b>{l === "?" ? "" : l}</b><i>{POINTS[l] || ""}</i></span><small>×{n}</small></span>)}</div>
  </>;
}

function useTimer(g) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!g.timer) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [g.timer]);
  if (!g.timer || !g.turnAt) return null;
  const s = Math.max(0, Math.round((g.turnAt + g.timer * 60e3 - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function JoinAsk({ g, act }) {
  const [msg, setMsg] = useState(null);
  if (g.seated) return null;
  const full = g.players.filter(p => !p.gone).length >= g.max;
  if (g.myAsk) return <span className="wt-ask">Waiting for {g.hostName} to let you in <button className="linkbtn" onClick={() => act({ action: "unask" })}>Cancel</button></span>;
  if (full) return <span className="muted small">The table is full ({g.max} players).</span>;
  return <><button className="btn red sm" onClick={() => act({ action: "join" }).then(() => setMsg({ text: `Asked ${g.hostName}.` })).catch(e => setMsg({ text: e.message, err: true }))}>Ask to join</button><Msg m={msg} /></>;
}

function HostTools({ g, act }) {
  const [msg, setMsg] = useState(null);
  const run = async (b, ok) => { setMsg(null); try { await act(b); if (ok) setMsg({ text: ok }); } catch (e) { setMsg({ text: e.message, err: true }); } };
  const turn = g.turn && g.players.find(p => p.id === g.turn);
  const others = g.players.filter(p => !p.me && !p.gone);
  return (
    <details className="card ct-dealer wt-host" open={g.requests.length > 0}>
      <summary><b>🎩 Host tools</b><small className="muted"> Let people in, skip a turn, end</small></summary>
      {g.requests.map(r => <div key={r.id} className="ct-row wt-req"><b>{r.name}</b> wants to play
        <button className="btn green sm" onClick={() => run({ action: "let", userId: r.id, yes: true }, `${r.name} is in. They go last.`)}>Let in</button>
        <button className="btn sm" onClick={() => run({ action: "let", userId: r.id, yes: false })}>Not now</button></div>)}
      <div className="ct-row">
        <LiveShare game="Word Tiles" label="Invite" />
        {turn && !turn.me && <Confirm className="btn sm" ask={`Skip ${turn.name}’s turn?`} yes="Skip" onConfirm={() => run({ action: "skip" }, `Skipped ${turn.name}.`)}>Skip {turn.name}</Confirm>}
        {others.map(p => <Confirm key={p.id} className="btn sm" ask={`Take ${p.name} out of the game? Their tiles go back in the bag; their score stays.`} yes="Remove" onConfirm={() => run({ action: "remove", userId: p.id }, `${p.name} has left the game.`)}>Remove {p.name}</Confirm>)}
        <Confirm className="btn sm" ask="End the game now? Scores stay as they are." yes="End the game" onConfirm={() => run({ action: "end" })}>End the game</Confirm>
      </div>
      <Msg m={msg} />
    </details>
  );
}

function Sheet({ title, onClose, children }) {
  useBackClose(true, onClose);
  const [el, setEl] = useState(null);
  useEffect(() => { setEl(document.body); const k = e => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  if (!el) return null;
  return createPortal(<div className="wt-sheet-bg" onClick={onClose}><div className="wt-sheet" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
    <div className="wt-sheet-head"><b>{title}</b><button type="button" className="wt-ico" onClick={onClose} aria-label="Close">✕</button></div>{children}</div></div>, el);
}

function Over({ g, onNew }) {
  const [party, setParty] = useState(true);
  useEffect(() => { const i = setTimeout(() => setParty(false), 4000); return () => clearTimeout(i); }, []);
  const st = g.standings || [];
  const top = st[0];
  const tie = st.length > 1 && st[1].score === top.score;
  const why = { out: "Someone used their last tile with the bag empty.", stalled: "Six turns in a row scored nothing.", ended: "The host ended the game.", left: "Not enough players were left.", cancelled: "The table was closed before the start." }[g.endReason] || "";
  return (
    <section className="card sk-over wt-over">
      <Confetti show={party && !!top} />
      <h2>{!top ? "The table was closed" : tie ? `🏆 A tie on ${top.score} points!` : `🏆 ${top.name} wins with ${top.score} points!`}</h2>
      {why && <p className="muted">{why}{g.endReason === "out" || g.endReason === "stalled" ? " Tiles left on a rack count against that player" + (g.endReason === "out" ? ", and go to the player who finished." : ".") : ""}</p>}
      {st.length > 0 && <ol className="sk-final">{st.map((p, i) => <li key={p.id}><span>{i + 1}</span><b>{p.name}</b><em>{p.score}{p.final ? <small className={p.final > 0 ? "up" : "down"}> ({p.final > 0 ? "+" : ""}{p.final})</small> : null}</em>
        {p.left && p.left.length > 0 && <span className="wt-leftover">{p.left.map((l, k) => <span key={k} className="wt-tile mini"><b>{l === "?" ? "" : l}</b></span>)}</span>}</li>)}</ol>}
      <button className="btn red wide" onClick={onNew}>Open a new table</button>
    </section>
  );
}

function Rules({ open: o }) {
  const [open, setOpen] = useState(o);
  return (
    <section className={"card gm-rules" + (open ? " open" : "")}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>How to play</b><small>Make words on the board from your 7 tiles. Highest score wins.</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <div className="gm-rules-body"><ol>
        <li>Everyone gets 7 tiles. Who goes first is picked at random. On your turn, <b>play</b> a word, <b>swap</b> some tiles, or <b>pass</b>.</li>
        <li>The first word must cover the ★ in the middle. After that, every word joins on to tiles already there.</li>
        <li>All your tiles go in one row or one column with no gaps. Every word made, across and down, must be a real word. Words are checked as you play.</li>
        <li>Each letter has points. 2L and 3L double or triple a letter; 2W and 3W double or triple the whole word (the ★ is a 2W). They only count the turn a tile is first put on them.</li>
        <li>Use all 7 tiles in one go and you get 50 extra points. The two blanks can be any letter and score 0.</li>
        <li>You can swap tiles only while there are at least 7 in the bag. Swapping uses your turn.</li>
        <li>The game ends when the bag is empty and someone uses their last tile (they get everyone else’s leftover points, and the others lose theirs), or after six turns in a row that score nothing.</li>
      </ol></div>}
    </section>
  );
}
