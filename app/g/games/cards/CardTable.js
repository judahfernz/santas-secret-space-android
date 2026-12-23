"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Scene from "../../../components/Scene";
import { api, Msg, Confirm, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { PlayingCard, Chip, ChipStack, CHIPS } from "./Deck";
import { RouletteFelt, RouletteMine, betCount } from "./Roulette";
import "../../groups.css";
import "../games.css";
import "../howto.css";
import "../sketch.css";
import "./cards.css";
import GameChat from "../GameChat";
import { LiveShare } from "../LiveShare";
import { useBackClose } from "../../../components/useBackClose";
import { status as miniStatus } from "../../../components/MiniTable";

// Live card tables (9 Dec 2026): Texas Hold'em and Blackjack. The person who opens the table is the dealer.
// See lib/cards.js and lib/cardsEngine.js for the rules. Everyone polls the table; faster while a hand is on.
const TITLE = { holdem: "Texas Hold’em", blackjack: "Blackjack", roulette: "Roulette" };
const ROUND = { holdem: "Hand", blackjack: "Hand", roulette: "Spin" };
const STREET = { preflop: "Before the flop", flop: "The flop", turn: "The turn", river: "The river", showdown: "Showdown", done: "Hand over" };

function useTable(slug, game) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(() => api(`/api/groups/${slug}/cards?game=${game}`).then(r => { setS(p => ({ ...(p || {}), ...r })); setErr(null); }).catch(e => setErr(e.message)), [slug, game]);
  const act = useCallback(async b => { const r = await api(`/api/groups/${slug}/cards`, { body: { ...b, game } }); setS(p => ({ ...(p || {}), ...r })); return r; }, [slug, game]);
  const live = s && s.table && s.table.status === "live";
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => { if (!document.hidden || document.pictureInPictureElement) load(); }, live ? 2500 : 6000); return () => clearInterval(t); }, [load, live]); // 23 Dec 2026: slower to save database time
  return { s, err, act };
}

export default function CardTable({ slug, game }) {
  const { s, err, act } = useTable(slug, game);
  const [fresh, setFresh] = useState(false);
  const t = s && s.table;
  const setup = s && (!t || (t.status === "over" && fresh));
  const title = t && !setup ? t.name : TITLE[game];
  // Mini table (22 Dec 2026, Judah): while you're at a table, the rest of the app shows it in a small floating window.
  useEffect(() => {
    if (!s) return;
    try {
      const k = "ss-mini", cur = JSON.parse(localStorage.getItem(k) || "null");
      const on = t && t.status !== "over" && (t.seated || t.isDealer) && new URLSearchParams(location.search).get("watch") !== "1";
      if (on) localStorage.setItem(k, JSON.stringify({ slug, game, path: location.pathname, name: t.name, at: Date.now() }));
      else if (cur && cur.slug === slug && cur.game === game) localStorage.removeItem(k);
    } catch {}
  }, [s, t && t.status, t && t.seated, t && t.isDealer, slug, game]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={"g-inner" + (t && !setup && t.status !== "over" ? " in-game" : "")}>
      <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: title }]} />
      {!(t && !setup && t.status === "live") && <Scene compact slim>
        <h1>{title}</h1>
        {t && !setup && <p className="lede">{t.status === "open" ? `${t.dealerName} is dealing. Sit down, then ${t.isDealer ? "deal when everyone’s here" : "wait for the first hand"}.`
          : t.status === "live" ? `${t.dealerName} is ${game === "roulette" ? "running the wheel" : "dealing"} · ${ROUND[game]} ${t.handN || 0}` : "Game over. Here’s how the chips ended up."}</p>}
      </Scene>}
      <main className={"page ct-page" + (t && !setup && t.status === "live" ? " ct-live" : "")}>
        {err && !s && <section className="card"><h2>Can’t open the table</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Shuffling the deck…</span></p></section>}
        {setup && <Setup s={s} game={game} act={act} onMade={() => setFresh(false)} />}
        {t && !setup && t.status !== "over" && <Table t={t} game={game} act={act} />}
        {t && !setup && t.status === "over" && <Over t={t} onNew={() => setFresh(true)} />}
        {t && !setup && <Rules game={game} t={t} />}
      </main>
      {t && !setup && t.status !== "over" && <GameChat slug={slug} kind="cards" id={t.id} />}
      <GroupTabLinks slug={slug} />
    </div>
  );
}

function Setup({ s, game, act, onMade }) {
  const [chips, setChips] = useState(1000);
  const [custom, setCustom] = useState("");
  const [plays, setPlays] = useState(true);
  const start = Number(custom) || chips;
  const [bb, setBb] = useState(null), [minBet, setMin] = useState(null), [maxBet, setMax] = useState(null);
  const BB = bb || Math.max(2, Math.round(start / 100));
  const MIN = minBet || Math.max(1, Math.round(start / 100)), MAX = maxBet || Math.max(MIN, Math.round(start / 4));
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(null);
  async function go() {
    setBusy(true); setMsg(null);
    try { await act({ action: "create", startChips: start, bb: BB, sb: Math.max(1, Math.floor(BB / 2)), minBet: MIN, maxBet: MAX, dealerPlays: plays }); onMade(); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card ct-setup">
      <h2>Open a {TITLE[game]} table for {s.group.name}</h2>
      <p className="muted">{game === "holdem" ? "No-limit Texas Hold’em. You’re the dealer: you deal each hand, and the dealer button moves round the table." : game === "roulette" ? "The wheel with one zero. You run it: open the betting, then spin. Everyone puts their chips down from their own phone and sees the ball land at the same moment." : "Everyone plays against the house. You’re the dealer: you deal each hand and the house plays itself by the usual rules."} Everyone in the group gets a notification to sit down.</p>
      <h3 className="g-sub">Chips everyone starts with</h3>
      <div className="ct-row">{s.startChips.map(v => <button key={v} type="button" className={"sk-chip" + (!custom && chips === v ? " on" : "")} onClick={() => { setChips(v); setCustom(""); setBb(null); setMin(null); setMax(null); }}>{v.toLocaleString()}</button>)}
        <label className="ct-custom">Other <input inputMode="numeric" value={custom} onChange={e => { setCustom(e.target.value.replace(/\D/g, "").slice(0, 6)); setBb(null); setMin(null); setMax(null); }} placeholder="e.g. 2000" /></label></div>
      <div className="ct-preview"><ChipStack amount={start} max={8} size={30} /><small>Chips are just for fun. They can’t be bought or cashed in.</small></div>
      {game === "holdem" ? <>
        <h3 className="g-sub">Blinds</h3>
        <div className="ct-row">{[1, 2, 5].map(f => { const v = Math.max(2, Math.round(start / 100 * f)); return <button key={f} type="button" className={"sk-chip" + (BB === v ? " on" : "")} onClick={() => setBb(v)}>{Math.max(1, Math.floor(v / 2))} / {v}</button>; })}</div>
        <p className="muted small">Small blind / big blind. Bigger blinds make a quicker game.</p>
      </> : <>
        <h3 className="g-sub">{game === "roulette" ? "Bets per spin" : "Bets per hand"}</h3>
        <div className="ct-row"><label className="ct-custom">{game === "roulette" ? "Smallest on a spot" : "Smallest"} <input inputMode="numeric" value={MIN} onChange={e => setMin(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))} /></label>
          <label className="ct-custom">{game === "roulette" ? "Most on the table" : "Biggest"} <input inputMode="numeric" value={MAX} onChange={e => setMax(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))} /></label></div>
      </>}
      <label className="ct-check"><input type="checkbox" checked={plays} onChange={e => setPlays(e.target.checked)} /> I’m playing too (as well as dealing)</label>
      <button className="btn red wide" disabled={busy || start < 100} onClick={go}>{busy ? "Setting up the table…" : `Open the table`}</button>
      {start < 100 && <p className="muted small">Start with at least 100 chips.</p>}
      <Msg m={msg} />
    </section>
  );
}

// Floating window (22 Dec 2026, Judah): a real picture-in-picture window that stays on top of other apps, so you can
// leave the app and still see the table. The table is drawn onto a small canvas, streamed into a muted video, and the
// phone shows that video in its floating window. Phones only open one after a tap, so it starts from the 📺 button.
const PIP_SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
function drawPip(cv, t, game) {
  const x = cv.getContext("2d"), W = cv.width, H = cv.height;
  const st = t ? miniStatus(t, game) : { line: "Loading…", turn: false };
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#2F7A57"); g.addColorStop(1, "#123A2B");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = st.turn ? "#FFD25E" : "#D4A017"; x.lineWidth = st.turn ? 14 : 6; x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, W - x.lineWidth, H - x.lineWidth);
  x.fillStyle = "#FBEFD2"; x.font = "700 26px system-ui, sans-serif"; x.textBaseline = "top";
  x.fillText(`${TITLE[game]}${t && t.handN ? ` · ${ROUND[game]} ${t.handN}` : ""}`, 24, 20);
  const card = (c, cx, cy, w, h) => {
    x.fillStyle = c ? "#FFFBF3" : "rgba(251,239,210,.15)"; x.beginPath(); x.roundRect ? x.roundRect(cx, cy, w, h, 8) : x.rect(cx, cy, w, h); x.fill();
    if (!c) return;
    const r = c[0] === "T" ? "10" : c[0], su = c[1];
    x.fillStyle = su === "h" || su === "d" ? "#C0283C" : "#1B2A22"; x.font = `800 ${Math.round(h * .36)}px system-ui, sans-serif`; x.textAlign = "center";
    x.fillText(r, cx + w / 2, cy + h * .12); x.fillText(PIP_SUIT[su], cx + w / 2, cy + h * .5); x.textAlign = "left";
  };
  const h = t && t.hand, me = t && t.players.find(p => p.me);
  if (game === "holdem" && h) {
    for (let i = 0; i < 5; i++) card(h.board && h.board[i], 24 + i * 62, 66, 54, 76);
    const mine = me && h.players && h.players.find(p => p.id === me.id);
    if (mine && mine.cards) mine.cards.forEach((c, i) => card(c, 24 + i * 74, 156, 66, 92));
    x.fillStyle = "#FBEFD2"; x.font = "600 20px system-ui, sans-serif"; x.fillText("Pot", 360, 70);
    x.fillStyle = "#FFD25E"; x.font = "800 34px system-ui, sans-serif"; x.fillText((h.pot || 0).toLocaleString(), 360, 94);
  }
  if (me) { x.fillStyle = "#FBEFD2"; x.font = "600 20px system-ui, sans-serif"; x.fillText(`${me.chips.toLocaleString()} chips`, game === "holdem" && h ? 190 : 24, game === "holdem" && h ? 168 : 80); }
  x.fillStyle = st.turn ? "#FFD25E" : "#FBEFD2"; x.font = `800 ${st.turn ? 34 : 26}px system-ui, sans-serif`;
  x.fillText(st.line, game === "holdem" && h ? 190 : 24, game === "holdem" && h ? 204 : 120, W - (game === "holdem" && h ? 210 : 48));
}
function useFloatingWindow(t, game) {
  const ref = useRef({ t: null }), vid = useRef(null), cv = useRef(null);
  const [ok, setOk] = useState(false), [on, setOn] = useState(false);
  ref.current.t = t;
  useEffect(() => {
    if (typeof document === "undefined" || !document.pictureInPictureEnabled) return;
    const c = document.createElement("canvas"); c.width = 480; c.height = 270;
    if (!c.captureStream) return;
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.autoplay = true;
    drawPip(c, ref.current.t, game);
    v.srcObject = c.captureStream(2);
    v.play().catch(() => {});
    cv.current = c; vid.current = v; setOk(true);
    const draw = setInterval(() => drawPip(c, ref.current.t, game), 500);
    const enter = () => setOn(true), leave = () => setOn(false);
    v.addEventListener("enterpictureinpicture", enter); v.addEventListener("leavepictureinpicture", leave);
    return () => { clearInterval(draw); v.removeEventListener("enterpictureinpicture", enter); v.removeEventListener("leavepictureinpicture", leave); if (document.pictureInPictureElement === v) document.exitPictureInPicture().catch(() => {}); };
  }, [game]);
  const toggle = async () => {
    const v = vid.current; if (!v) return;
    try {
      if (document.pictureInPictureElement === v) await document.exitPictureInPicture();
      else { drawPip(cv.current, ref.current.t, game); await v.requestPictureInPicture(); }
    } catch (e) { console.warn("floating window", e); }
  };
  return { ok, on, toggle };
}

function Table({ t, game, act }) {
  const [msg, setMsg] = useState(null);
  const run = async (b, ok) => { setMsg(null); try { const r = await act(b); if (ok) setMsg({ text: typeof ok === "function" ? ok(r) : ok }); } catch (e) { setMsg({ text: e.message, err: true }); } };
  const h = t.hand;
  const handOn = h && !h.done;
  const awake = useWakeLock(t.seated || t.isDealer);
  const waitingOn = handOn && (game === "holdem" ? h.toAct : game === "blackjack" ? h.turn && h.turn.id : null);
  const meId = (t.players.find(p => p.me) || {}).id;
  const waitName = waitingOn && waitingOn !== meId && (h.players.find(p => p.id === waitingOn) || {}).name;
  const bets = game === "blackjack" ? t.players.filter(p => p.bet > 0 && p.chips >= p.bet).length : 0;
  const fs = useFullTable();
  const pip = useFloatingWindow(t, game);
  const [ranks, setRanks] = useState(false);
  const [past, setPast] = useState(false);
  const [ppl, setPpl] = useState(false);
  const [menu, setMenu] = useState(false);
  // 23 Dec 2026 (Judah): one ☰ menu holds everything that isn't a bet. The ☰ gets a red dot for the organizer when
  // the table has waited 25 seconds on someone, since that's when "Check or fold for them" / "Sit them out" matter.
  const [waitSince, setWaitSince] = useState(0), [, tick] = useState(0);
  useEffect(() => { setWaitSince(waitingOn ? Date.now() : 0); }, [waitingOn, h && h.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!waitSince) return; const iv = setInterval(() => tick(x => x + 1), 5000); return () => clearInterval(iv); }, [waitSince]);
  const slow = t.isDealer && waitName && waitSince && Date.now() - waitSince > 25000;
  const myBest = game === "holdem" && h && (h.players.find(p => p.id === meId) || {}).best;
  const body = (
    <>
      <div className={"ct-bar" + (fs.on ? " fs" : "")}>
        <b className="ct-bar-t">{t.name}{t.handN ? <small> · {ROUND[game]} {t.handN}</small> : ""}</b>
        {game === "holdem" && <button type="button" className="ct-ic" aria-label="Last hands" onClick={() => setPast(true)}>🕘</button>}
        <button type="button" className={"ct-ic" + (slow ? " dot" : "")} aria-haspopup="dialog" aria-label={slow ? `Table menu: waiting on ${waitName}` : "Table menu"} onClick={() => setMenu(true)}>☰</button>
        <button type="button" className="ct-ic" aria-label={fs.on ? "Exit full screen" : "Full screen"} onClick={fs.toggle}>{fs.on ? "✕" : "⛶"}</button>
      </div>
      <div className="ct-fs-felt">{game === "holdem" ? <HoldemFelt t={t} onSit={() => run({ action: "join" })} /> : game === "roulette" ? <RouletteFelt t={t} /> : <BlackjackFelt t={t} />}</div>
      <div className={"ct-dock" + (game === "roulette" ? " rl-dock" : "")}>
        {t.seated ? <>{game === "holdem" ? <HoldemMine t={t} run={run} /> : game === "roulette" ? <RouletteMine t={t} run={run} /> : <BlackjackMine t={t} run={run} />}
          {/* Sitting out lives in the ☰ menu (23 Dec 2026); while you're out, this bar shows with "I'm back". */}
          <SitOut t={t} run={run} handOn={handOn} /></>
          : <JoinCard t={t} run={run} />}
        {t.myBuyin && <div className="ct-buyin" role="status">{t.myBuyin === "waiting"
          ? <><span>⏳ Waiting for {t.dealerName} to allow your buy-in of {t.startChips.toLocaleString()} chips.</span><button className="linkbtn" onClick={() => run({ action: "buyin-cancel" })}>Stop asking</button></>
          : <><span>{t.myBuyin === "declined" ? `${t.dealerName} said not this time. ` : ""}You’re out of chips. Ask {t.dealerName} for a buy-in of {t.startChips.toLocaleString()} chips?</span>
            <button className="btn gold sm" onClick={() => run({ action: "buyin" }, `Asked ${t.dealerName}.`)}>Ask for a buy-in</button></>}</div>}
        {t.isDealer && t.buyins && t.buyins.map(r => <div key={"b" + r.id} className="ct-ask" role="status">
          <span>🪙 <b>{r.name}</b> is out of chips and asks for a buy-in ({r.amount.toLocaleString()})</span>
          <button className="btn sm" onClick={() => run({ action: "buyin-answer", userId: r.id, yes: false })}>Not now</button>
          <button className="btn green sm" onClick={() => run({ action: "buyin-answer", userId: r.id, yes: true }, `${r.name} has ${r.amount.toLocaleString()} more chips.`)}>Allow</button>
        </div>)}
        {t.isDealer && t.requests && t.requests.map(r => <div key={r.id} className="ct-ask" role="status">
          <span>🪑 <b>{r.name}</b> wants to sit down</span>
          <button className="btn sm" onClick={() => run({ action: "seat", userId: r.id, yes: false })}>Not now</button>
          <button className="btn green sm" onClick={() => run({ action: "seat", userId: r.id, yes: true }, `${r.name} is in from the next ${game === "roulette" ? "spin" : "hand"}.`)}>Let in</button>
        </div>)}
        {game === "roulette" && t.isDealer && handOn && h.phase === "betting" && <div className="ct-dealbar">
          <button className="btn red wide ct-deal" onClick={() => run({ action: "spin" })}>Spin the wheel</button>
          <small>{betCount(h)} {betCount(h) === 1 ? "player has" : "players have"} chips down. Spinning closes the betting.</small>
        </div>}
        {game === "roulette" && t.isDealer && handOn && h.phase === "spinning" && <div className="ct-dealbar"><small>The ball is rolling…</small></div>}
        {t.isDealer && !handOn && game === "roulette" && <div className="ct-dealbar">
          <button className="btn red wide ct-deal" onClick={() => run({ action: "deal" })}>{t.handN ? "Open bets for the next spin" : "Open bets for the first spin"}</button>
        </div>}
        {(t.isDealer || t.canDeal) && !handOn && game !== "roulette" && !(game === "holdem" && t.seated) && <div className="ct-dealbar">
          <button className="btn red wide ct-deal" onClick={() => run({ action: "deal" })}>{t.handN ? "Deal the next hand" : "Deal the first hand"}</button>
          {!t.isDealer && <small>You have the dealer button, so you can deal.</small>}
          {game === "blackjack" && <small>{bets} {bets === 1 ? "player has" : "players have"} a bet down</small>}
        </div>}
        <Msg m={msg} />
      </div>
      {menu && <TableMenu t={t} game={game} run={run} onClose={() => setMenu(false)} fs={fs} awake={awake} pip={pip}
        waitName={waitName} waitingOn={waitingOn} open={{ past: () => setPast(true), ranks: () => setRanks(true), ppl: () => setPpl(true) }} />}
      {ppl && <PlayersSheet t={t} run={run} onClose={() => setPpl(false)} />}
      {ranks && <HandRanks best={myBest} onClose={() => setRanks(false)} />}
      {past && <PastHands t={t} onClose={() => setPast(false)} />}
    </>
  );
  if (fs.on && typeof document !== "undefined") return createPortal(<div className="ct-fs" role="region" aria-label={`${t.name}, full screen`}>{body}</div>, document.body);
  return (
    <>
      {body}
      {!handOn && <Seats t={t} />}
      {t.isDealer && <DealerPanel t={t} run={run} handOn={handOn} />}
      {t.seated && !t.isDealer && <p className="center"><button className="linkbtn" onClick={() => run({ action: "leave" })}>{handOn ? (game === "roulette" ? "Leave the table (your chips come off the layout)" : "Leave the table (folds this hand)") : "Leave the table"}</button></p>}
      {game !== "holdem" && t.history.length > 0 && <details className="card ct-history"><summary><b>Last hands</b></summary><ul>{t.history.map(x => <li key={x.n}><b>#{x.n}</b> {x.text}</li>)}</ul></details>}
    </>
  );
}

// Poker hands, best first (19 Dec 2026, Judah): the ⓘ button at a Hold'em table. Your own best hand right now is marked.
const RANKS = [
  ["Royal flush", "A, K, Q, J and 10, all the same suit.", ["Ah", "Kh", "Qh", "Jh", "Th"], "Straight flush"],
  ["Straight flush", "Five in a row, all the same suit.", ["9s", "8s", "7s", "6s", "5s"], "Straight flush"],
  ["Four of a kind", "Four cards of the same rank.", ["Qc", "Qd", "Qh", "Qs", "4d"], "Four of a kind"],
  ["Full house", "Three of a kind and a pair.", ["Ks", "Kh", "Kd", "7c", "7h"], "Full house"],
  ["Flush", "Any five of the same suit.", ["Ad", "Jd", "8d", "5d", "2d"], "Flush"],
  ["Straight", "Five in a row, any suits. Ace can be high (A K Q J 10) or low (5 4 3 2 A).", ["Tc", "9d", "8h", "7s", "6c"], "Straight"],
  ["Three of a kind", "Three cards of the same rank.", ["8h", "8c", "8s", "Kd", "3c"], "Three of a kind"],
  ["Two pair", "Two different pairs.", ["Jc", "Jd", "4h", "4s", "Ac"], "Two pair"],
  ["Pair", "Two cards of the same rank.", ["Th", "Ts", "Kc", "6d", "2h"], "Pair"],
  ["High card", "None of the above: your highest card plays.", ["Ah", "Jc", "8s", "5d", "3h"], "High card"]
];
function HandRanks({ best, onClose }) {
  useBackClose(true, onClose);
  useEffect(() => { const k = e => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const royal = best && best.name === "Straight flush" && best.cards && best.cards.some(c => c[0] === "A") && best.cards.some(c => c[0] === "K");
  const mine = i => best && (i === 0 ? royal : RANKS[i][3] === best.name && !(i === 1 && royal));
  return createPortal(
    <div className="ct-hr-back" onClick={onClose}>
      <div className="ct-hr" role="dialog" aria-modal="true" aria-labelledby="ct-hr-h" onClick={e => e.stopPropagation()}>
        <div className="ct-hr-head"><h2 id="ct-hr-h">Poker hands, best first</h2><button type="button" className="ct-hr-x" aria-label="Close" onClick={onClose}>✕</button></div>
        <p className="ct-hr-lede">Your best five cards out of your two and the five in the middle. A higher hand beats every hand below it.</p>
        <ol>{RANKS.map(([name, how, cards], i) => <li key={name} className={mine(i) ? "mine" : ""}>
          <span className="ct-hr-n">{i + 1}</span>
          <div className="ct-hr-t"><b>{name}{mine(i) && <em>You have this</em>}</b><small>{how}</small></div>
          <div className="ct-hr-c">{cards.map(c => <PlayingCard key={c} c={c} size="sm" />)}</div>
        </li>)}</ol>
        <p className="ct-hr-lede">Same hand on both sides? The higher cards win (a pair of kings beats a pair of 8s), then the next highest cards. Suits never rank; a true tie splits the pot.</p>
      </div>
    </div>, document.body);
}

// Last hands (19 Dec 2026, Judah): slides in from the left. Each hand: who won, the five in the middle, and every hand
// that was shown, at the showdown or because the player chose to show it.
function PastHands({ t, onClose }) {
  useBackClose(true, onClose);
  const [shut, setShut] = useState(false);
  const close = () => { setShut(true); setTimeout(onClose, 220); };
  useEffect(() => { const k = e => e.key === "Escape" && close(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); });
  const list = t.history || [];
  return createPortal(
    <div className={"ct-ph-back" + (shut ? " shut" : "")} onClick={close}>
      <aside className="ct-ph" role="dialog" aria-modal="true" aria-labelledby="ct-ph-h" onClick={e => e.stopPropagation()}>
        <div className="ct-hr-head"><h2 id="ct-ph-h">Last hands</h2><button type="button" className="ct-hr-x" aria-label="Close" onClick={close}>✕</button></div>
        {!list.length && <p className="ct-hr-lede">Finished hands show here.</p>}
        <ol>{list.map(x => <li key={x.n}>
          <div className="ct-ph-top"><b>Hand {x.n}</b>{x.pot > 0 && <small>Pot {x.pot.toLocaleString()}</small>}</div>
          {x.winners ? <p className="ct-ph-win">{x.winners.length ? x.winners.map((w, i) => <span key={i}>🏆 <b>{w.name}</b> won {w.amount.toLocaleString()}{w.hand ? ` with ${w.hand.toLowerCase()}` : ""}</span>) : x.text}</p> : <p className="ct-ph-win">{x.text}</p>}
          {x.board && x.board.length > 0 && <div className="ct-ph-board">{x.board.map(c => <PlayingCard key={c} c={c} size="sm" />)}</div>}
          {x.shown && x.shown.length > 0 && <ul className="ct-ph-shown">{x.shown.map(p => <li key={p.id} className={p.won ? "won" : ""}>
            <span className="ct-ph-cards">{p.cards.map(c => <PlayingCard key={c} c={c} size="sm" />)}</span>
            <span><b>{p.name}</b><small>{[p.hand, p.won ? `won ${p.won.toLocaleString()}` : p.folded ? "folded" : null, p.chose ? "showed by choice" : null].filter(Boolean).join(" · ")}</small></span>
          </li>)}</ul>}
          {x.board && !x.showdown && (!x.shown || !x.shown.length) && <p className="ct-ph-none">Nobody had to show their cards.</p>}
        </li>)}</ol>
      </aside>
    </div>, document.body);
}

// Sitting down (19 Dec 2026, Judah): before the first hand you sit straight down; after it, the dealer lets you in.
function JoinCard({ t, run }) {
  const ask = t.handN > 0 && !t.isDealer;
  if (t.myRequest === "waiting") return <section className="card ct-join"><p>⏳ Waiting for <b>{t.dealerName}</b> to let you sit down. You’ll get {t.startChips.toLocaleString()} chips and be dealt in from the next {t.game === "roulette" ? "spin" : "hand"}.</p>
    <button className="linkbtn" onClick={() => run({ action: "unask" })}>Stop asking</button></section>;
  return <section className="card ct-join">
    {t.myRequest === "declined" && <p className="ct-no">{t.dealerName} said not this time.</p>}
    <p>{t.status === "open" ? "Grab a seat before the first hand." : ask ? `The game has started, so ${t.dealerName} lets new players in.` : "Sit down and you’re dealt in from the next hand."} You’ll get {t.startChips.toLocaleString()} chips.</p>
    <button className="btn red wide" onClick={() => run({ action: "join" })}>{ask ? "Ask to sit down" : "Sit down"}</button></section>;
}

// Empty chairs round the Hold'em table: 6 places until more than 6 sit down, then 9 (the most).
function EmptySeats({ t, used, onSit }) {
  const total = Math.min(t.seatCap || 9, used > 6 ? 9 : 6);
  const free = Math.max(0, total - used);
  const canSit = !t.seated && !(typeof window !== "undefined" && new URLSearchParams(window.location.search).get("watch") === "1") && t.myRequest !== "waiting";
  return Array.from({ length: free }, (_, i) => canSit && i === 0
    ? <button key={"e" + i} type="button" className="ct-pl ct-empty can" onClick={onSit}><span className="ct-chair">＋</span><b>{t.handN > 0 && !t.isDealer ? "Ask to sit" : "Sit here"}</b><small>Empty seat</small></button>
    : <div key={"e" + i} className="ct-pl ct-empty" aria-label="Empty seat"><span className="ct-chair">🪑</span><small>Empty seat</small></div>);
}

// Full screen (19 Dec 2026, Judah): the table, your cards and your buttons fill the screen with nothing to scroll.
// The table's extras (seats list, dealer tools, last hands) wait outside it. Remembered on this phone.
function useFullTable() {
  const [on, setOn] = useState(false);
  useEffect(() => { try { if (localStorage.getItem("ct-fs") === "1") setOn(true); } catch {} }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("ct-fs-on", on);
    return () => document.documentElement.classList.remove("ct-fs-on");
  }, [on]);
  const toggle = () => {
    const next = !on; setOn(next);
    try { localStorage.setItem("ct-fs", next ? "1" : "0"); } catch {}
    // 19 Dec 2026 (Judah): we don't ask for the phone's own full screen: Chrome's "to exit full screen, drag from the top"
    // notice covered the bet buttons. The table fills the page by itself. Leaving still closes a full screen left over.
    try {
      if (!next && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch {}
  };
  return { on, toggle };
}

// Keep the phone's screen on while you're at the table (9 Dec 2026). Remembered on this phone; on by default.
function useWakeLock(want) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(true);
  useEffect(() => { setSupported(typeof navigator !== "undefined" && "wakeLock" in navigator); try { setOn(localStorage.getItem("ct-awake") !== "0"); } catch {} }, []);
  useEffect(() => {
    if (!supported || !want || !on) return;
    let lock = null, dead = false;
    const get = async () => { try { if (document.visibilityState === "visible") { lock = await navigator.wakeLock.request("screen"); if (dead) lock.release(); } } catch {} };
    get();
    const vis = () => { if (document.visibilityState === "visible") get(); };
    document.addEventListener("visibilitychange", vis);
    return () => { dead = true; document.removeEventListener("visibilitychange", vis); try { lock && lock.release(); } catch {} };
  }, [supported, want, on]);
  return { supported, on, toggle: () => setOn(v => { try { localStorage.setItem("ct-awake", v ? "0" : "1"); } catch {} return !v; }) };
}

// A buzz (and a soft chime) when it becomes your turn (9 Dec 2026). iPhones don't let websites vibrate, so they only chime.
function useTurnAlert(active, key) {
  const last = useRef(null);
  useEffect(() => {
    if (!active || last.current === key) return;
    last.current = key;
    try { navigator.vibrate && navigator.vibrate([180, 90, 180]); } catch {}
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const ctx = new A(), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(880, ctx.currentTime); o.frequency.setValueAtTime(1320, ctx.currentTime + .12);
      g.gain.setValueAtTime(.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.18, ctx.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .45);
      o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .5); setTimeout(() => ctx.close(), 800);
    } catch {}
  }, [active, key]);
}

function Seats({ t }) {
  return (
    <section className="card ct-seats">
      <h3>At the table <small className="muted">({t.players.length})</small></h3>
      <ul>{t.players.map(p => <li key={p.id} className={p.me ? "me" : ""}><span className="ct-av">{p.name.slice(0, 1)}</span><b>{p.name}{p.me ? " (you)" : ""}</b>
        {p.dealer && <span className="ct-tag">Dealer</span>}<ChipStack amount={p.chips} max={4} size={20} /></li>)}</ul>
      {!t.players.length && <p className="muted">Nobody has sat down yet.</p>}
    </section>
  );
}

// ---------- Hold'em ----------
const outOf = (t, id) => (t.players.find(p => p.id === id) || {}).out || null;

// Sitting out (20 Dec 2026): skip the next hand, or every hand until you're back. Away 10 minutes on your turn sits
// you out by itself.
function SitOut({ t, run, handOn }) {
  if (t.myOut === "held") return <div className="ct-sitout on" role="status"><span>The organizer has you sitting out for now. They can let you back in.</span></div>;
  if (t.myOut) return <div className="ct-sitout on" role="status">
    <span>{t.myOut === "next" ? "You’re sitting out the next hand." : "You’re sitting out. You won’t be dealt in until you’re back."}</span>
    <button className="btn green sm" onClick={() => run({ action: "sitout", mode: null }, "Welcome back! You’re in from the next hand.")}>I’m back</button></div>;
  return null;
}

// The table menu (23 Dec 2026, Judah: "make them small icons; tap one and the options appear"). Everything that isn't
// a bet: sitting out, the organizer's player tools, last hands, poker hands, pop-out, screen on, full screen.
function TableMenu({ t, game, run, onClose, fs, awake, pip, waitName, waitingOn, open }) {
  useBackClose(true, onClose);
  useEffect(() => { const k = e => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const go = f => () => { onClose(); setTimeout(f, 60); };
  const R = ({ ic, children, sub, onClick, on, warn }) => <li><button type="button" className={"ct-mi" + (on ? " on" : "") + (warn ? " warn" : "")} onClick={onClick} aria-pressed={on === undefined ? undefined : !!on}>
    <span className="ct-mi-ic" aria-hidden="true">{ic}</span><span className="ct-mi-t">{children}{sub && <small>{sub}</small>}</span></button></li>;
  const unit = game === "roulette" ? "spin" : "hand";
  const others = t.players.some(p => !p.me && !p.dealer);
  return createPortal(<div className="ct-sheet-back" onClick={onClose}>
    <section className="ct-sheet ct-menu" role="dialog" aria-modal="true" aria-label="Table menu" onClick={e => e.stopPropagation()}>
      <div className="ct-sheet-head"><b>{t.name}</b><button type="button" className="ct-sheet-x" onClick={onClose} aria-label="Close">✕</button></div>
      {t.isDealer && waitName && <><p className="ct-mh">Waiting for {waitName}</p><ul>
        <R ic="⏭️" warn onClick={go(() => run({ action: "skip" }, `${waitName} was skipped.`))}>{game === "holdem" ? `Check or fold for ${waitName}` : `Stand for ${waitName}`}</R>
        <R ic="💤" warn onClick={go(async () => { await run({ action: "skip" }); await run({ action: "holdout", userId: waitingOn, on: true }, `${waitName} is sitting out until you let them back in.`); })} sub="Skips this turn and keeps them out until you let them back in">Sit {waitName} out</R>
      </ul></>}
      {t.seated && !t.myOut && <><p className="ct-mh">Me</p><ul>
        <R ic="💤" onClick={go(() => run({ action: "sitout", mode: "next" }, `You’ll sit out the next ${unit}.`))}>Sit out next {unit}</R>
        <R ic="🚶" onClick={go(() => run({ action: "sitout", mode: "away" }, "You’re sitting out until you tap I’m back."))} sub="You’re skipped until you tap I’m back">Sit out until I’m back</R>
      </ul></>}
      {t.isDealer && others && <><p className="ct-mh">Players</p><ul>
        <R ic="🪑" onClick={go(open.ppl)}>Sit out or remove a player</R>
      </ul></>}
      <p className="ct-mh">Table</p><ul>
        {game === "holdem" && <R ic="🕘" onClick={go(open.past)}>Last hands</R>}
        {game === "holdem" && <R ic="ⓘ" onClick={go(open.ranks)}>Poker hands, best first</R>}
        {pip.ok && (t.seated || t.isDealer) && <R ic="📺" on={pip.on} onClick={() => { onClose(); pip.toggle(); }} sub="A small window that stays on top when you leave the app">{pip.on ? "Close pop-out window" : "Pop out"}</R>}
        {awake.supported && <R ic={awake.on ? "🔆" : "🔅"} on={awake.on} onClick={awake.toggle}>{awake.on ? "Screen stays on" : "Keep screen on"}</R>}
        <R ic="⛶" onClick={go(fs.toggle)}>{fs.on ? "Exit full screen" : "Full screen"}</R>
      </ul>
    </section>
  </div>, document.body);
}

// Sitting someone else out (22 Dec 2026, Judah): organizers and co-organizers, from a button on the table (full
// screen too). Same as Organizer tools → Players: sat out until an organizer lets them back in, or taken off the table.
function PlayersSheet({ t, run, onClose }) {
  useBackClose(true, onClose);
  useEffect(() => { const k = e => e.key === "Escape" && onClose(); document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  const list = t.players.filter(p => !p.me && !p.dealer);
  return createPortal(<div className="ct-sheet-back" onClick={onClose}>
    <section className="ct-sheet" role="dialog" aria-modal="true" aria-label="Sit out or remove a player" onClick={e => e.stopPropagation()}>
      <div className="ct-sheet-head"><b>Sit out or remove a player</b><button type="button" className="ct-sheet-x" onClick={onClose} aria-label="Close">✕</button></div>
      <p className="small">Sitting someone out skips them from the next {t.game === "roulette" ? "spin" : "hand"} until you let them back in. Removing takes them off the table; their chips stay in the results.</p>
      <ul className="ct-hostlist">{list.map(p => <li key={p.id}><span><b>{p.name}</b><small>{p.out === "held" ? "Sat out by organizer" : p.out ? "Sitting out" : `${p.chips.toLocaleString()} chips`}</small></span><span className="ct-hostbtns">{p.out === "held"
        ? <button className="btn green sm" onClick={() => run({ action: "holdout", userId: p.id, on: false }, `${p.name} is back in from the next hand.`)}>Let back in</button>
        : <button className="btn sm" onClick={() => run({ action: "holdout", userId: p.id, on: true }, `${p.name} is sitting out until you let them back in.`)}>Sit out</button>}
        <Confirm className="btn red sm" ask={`Take ${p.name} off the table? Their chips stay counted in the results.`} yes="Remove" onConfirm={() => run({ action: "remove", userId: p.id }, `${p.name} has left the table.`)}>Remove</Confirm></span></li>)}</ul>
    </section>
  </div>, document.body);
}

// What each player did this round (20 Dec 2026), in words: "Checked", "Raised to 120", "Folded".
const moveKind = a => a === "fold" ? "fold" : /raise|bet|all in/.test(a) ? "up" : a === "check" ? "check" : "call";
function moveText(m) {
  const n = v => Number(v || 0).toLocaleString();
  switch (m.a) {
    case "fold": return "Folded";
    case "check": return "Checked";
    case "call": return `Called ${n(m.amt)}`;
    case "call (all in)": return `All in (${n(m.amt)})`;
    case "bet": return `Bet ${n(m.to)}`;
    case "raise": return `Raised to ${n(m.to)}`;
    case "all in": return `All in (${n(m.to)})`;
    case "small blind": return `Small blind ${n(m.amt)}`;
    case "big blind": return `Big blind ${n(m.amt)}`;
    default: return m.a.charAt(0).toUpperCase() + m.a.slice(1) + (m.amt ? ` ${n(m.amt)}` : "");
  }
}

// Round the table (20 Dec 2026, Judah): seats go clockwise, half along the top (left to right) and half along the
// bottom (right to left), with the board and pot in the middle, so you can see the dealer button travel round.
function TableSeats({ items, children }) {
  const half = Math.ceil(items.length / 2);
  const top = items.slice(0, half), bottom = items.slice(half).reverse();
  return (
    <div className="ct-table">
      <div className="ct-side top" style={{ "--n": top.length }}>{top}</div>
      <div className="ct-mid">{children}</div>
      <div className="ct-side bottom" style={{ "--n": Math.max(bottom.length, 1) }}>{bottom}</div>
    </div>
  );
}

function HoldemFelt({ t, onSit }) {
  const h = t.hand;
  const sitting = p => <div key={p.id} className={"ct-pl" + (p.out ? " folded" : "")}><span className="ct-av">{p.name.slice(0, 1)}</span><b>{p.name}{p.me ? " (you)" : ""}</b><small>{p.out ? "Sitting out" : `${p.chips.toLocaleString()} chips`}</small></div>;
  if (!h) return <section className="ct-felt ct-wait"><span className="ct-felt-ring" />
    <TableSeats items={[...t.players.map(sitting), ...EmptySeats({ t, used: t.players.length, onSit })]}>
      <p>{t.isDealer ? "When everyone’s sitting down, tap Deal." : `Waiting for ${t.dealerName} to deal the first hand.`}</p>
      <Blinds t={t} />
    </TableSeats></section>;
  const winIds = new Set((h.winners || []).map(w => w.id));
  const seat = p => {
    const tags = [p.id === h.button && "D", p.id === h.sb && "SB", p.id === h.bb && "BB"].filter(Boolean);
    return <div key={p.id} className={"ct-pl" + (p.id === h.toAct ? " turn" : "") + (p.folded ? " folded" : "") + (winIds.has(p.id) ? " won" : "")}>
      <div className="ct-pl-cards">{p.cards.map((c, i) => <PlayingCard key={i} c={c} size="sm" />)}</div>
      <b>{p.name}</b>
      <small>{p.allin && !p.folded ? "All in" : `${p.stack.toLocaleString()} chips`}</small>
      {p.lastMove && <span className={"ct-move " + moveKind(p.lastMove.a)}>{moveText(p.lastMove)}</span>}
      {!p.lastMove && outOf(t, p.id) && <span className="ct-move fold">{outOf(t, p.id) === "next" ? "Sitting out next hand" : outOf(t, p.id) === "held" ? "Sat out by organizer" : "Sitting out"}</span>}
      {tags.length > 0 && <span className="ct-btns">{tags.map(x => <i key={x} className={x === "D" ? "d" : ""}>{x}</i>)}</span>}
      {p.bet > 0 && <span className="ct-bet"><ChipStack amount={p.bet} max={3} size={16} /></span>}
      {p.best && <em>{p.best.name}</em>}
    </div>;
  };
  const next = t.players.filter(p => !h.players.some(x => x.id === p.id));
  const items = [...h.players.map(seat), ...next.map(p => <div key={p.id} className="ct-pl ct-next"><span className="ct-av">{p.name.slice(0, 1)}</span><b>{p.name}</b><small>{p.out ? "Sitting out" : "Next hand"}</small></div>),
    ...EmptySeats({ t, used: h.players.length + next.length, onSit })];
  return (
    <section className="ct-felt">
      <span className="ct-felt-ring" />
      <TableSeats items={items}>
        <div className="ct-felt-top"><span className="ct-street">{h.cancelled ? "Stopped" : STREET[h.street]}</span><span className="ct-hand">Hand {h.n}</span></div>
        <div className="ct-board">{[0, 1, 2, 3, 4].map(i => h.board[i] ? <PlayingCard key={i + h.board[i]} c={h.board[i]} delay={i * 90} glow={h.done && (h.winners || []).some(w => { const pp = h.players.find(p => p.id === w.id); return pp && pp.best && pp.best.cards.includes(h.board[i]); })} /> : <span key={i} className="pc pc-md pc-slot" />)}</div>
        <div className="ct-pot"><ChipStack amount={h.pot} max={6} size={26} /><small>{h.livePots && h.livePots.length > 1 ? `Main pot and ${h.livePots.length - 1} side pot${h.livePots.length > 2 ? "s" : ""}` : "Pot"}</small></div>
        {h.done && h.winners && h.winners.length > 0 && <div className="ct-result">{h.winners.map(w => { const pp = h.players.find(p => p.id === w.id); return <p key={w.id}>🏆 <b>{pp ? pp.name : "Someone"}</b> wins {w.amount.toLocaleString()}{w.hand ? ` with ${w.hand.toLowerCase()}` : ""}</p>; })}</div>}
        {!h.done && h.log.length > 0 && <p className="ct-last">{(() => { const x = h.log[h.log.length - 1]; return `${x.name}: ${x.a}${x.to ? ` to ${x.to}` : x.amt ? ` ${x.amt}` : ""}`; })()}</p>}
      </TableSeats>
    </section>
  );
}
const Blinds = ({ t }) => <p className="ct-blinds">Blinds {t.sb} / {t.bb} · Everyone starts with {t.startChips.toLocaleString()}</p>;

function HoldemMine({ t, run }) {
  const h = t.hand;
  // Between hands, whoever can deal gets "Deal" in the betting row's place, so the row never comes and goes.
  const canDeal = (t.isDealer || t.canDeal) && !(h && !h.done);
  const dealRow = canDeal && <div className="ct-act-row ct-dealrow"><button className="btn red ct-deal" onClick={() => run({ action: "deal" })}>{t.handN ? "Deal the next hand" : "Deal the first hand"}</button></div>;
  const me = h && h.players.find(p => p.id === t.players.find(x => x.me).id);
  const L = h && h.legal;
  const [to, setTo] = useState(0);
  const [raising, setRaising] = useState(false);
  useEffect(() => { if (L) setTo(L.minTo); setRaising(false); }, [L && L.minTo, h && h.n, h && h.street]);
  useTurnAlert(!!L, h ? `${h.n}-${h.street}-${h.currentBet}-${(h.log || []).length}` : "");
  // 23 Dec 2026 (Judah): this panel keeps the same height whether or not it's your turn, so the table above never
  // grows and shrinks. The betting row is always there (greyed out until your turn); raising opens over the table.
  if (!h || !me) return <section className="card ct-mine ct-steady"><div className="ct-mine-top"><p className="muted ct-mine-wait">{h && !h.done ? "You’ll be dealt in from the next hand." : "Your cards show here when the hand is dealt."}</p></div>
    {dealRow || <div className="ct-act-row three ct-idle" aria-hidden="true"><button className="btn" disabled tabIndex={-1}>Fold</button><button className="btn green" disabled tabIndex={-1}>Check</button><button className="btn red" disabled tabIndex={-1}>Bet</button></div>}</section>;
  const pot = h.pot;
  const clamp = v => Math.max(L.minTo, Math.min(L.maxTo, Math.round(v)));
  const step = Math.max(1, t.bb || 1);
  const quick = L ? [["Min", L.minTo], ["½ pot", L.toCall + me.bet + (pot + L.toCall) / 2], ["¾ pot", L.toCall + me.bet + (pot + L.toCall) * .75], ["Pot", L.toCall + me.bet + pot + L.toCall], ["All in", L.maxTo]].map(([k, v]) => [k, clamp(v)]) : [];
  const allin = L && to >= L.maxTo;
  // After the hand, anyone whose cards stayed hidden (folded, or won without a showdown, or lost) may show them (19 Dec 2026).
  const canShow = h.done && !h.cancelled && !me.shown;
  return (
    <section className={"card ct-mine ct-steady" + (L ? " myturn" : "")}>
      <div className="ct-mine-top">
        {canShow ? <button type="button" className="ct-mine-cards ct-showme" onClick={() => run({ action: "show" })} aria-label="Show my cards to everyone">{me.cards.map((c, i) => <PlayingCard key={i} c={c} size="lg" />)}<span className="ct-showme-l">Tap to show everyone</span></button>
          : <div className="ct-mine-cards">{me.cards.map((c, i) => <PlayingCard key={i} c={c} size="lg" delay={i * 120} />)}{h.done && me.shown && !h.cancelled && <span className="ct-shown-note">Everyone can see these</span>}</div>}
        <div className="ct-mine-info"><ChipStack amount={me.stack} max={6} size={24} /><small className={L ? "ct-turn-l" : ""} role={L ? "status" : undefined}>{me.folded ? "You folded" : me.allin ? "You’re all in" : L ? `Your turn${L.toCall ? `: ${L.toCall.toLocaleString()} to call` : ""}` : h.done ? "Hand over" : `Waiting for ${(h.players.find(p => p.id === h.toAct) || {}).name || "the others"}`}</small>
          {me.best && <em>{me.best.name}</em>}</div>
      </div>
      {L && raising && L.canRaise && <div className="ct-raise">
        <div className="ct-quick">{quick.map(([k, v]) => <button key={k} type="button" className={"ct-q" + (to === v ? " on" : "")} onClick={() => setTo(v)}>{k}<small>{v.toLocaleString()}</small></button>)}</div>
        <div className="ct-amt">
          <Stepper label="Less" onStep={() => setTo(v => clamp(v - step))} disabled={to <= L.minTo}>−</Stepper>
          <div className="ct-amt-v"><small>{h.currentBet ? "Raise to" : "Bet"}</small><b>{to.toLocaleString()}</b></div>
          <Stepper label="More" onStep={() => setTo(v => clamp(v + step))} disabled={to >= L.maxTo}>+</Stepper>
        </div>
      </div>}
      {!L && dealRow}
      {!L && !dealRow && <div className="ct-act-row three ct-idle" aria-hidden="true"><button className="btn" disabled tabIndex={-1}>Fold</button><button className="btn green" disabled tabIndex={-1}>{h.currentBet ? "Call" : "Check"}</button><button className="btn red" disabled tabIndex={-1}>{h.currentBet ? "Raise" : "Bet"}</button></div>}
      {L && <div className="ct-act-row three">
        {raising ? <>
          <button className="btn" onClick={() => setRaising(false)}>Back</button>
          <button className="btn red ct-confirm" onClick={() => run({ action: "move", move: allin ? "allin" : "raise", to })}>{allin ? `All in ${L.maxTo.toLocaleString()}` : `${h.currentBet ? "Raise to" : "Bet"} ${to.toLocaleString()}`}</button>
        </> : <>
          <button className="btn" onClick={() => run({ action: "move", move: "fold" })}>Fold</button>
          {L.check ? <button className="btn green" onClick={() => run({ action: "move", move: "check" })}>Check</button>
            : <button className="btn green" onClick={() => run({ action: "move", move: "call" })}>Call {L.call.toLocaleString()}</button>}
          {L.canRaise && <button className="btn red" onClick={() => { setTo(L.minTo); setRaising(true); }}>{h.currentBet ? "Raise" : "Bet"}</button>}
        </>}
      </div>}
    </section>
  );
}

// A − or + button: one tap moves one step; holding it keeps stepping, faster and faster.
function Stepper({ onStep, disabled, label, children }) {
  const timer = useRef(null);
  const stop = () => { clearTimeout(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const start = e => {
    e.preventDefault(); if (disabled) return; onStep();
    let d = 380; const go = () => { onStep(); d = Math.max(60, d * .78); timer.current = setTimeout(go, d); };
    timer.current = setTimeout(go, d);
  };
  return <button type="button" className="ct-step" aria-label={label} disabled={disabled} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={e => e.preventDefault()}>{children}</button>;
}

// ---------- Blackjack ----------
const RES = { win: "Win", blackjack: "Blackjack!", push: "Push", lose: "Lose", bust: "Bust" };
function BlackjackFelt({ t }) {
  const h = t.hand;
  return (
    <section className="ct-felt bj">
      <span className="ct-felt-ring" />
      <div className="ct-felt-top"><span className="ct-street">{h ? (h.cancelled ? "Stopped" : h.done ? "Hand over" : h.phase === "playing" ? "Players’ turn" : "House’s turn") : "Place your bets"}</span>{h && <span className="ct-hand">Hand {h.n}</span>}</div>
      <div className="bj-house"><b>🎅 The house</b>
        <div className="bj-cards">{h ? h.dealer.cards.map((c, i) => <PlayingCard key={i + String(c)} c={c} delay={i * 110} />) : <><span className="pc pc-md pc-slot" /><span className="pc pc-md pc-slot" /></>}</div>
        {h && h.dealer.total != null && <small>{h.dealer.total > 21 ? `Bust (${h.dealer.total})` : h.dealer.total}</small>}
        <p className="bj-rule">Dealer stands on all 17s · Blackjack pays 3 to 2</p>
      </div>
      {h ? <div className="bj-players">{h.players.map(p => <div key={p.id} className={"bj-pl" + (h.turn && h.turn.id === p.id ? " turn" : "")}>
        <b>{p.name}</b>
        <div className="bj-hands">{p.hands.map((hh, i) => <div key={i} className={"bj-hand" + (h.turn && h.turn.id === p.id && h.turn.h === i ? " now" : "") + (hh.result ? " r-" + hh.result : "")}>
          <div className="bj-cards sm">{hh.cards.map((c, j) => <PlayingCard key={j} c={c} size="sm" delay={j * 90} />)}</div>
          <small>{hh.total > 21 ? `Bust (${hh.total})` : `${hh.soft && hh.total < 21 ? "Soft " : ""}${hh.total}`} · bet {hh.bet}{hh.doubled ? " (doubled)" : ""}</small>
          {hh.result && <em>{RES[hh.result]}{hh.payout > hh.bet ? ` +${(hh.payout - hh.bet).toLocaleString()}` : hh.result === "push" ? "" : ` −${hh.bet}`}</em>}
        </div>)}</div>
      </div>)}</div> : <p className="ct-wait-text">{t.isDealer ? "When the bets are down, tap Deal." : `Set your bet. ${t.dealerName} deals when everyone’s ready.`}</p>}
    </section>
  );
}

function BlackjackMine({ t, run }) {
  const h = t.hand;
  const mine = t.players.find(x => x.me);
  const inHand = h && !h.done && h.players.find(p => p.id === mine.id);
  const L = h && h.legal;
  const [bet, setBet] = useState(mine.bet || t.minBet);
  useTurnAlert(!!(inHand && L), h ? `${h.n}-${h.turn ? h.turn.id + "-" + h.turn.h : ""}-${inHand ? inHand.hands.map(x => x.cards.length).join(".") : ""}` : "");
  useEffect(() => { setBet(mine.bet || 0); }, [mine.bet]);
  if (inHand) return (
    <section className={"card ct-mine" + (L ? " myturn" : "")}>
      <div className="ct-mine-top"><div className="ct-mine-info"><ChipStack amount={inHand.stack} max={6} size={24} /><small>{L ? "Your turn" : `Waiting for ${(h.players.find(p => h.turn && p.id === h.turn.id) || {}).name || "the house"}`}</small></div></div>
      {L && <div className="ct-act-row four">
        <button className="btn green" onClick={() => run({ action: "move", move: "hit" })}>Hit</button>
        <button className="btn" onClick={() => run({ action: "move", move: "stand" })}>Stand</button>
        <button className="btn" disabled={!L.double} onClick={() => run({ action: "move", move: "double" })}>Double</button>
        <button className="btn" disabled={!L.split} onClick={() => run({ action: "move", move: "split" })}>Split</button>
      </div>}
    </section>
  );
  const add = v => setBet(b => Math.min(t.maxBet, mine.chips, (b || 0) + v));
  const saved = mine.bet === bet;
  return (
    <section className="card ct-mine">
      <div className="ct-mine-top"><div className="ct-mine-info"><ChipStack amount={mine.chips} max={6} size={24} /><small>Your chips</small></div>
        <div className="bj-betshow"><small>Your bet</small><ChipStack amount={bet} max={5} size={28} /></div></div>
      <div className="bj-chipbar">{CHIPS.filter(c => c.v <= Math.max(t.maxBet, 1) && c.v >= Math.min(t.minBet, 5) / 5).slice(-5).reverse().map(c => <button key={c.v} type="button" onClick={() => add(c.v)} aria-label={`Add ${c.v}`}><Chip value={c.v} size={42} /><small>{c.v}</small></button>)}</div>
      <div className="ct-act-row">
        <button className="btn" onClick={() => setBet(0)}>Clear</button>
        <button className="btn red" disabled={saved || (bet !== 0 && (bet < t.minBet || bet > t.maxBet))} onClick={() => run({ action: "bet", amount: bet }, bet ? `Bet of ${bet} placed for the next hand.` : "You’ll sit out the next hand.")}>{bet ? (saved ? "Bet placed ✓" : `Place bet ${bet}`) : saved ? "Sitting out" : "Sit out next hand"}</button>
      </div>
      <p className="muted small">Bets {t.minBet}–{t.maxBet}. Your bet stays the same each hand until you change it.</p>
    </section>
  );
}

// ---------- Dealer ----------
function DealerPanel({ t, run, handOn }) {
  const [give, setGive] = useState(false);
  const [who, setWho] = useState(""), [amt, setAmt] = useState(t.startChips);
  const [hand, setHand] = useState(false), [next, setNext] = useState("");
  const [hosts, setHosts] = useState(false), [ppl, setPpl] = useState(false);
  const others = t.players.filter(p => !p.me);
  const kickable = others.filter(p => !p.dealer);
  return (
    <details className="card ct-dealer" open={!t.handN}>
      <summary><b>🎩 Organizer tools</b><small className="muted"> Share, give chips, sit someone out, co-organizers, end</small></summary>
      <div className="ct-row">
        <LiveShare game={TITLE[t.game]} label="Share table" />
        <button className="btn sm" onClick={() => setGive(!give)}>Give chips</button>
        <button className="btn sm" onClick={() => run({ action: "notify" }, r => `Told ${r.notified ? r.notified.people : 0} people.`)}>📣 Notify everyone</button>
        {kickable.length > 0 && <button className="btn sm" aria-expanded={ppl} onClick={() => setPpl(!ppl)}>🪑 Sit out or remove</button>}
        {t.isOrganizer && others.length > 0 && <button className="btn sm" aria-expanded={hosts} onClick={() => setHosts(!hosts)}>👥 Co-organizers</button>}
        {t.isOrganizer && others.length > 0 && <button className="btn sm" aria-expanded={hand} onClick={() => setHand(!hand)}>🎩 Hand over</button>}
        <Confirm className="btn sm" ask={handOn ? "End now? This hand is called off and everyone gets back what they put in." : "End the game for everyone?"} yes="End the game" onConfirm={() => run({ action: "end" })}>End the game</Confirm>
      </div>
      {ppl && <div className="ct-give ct-handover">
        <p className="small">Sit someone out until you let them back in, or take them off the table. A hand they’re in carries on without them.</p>
        <ul className="ct-hostlist">{kickable.map(p => <li key={p.id}><b>{p.name}</b><span className="ct-hostbtns">{p.out === "held"
          ? <button className="btn green sm" onClick={() => run({ action: "holdout", userId: p.id, on: false }, `${p.name} is back in from the next hand.`)}>Let back in</button>
          : <button className="btn sm" onClick={() => run({ action: "holdout", userId: p.id, on: true }, `${p.name} is sitting out until the game ends.`)}>Sit out</button>}
          <Confirm className="btn red sm" ask={`Take ${p.name} off the table? Their chips stay counted in the results.`} yes="Remove" onConfirm={() => run({ action: "remove", userId: p.id }, `${p.name} has left the table.`)}>Remove</Confirm></span></li>)}</ul>
      </div>}
      {hosts && <div className="ct-give ct-handover">
        <p className="small">Co-organizers get these tools too: they can deal, give chips, let people in, allow buy-ins and end the game. You stay the organizer.</p>
        <ul className="ct-hostlist">{others.map(p => <li key={p.id}><b>{p.name}</b>{t.coHosts.includes(p.id)
          ? <button className="btn sm" onClick={() => run({ action: "host", userId: p.id, on: false }, `${p.name} isn’t a co-organizer now.`)}>Remove</button>
          : <button className="btn green sm" onClick={() => run({ action: "host", userId: p.id, on: true }, `${p.name} is a co-organizer.`)}>Make co-organizer</button>}</li>)}</ul>
      </div>}
      {hand && <div className="ct-give ct-handover">
        <p className="small">Pick someone at the table to be the dealer from now on. They deal, give chips, let people in and can end the game. You stay at the table as a player.</p>
        <select value={next} onChange={e => setNext(e.target.value)}><option value="">Who?</option>{others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Confirm className="btn red sm" disabled={!next || handOn} ask={`Make ${(others.find(p => p.id === next) || {}).name || "them"} the dealer?`} yes="Hand it over" onConfirm={() => run({ action: "handover", userId: next }, "Done. They’re the dealer now.").then(() => setHand(false))}>{handOn ? "After this hand" : "Hand it over"}</Confirm>
      </div>}
      {give && <div className="ct-give">
        <select value={who} onChange={e => setWho(e.target.value)}><option value="">Who?</option>{t.players.map(p => <option key={p.id} value={p.id}>{p.name} ({p.chips.toLocaleString()})</option>)}</select>
        <input inputMode="numeric" value={amt} onChange={e => setAmt(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-label="How many chips" />
        <button className="btn red sm" disabled={!who || !Number(amt)} onClick={() => run({ action: "give", userId: who, amount: Number(amt) }, "Chips given.").then(() => setGive(false))}>Give</button>
      </div>}
    </details>
  );
}

function Over({ t, onNew }) {
  const [party, setParty] = useState(true);
  useEffect(() => { const i = setTimeout(() => setParty(false), 4000); return () => clearTimeout(i); }, []);
  const top = t.standings[0];
  return (
    <section className="card sk-over ct-over">
      <Confetti show={party} />
      <h2>{top ? `🏆 ${top.name} finishes with the most chips!` : "Game over"}</h2>
      <ol className="sk-final">{t.standings.map((r, i) => <li key={r.id}><span>{i + 1}</span><b>{r.name}</b><em>{r.chips.toLocaleString()} <small className={r.net >= 0 ? "up" : "down"}>({r.net >= 0 ? "+" : ""}{r.net.toLocaleString()})</small></em></li>)}</ol>
      <p className="muted small">{t.handN} {t.game === "roulette" ? (t.handN === 1 ? "spin" : "spins") : t.handN === 1 ? "hand" : "hands"} played. The number in brackets is chips won or lost, counting any chips the dealer gave.</p>
      {t.isDealer ? <button className="btn red wide" onClick={onNew}>Open a new table</button> : <p className="muted">Ask {t.dealerName} to deal another game!</p>}
    </section>
  );
}

function Rules({ game, t }) {
  const [open, setOpen] = useState(t.status === "open");
  return (
    <section className={"card gm-rules" + (open ? " open" : "")}>
      <button type="button" className="gm-rules-head" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>How to play</b><small>{game === "holdem" ? "Make the best five-card hand, or make everyone else fold." : game === "roulette" ? "Put chips where you think the ball will land." : "Get closer to 21 than the house without going over."}</small></span><span aria-hidden="true">{open ? "▾" : "▸"}</span></button>
      {open && <div className="gm-rules-body">{game === "holdem" ? <ol>
        <li>You get two cards only you can see. Five shared cards are dealt face up in the middle: three (the flop), then one (the turn), then one more (the river).</li>
        <li>Before each new card, everyone still in takes a turn to <b>check</b> (pass), <b>bet</b>, <b>call</b> (match the bet), <b>raise</b> or <b>fold</b> (give up the hand).</li>
        <li>The two players left of the dealer button put in the small and big blinds ({t.sb} and {t.bb}) to start the betting. The button moves one seat each hand.</li>
        <li>No limit: you can bet all your chips at any time (all in). If you go all in, you can only win as much from each player as you put in; the rest goes into a side pot.</li>
        <li>Best five cards from your two and the five in the middle wins. From best: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card.</li>
      </ol> : game === "roulette" ? <ol>
        <li>The wheel has 37 pockets: 1 to 36, half red and half black, and one green zero.</li>
        <li>When {t.dealerName} opens the betting, tap a chip, then tap a spot on the layout. Tap again to add more. <b>Undo</b> takes back your last chip, <b>Clear</b> takes them all back, and <b>Same again</b> repeats your last spin’s bets.</li>
        <li>{t.dealerName} spins. That closes the betting. The number is drawn at random on our side, and every phone sees the ball land at the same moment.</li>
        <li>A single number pays 35 to 1. A dozen (1st, 2nd or 3rd 12) or a column (2 to 1) pays 2 to 1. Red, black, odd, even, 1 to 18 and 19 to 36 pay 1 to 1. Zero loses every bet except a bet on zero.</li>
        <li>Smallest bet on a spot: {t.minBet}. Most on the table in one spin: {t.maxBet.toLocaleString()}.</li>
      </ol> : <ol>
        <li>Set your bet with the chips, then the dealer deals. You and the house get two cards each; one of the house’s cards stays face down.</li>
        <li>Number cards count as shown, J, Q and K count 10, and an ace counts 1 or 11.</li>
        <li><b>Hit</b> for another card, <b>Stand</b> to stop, <b>Double</b> your bet for exactly one more card, or <b>Split</b> a pair into two hands (once; split aces get one card each).</li>
        <li>Go over 21 and you bust. Then the house plays: it must hit up to 16 and stand on 17.</li>
        <li>Beat the house to win your bet. A two-card 21 (blackjack) pays 3 to 2. A tie (push) gives your bet back.</li>
      </ol>}
        <div className="gm-rules-pts"><b>Chips</b><span>Everyone starts with {t.startChips.toLocaleString()}. Run out and the dealer can give you more. Chips are just for fun and can’t be bought or cashed in.</span></div>
      </div>}
    </section>
  );
}
