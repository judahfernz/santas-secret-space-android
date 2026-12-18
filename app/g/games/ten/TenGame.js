"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Scene from "../../../components/Scene";
import { api, Confetti } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { LiveShare } from "../LiveShare";
import { CARDS, TYPES, LEVELS, COUNTRIES, buildDeck } from "./cards";
import { usePlayMode, PlayButton, PlayBar, GameTools } from "../PlayMode";
import "../../groups.css";
import "../games.css";
import "./ten.css";

// Genius 10 (13 Dec 2026): a pass-the-phone quiz. One phone, passed around the table.
// Each card has a question and ten answers to find. On your turn, answer one (tap it, say it out loud, reveal) or pass.
// Right: you keep it and the phone moves on. Wrong: you're out of this card and lose what you picked up on it.
// Pass: you keep what you have but can't answer again on this card. Points are banked when the card ends.
// First to the target (30, or 15 for a short game) at the end of a card wins. The game runs on this phone, which
// saves it to the server after every move (13 Dec 2026), so others can watch live with ?watch=1 (a laptop or a TV).
// The card shows as a circle, like the real box, or a grid (easier on a phone); the switch is remembered per device.
const BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));
const KEY = slug => `ss-ten:${slug}`;
const SEEN = "ss-ten-seen";
const load = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const first = n => String(n || "").trim().split(/\s+/)[0];
const shown = (card, i) => { const a = card.items[i][1]; return card.type === "tf" ? (a ? "True" : "False") : String(a); };

const LAYOUT = "ss-ten-layout";
function useLayout() {
  const [ring, setRing] = useState(false);
  useEffect(() => { const v = load(LAYOUT); setRing(v === null ? window.innerWidth >= 700 : v === "circle"); }, []);
  return [ring, r => { setRing(r); save(LAYOUT, r ? "circle" : "grid"); }];
}
function LayoutSwitch({ ring, setRing }) {
  return (
    <div className="tn-view" role="group" aria-label="How the card looks">
      <button type="button" className={ring ? "on" : ""} aria-pressed={ring} onClick={() => setRing(true)}><span aria-hidden="true">◯</span> Circle</button>
      <button type="button" className={!ring ? "on" : ""} aria-pressed={!ring} onClick={() => setRing(false)}><span aria-hidden="true">▦</span> Grid</button>
    </div>
  );
}

export default function TenGame({ slug }) {
  const [watch, setWatch] = useState(null);
  useEffect(() => { setWatch(new URLSearchParams(window.location.search).get("watch") === "1"); }, []);
  if (watch === null) return null;
  return watch ? <TenWatch slug={slug} /> : <TenHost slug={slug} />;
}

function Frame({ slug, groupName, lede, children, inGame = false }) {
  return (
    <div className={"g-inner" + (inGame ? " in-game" : "")}>
      <Wayfinder crumbs={[{ label: groupName, back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: "Genius 10" }]} />
      <Scene compact slim>
        <h1>🔟 Genius 10</h1>
        <p className="lede">{lede}</p>
      </Scene>
      <main className="page tn-page">{children}</main>
      <GroupTabLinks slug={slug} />
    </div>
  );
}

// The phone the game is played on.
function TenHost({ slug }) {
  const [g, setG] = useState(null);           // the group: name and members (also checks you're in it)
  const [err, setErr] = useState(null);
  const [s, setS] = useState(undefined);      // the game on this phone
  const [ring, setRing] = useLayout();
  const pm = usePlayMode("ten-" + slug);   // full screen on a phone (17 Dec 2026)
  const cur = useRef(null), timer = useRef(null);
  useEffect(() => { const v = load(KEY(slug)); cur.current = v; setS(v); }, [slug]);
  useEffect(() => { api(`/api/groups/${slug}`).then(setG).catch(e => setErr(e.message)); }, [slug]);
  const call = b => api(`/api/groups/${slug}/ten`, { body: b }).catch(() => null);
  // Every change is saved on this phone straight away and sent to the server a moment later, for anyone watching.
  const put = next => {
    cur.current = next; setS(next); save(KEY(slug), next);
    if (next && next.gid) { clearTimeout(timer.current); timer.current = setTimeout(() => call({ action: "sync", id: cur.current && cur.current.gid, state: cur.current }), 250); }
  };
  async function start(st) {
    put(st);
    const r = await call({ action: "start", level: st.level, country: st.country, players: st.players.length, target: st.target, state: st });
    if (r && r.id && cur.current) put({ ...cur.current, gid: r.id });
  }
  const groupName = g ? (g.group && g.group.name) || g.name || "Group" : "Group";
  return (
    <Frame slug={slug} groupName={groupName} inGame={!!(g && s)} lede="One phone, passed around. Ten answers on every card: find them, or pass before you slip up.">
      {err && <section className="card"><h2>Can’t open the game</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
      {!err && (s === undefined || !g) && <section className="card center"><p className="muted"><span className="ld-xmas">Shuffling the cards…</span></p></section>}
      {!err && g && s === null && <Setup g={g} onStart={start} />}
      {!err && g && s && <Play s={s} put={put} ring={ring && !pm.on} setRing={setRing} slug={slug} pm={pm}
        onOver={st => call({ action: "finish", id: st.gid, state: st, level: st.level, country: st.country, rounds: st.round, scores: st.players.map(p => ({ name: p.name, score: p.score })) })}
        onQuit={() => { if (s.gid) call({ action: "end", id: s.gid, round: s.round }); put(null); }} />}
    </Frame>
  );
}

// Watching on another screen (?watch=1): follows the phone's game live. Nothing here changes the game.
function TenWatch({ slug }) {
  const [d, setD] = useState(null), [err, setErr] = useState(null);
  const [ring, setRing] = useLayout();
  useEffect(() => {
    let dead = false;
    const load1 = () => { if (document.hidden) return; api(`/api/groups/${slug}/ten`).then(r => { if (!dead) { setD(r); setErr(null); } }).catch(e => !dead && setErr(e.message)); };
    load1(); const t = setInterval(load1, 1500);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  const game = d && d.game, s = game && game.state, card = s && BY_ID[s.card];
  const groupName = d && d.group ? d.group.name : "Group";
  const me = s && s.players && s.players[s.turn];
  return (
    <Frame slug={slug} groupName={groupName} lede={game ? `${game.host} has the phone. Watch along: everyone sees the same card.` : "When someone starts Genius 10, it shows here live."}>
      {err && !d && <section className="card"><h2>Can’t open the game</h2><p>{err}</p></section>}
      {!d && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Finding the game…</span></p></section>}
      {d && !card && <section className="card center tn-idle"><p className="tn-pass-to">No game on right now</p><p className="hint">Start Genius 10 on a phone (Games → Start a game → Live games). It appears here as soon as it starts.</p></section>}
      {card && <div className="tn-watch">
        <Scores s={s} />
        <section className="card tn-status" aria-live="polite">
          {s.last && s.phase !== "reveal" && <Last last={s.last} />}
          {(s.phase === "handoff" || s.phase === "turn") && me && <Spot me={me} phase={s.phase} />}
          {s.phase === "reveal" && <div className="tn-reveal-tv"><p className="tn-q-small">{me && me.name} picked</p><p className="tn-item">{card.items[s.pick] && card.items[s.pick][0]}</p>
            {s.shown ? <p className="tn-answer">{shown(card, s.pick)}</p> : <p className="hint">Listening for the answer…</p>}</div>}
          {s.phase === "cardEnd" && <p className="tn-now">End of card {s.round}. {s.players.filter(p => !p.out && p.held).map(p => `${p.name} banks ${p.held}`).join(", ") || "Nobody banked anything this time"}.</p>}
          {s.phase === "over" && <p className="tn-now">🏆 <b>{winnersOf(s).join(" & ")}</b> {winnersOf(s).length > 1 ? "share the win" : "wins"}!</p>}
          {game.ended && game.endReason !== "finished" && <p className="hint">This game was ended.</p>}
        </section>
        <LayoutSwitch ring={ring} setRing={setRing} />
        <Board card={card} pegs={s.pegs} pick={s.phase === "reveal" ? s.pick : null} open={s.phase === "cardEnd" || s.phase === "over"} ring={ring} round={s.round} />
      </div>}
    </Frame>
  );
}
// Watching (17 Dec 2026): a big spotlight on whose turn it is, so the whole room can see it from the sofa.
function Spot({ me, phase }) {
  return (
    <div className={"tn-spot " + phase} key={me.name + phase}>
      <span className="tn-avatar" aria-hidden="true">{(me.name || "?").trim().charAt(0).toUpperCase()}</span>
      <span className="tn-spot-t">
        <small>{phase === "handoff" ? "Passing the phone to" : "Your turn"}</small>
        <b>{me.name}</b>
        <em>{phase === "turn" ? (me.held ? `Choosing… holding ${me.held}` : "Choosing an answer…") : me.held ? `Holding ${me.held}` : "Get ready"}</em>
      </span>
    </div>
  );
}
const winnersOf = s => { const top = Math.max(...s.players.map(p => p.score)); return s.players.filter(p => p.score === top).map(p => p.name); };

// ---------- Setting up: who's playing, how hard, which country ----------
function Setup({ g, onStart }) {
  const members = (g.members || []).map(m => first(m.name)).filter(Boolean);
  const [names, setNames] = useState([]);
  const [typed, setTyped] = useState("");
  const [level, setLevel] = useState("family");
  const [country, setCountry] = useState("");
  const [target, setTarget] = useState(30);
  const add = n => { const v = String(n || "").trim().slice(0, 24); if (v && !names.some(x => x.toLowerCase() === v.toLowerCase()) && names.length < 12) setNames([...names, v]); };
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= names.length) return; const n = names.slice(); [n[i], n[j]] = [n[j], n[i]]; setNames(n); };
  function start() {
    const deck = buildDeck(level, country, load(SEEN) || []).map(c => c.id);
    onStart(newCard({ v: 1, level, country, target, players: names.map(name => ({ name, score: 0 })), deck, pos: -1, round: 0, starter: -1 }));
  }
  return (
    <>
      <section className="card tn-setup">
        <h2>Who’s playing?</h2>
        <p className="hint">Tap names to add them, or type anyone else (children, guests or team names). Put the youngest first: they start.</p>
        {members.length > 0 && <div className="tn-chips">{members.filter(m => !names.includes(m)).map(m => <button key={m} type="button" className="tn-chip" onClick={() => add(m)}>+ {m}</button>)}</div>}
        <form className="g-field" onSubmit={e => { e.preventDefault(); add(typed); setTyped(""); }}>
          <input value={typed} onChange={e => setTyped(e.target.value)} placeholder="Add a name" maxLength={24} aria-label="Add a player's name" />
          <button className="btn sm" disabled={!typed.trim()}>Add</button>
        </form>
        {names.length > 0 && <ol className="tn-order">{names.map((n, i) => <li key={n}>
          <span className="tn-num">{i + 1}</span><b>{n}</b>{i === 0 && <small>starts</small>}
          <span className="tn-move">
            <button type="button" className="btn sm" aria-label={`Move ${n} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="btn sm" aria-label={`Move ${n} down`} disabled={i === names.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="btn sm" aria-label={`Remove ${n}`} onClick={() => setNames(names.filter(x => x !== n))}>✕</button>
          </span>
        </li>)}</ol>}
        <p className="hint">More than four people? Play in teams: add the team names instead.</p>
      </section>
      <section className="card tn-setup">
        <h2>How hard?</h2>
        <div className="tn-levels">{Object.entries(LEVELS).map(([k, l]) => <button key={k} type="button" className={"tn-level" + (level === k ? " on" : "")} aria-pressed={level === k} onClick={() => setLevel(k)}>
          <span aria-hidden="true">{l.emoji}</span><b>{l.name}</b><small>{l.blurb}</small></button>)}</div>
        <h2>Questions about a country too?</h2>
        <p className="hint">Every game has questions from around the world. Pick a country to mix in questions about it as well.</p>
        <select value={country} onChange={e => setCountry(e.target.value)} aria-label="Country questions">
          {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <h2>How long?</h2>
        <div className="tn-seg" role="group" aria-label="Points to win">
          <button type="button" className={target === 15 ? "on" : ""} aria-pressed={target === 15} onClick={() => setTarget(15)}>Short<small>first to 15</small></button>
          <button type="button" className={target === 30 ? "on" : ""} aria-pressed={target === 30} onClick={() => setTarget(30)}>Full game<small>first to 30</small></button>
        </div>
        <button className="btn red wide" disabled={names.length < 2} onClick={start}>{names.length < 2 ? "Add at least 2 players" : `Start with ${names.length} players`}</button>
      </section>
      <Rules />
    </>
  );
}

// A fresh card: everyone back in, nothing held, the next person along starts.
function newCard(s) {
  const pos = (s.pos + 1) % s.deck.length;
  const starter = (s.starter + 1) % s.players.length;
  const seen = load(SEEN) || [];
  if (!seen.includes(s.deck[pos])) save(SEEN, [...seen, s.deck[pos]].slice(-200));
  return { ...s, pos, card: s.deck[pos], round: s.round + 1, starter, turn: starter, phase: "handoff",
    pegs: Array(10).fill(null), players: s.players.map(p => ({ ...p, held: 0, out: false, passed: false })), pick: null, last: null };
}

// ---------- Playing ----------
function Play({ s, put, onOver, onQuit, ring, setRing, slug, pm }) {
  const card = BY_ID[s.card];
  const me = s.players[s.turn];
  const left = s.pegs.filter(x => !x).length;
  const [quit, setQuit] = useState(false);
  if (!card) return <section className="card"><p>This card isn’t available any more.</p><button className="btn red" onClick={() => put(newCard(s))}>Next card</button></section>;
  const T = TYPES[card.type];

  // Hand the phone on: next player still in. The card ends when all ten are taken or nobody is left to answer.
  function after(players, pegs, last) {
    const n = players.length;
    let nx = -1;
    for (let k = 1; k <= n; k++) { const i = (s.turn + k) % n; if (!players[i].out && !players[i].passed) { nx = i; break; } }
    if (nx < 0 || pegs.every(Boolean)) {
      const banked = players.map(p => ({ ...p, score: p.score + (p.out ? 0 : p.held) }));
      const done = banked.some(p => p.score >= s.target);
      const next = { ...s, players: banked, pegs, last, phase: done ? "over" : "cardEnd", pick: null };
      put(next);
      if (done) onOver(next);
      return;
    }
    put({ ...s, players, pegs, last, turn: nx, phase: "handoff", pick: null });
  }
  function judge(i, right) {
    const players = s.players.map((p, k) => k !== s.turn ? p : right ? { ...p, held: p.held + 1 } : { ...p, held: 0, out: true });
    const pegs = s.pegs.map((x, k) => k === i ? { by: me.name, right } : x);
    after(players, pegs, { name: me.name, item: card.items[i][0], answer: shown(card, i), right, lost: right ? 0 : me.held });
  }
  function pass() {
    const players = s.players.map((p, k) => k === s.turn ? { ...p, passed: true } : p);
    after(players, s.pegs, { name: me.name, passed: true, kept: me.held });
  }
  function tap(i) {
    if (s.pegs[i]) return;
    if (T.auto) judge(i, card.items[i][1] === true);       // true/false: the phone knows
    else put({ ...s, phase: "reveal", pick: i, shown: false });
  }

  const board = <>
    <Board card={card} pegs={s.pegs} pick={s.pick} open={s.phase === "cardEnd" || s.phase === "over"} onTap={s.phase === "turn" ? tap : null} ring={ring} round={s.round} />
  </>;
  return (
    <>
      <PlayBar title="🔟 Genius 10" sub={`Card ${s.round} · first to ${s.target}`} onExit={pm.exit} />
      {!pm.on && <GameTools onFull={pm.enter}>{["turn", "reveal", "cardEnd"].includes(s.phase) ? <LayoutSwitch ring={ring} setRing={setRing} /> : null}</GameTools>}
      <Scores s={s} />
      {s.gid && s.phase === "handoff" && s.round === 1 && !s.last && <p className="tn-tvhint">📺 Others can watch live on a laptop or TV: Games → Live now → <b>Watch</b>. <LiveShare slug={slug} path="ten?watch=1" game="Genius 10" label="Send the watch link" /></p>}
      {s.phase === "handoff" && <section className="card tn-handoff">
        {s.last && <Last last={s.last} />}
        <p className="tn-pass-to">Pass the phone to</p>
        <h2 className="tn-who">{me.name}</h2>
        <p className="hint">Card {s.round} · {left} answer{left === 1 ? "" : "s"} left{me.held ? ` · you’re holding ${me.held}` : ""}</p>
        <button className="btn red wide" onClick={() => put({ ...s, phase: "turn" })}>I’m {me.name}: show me</button>
      </section>}
      {s.phase === "turn" && <>
        <p className="tn-now tn-line"><span><b>{me.name}</b>, your turn{me.held ? `: holding ${me.held}` : ""}</span><small>{T.how}</small></p>
        {board}
        <button className="btn wide tn-passbtn" onClick={pass}>{me.held ? `Pass and keep my ${me.held}` : "Pass on this card"}</button>
      </>}
      {s.phase === "reveal" && <section className="card tn-reveal">
        <p className="tn-q-small">{card.q}</p>
        <p className="tn-item">{card.items[s.pick][0]}</p>
        {!s.shown ? <>
          <p className="hint">{me.name}: say your answer out loud so everyone hears it.</p>
          <button className="btn red wide" onClick={() => put({ ...s, shown: true })}>Reveal the answer</button>
          <button className="btn wide" onClick={() => put({ ...s, phase: "turn", pick: null })}>Pick a different one</button>
        </> : <>
          <p className="tn-answer">{shown(card, s.pick)}</p>
          <p className="hint">Did {me.name} say it? The table decides.</p>
          <div className="tn-judge">
            <button className="btn tn-right" onClick={() => judge(s.pick, true)}>✓ Right</button>
            <button className="btn tn-wrong" onClick={() => judge(s.pick, false)}>✕ Wrong</button>
          </div>
        </>}
      </section>}
      {s.phase === "cardEnd" && <section className="card tn-end">
        {s.last && <Last last={s.last} />}
        <h2>End of card {s.round}</h2>
        <ul className="tn-banked">{s.players.map(p => <li key={p.name}><b>{p.name}</b><span>{p.out ? "Out: banked 0" : `Banked ${p.held}`}</span><em>{p.score}</em></li>)}</ul>
        <p className="hint">All ten answers are shown below. First to {s.target} wins.</p>
        <button className="btn red wide" onClick={() => put(newCard(s))}>Next card</button>
      </section>}
      {s.phase === "over" && <Over s={s} onAgain={() => put(null)} />}
      {s.phase !== "turn" && s.phase !== "reveal" && board}
      <section className="tn-foot">
        {!quit ? <button className="btn sm" onClick={() => setQuit(true)}>End this game</button>
          : <span className="tn-confirm">End the game for everyone? <button className="btn sm red" onClick={onQuit}>Yes, end it</button> <button className="btn sm" onClick={() => setQuit(false)}>Keep playing</button></span>}
      </section>
      <Rules />
    </>
  );
}

function Last({ last }) {
  if (last.passed) return <p className={"tn-last pass"}>{last.name} passed{last.kept ? ` and keeps ${last.kept}` : ""}.</p>;
  return <p className={"tn-last " + (last.right ? "ok" : "no")}>{last.right ? "✓" : "✕"} {last.name}: <b>{last.item}</b> is <b>{last.answer}</b>. {last.right ? "Right!" : `Wrong: out of this card${last.lost ? `, and loses ${last.lost}` : ""}.`}</p>;
}

function Scores({ s }) {
  const max = Math.max(...s.players.map(p => p.score));
  const playing = s.phase !== "over" && s.phase !== "cardEnd";
  const live = s.phase === "handoff" || s.phase === "turn" || s.phase === "reveal";
  const box = useRef(null);
  // Keep whoever's turn it is in view when there are more players than fit across the screen (17 Dec 2026).
  // Only the strip scrolls sideways; the page itself never jumps.
  useEffect(() => { const ol = box.current, el = ol && ol.querySelector("li.now"); if (!el) return; const o = ol.getBoundingClientRect(), e = el.getBoundingClientRect(); ol.scrollBy({ left: e.left + e.width / 2 - (o.left + o.width / 2), behavior: "smooth" }); }, [s.turn, s.phase]);
  return (
    <ol className="tn-scores" aria-label="Scores" ref={box}>{s.players.map((p, i) => <li key={p.name} className={(i === s.turn && live ? "now " : "") + (playing && p.out ? "out " : "") + (playing && p.passed ? "passed" : "")} aria-current={i === s.turn && live ? "true" : undefined}>
      {i === s.turn && live && <i className="tn-turnflag">Turn</i>}
      <b>{p.name}</b><span>{p.score}{max > 0 && p.score === max ? " ★" : ""}</span>
      {s.phase !== "over" && s.phase !== "cardEnd" && <small>{p.out ? "out" : p.passed ? `passed · ${p.held}` : p.held ? `+${p.held}` : " "}</small>}
    </li>)}</ol>
  );
}

// The box: the question in the middle, ten answers around it. Taken ones show the answer and who took it.
// ring: laid out in a circle like the real box (best on a tablet, laptop or TV); otherwise a two-column grid.
function Board({ card, pegs, pick, open, onTap, ring, round }) {
  const T = TYPES[card.type];
  const peg = (it, i, style) => {
    const p = pegs[i];
    const reveal = p || open;
    const cls = "tn-peg" + (p ? (p.right ? " got" : " miss") : open ? " shown" : "") + (pick === i ? " pick" : "") + (card.type === "tf" && reveal ? (it[1] ? " is-true" : " is-false") : "");
    return (
      <button type="button" className={cls} disabled={!onTap || !!p} onClick={() => onTap && onTap(i)} style={style}>
        <span className="tn-dot" aria-hidden="true">{i + 1}</span>
        <span className="tn-label">{it[0]}</span>
        {reveal && <span className="tn-ans">{shown(card, i)}{p ? ` · ${p.by}` : ""}</span>}
      </button>
    );
  };
  if (ring) return (
    <section className={"tn-ringwrap t-" + card.type} aria-label="The card">
      <div className="tn-ring">
        <div className="tn-hub"><span className="tn-type">{T.name}</span><p>{card.q}</p>{round ? <small>Card {round}</small> : null}</div>
        {card.items.map((it, i) => {
          const a = (-90 + i * 36) * Math.PI / 180;
          return <div key={i} className="tn-slot" style={{ left: `${50 + 38 * Math.cos(a)}%`, top: `${50 + 38 * Math.sin(a)}%` }}>{peg(it, i)}</div>;
        })}
      </div>
    </section>
  );
  return (
    <section className={"tn-box t-" + card.type} aria-label="The card">
      <div className="tn-q"><span className="tn-type">{T.name}</span><p>{card.q}</p></div>
      <ol className="tn-pegs">{card.items.map((it, i) => <li key={i}>{peg(it, i)}</li>)}</ol>
    </section>
  );
}

function Over({ s, onAgain }) {
  const ranked = useMemo(() => s.players.slice().sort((a, b) => b.score - a.score), [s.players]);
  const top = ranked[0].score;
  const winners = ranked.filter(p => p.score === top).map(p => p.name);
  return (
    <section className="card tn-over">
      <Confetti show />
      {s.last && <Last last={s.last} />}
      <p className="tn-pass-to">{winners.length > 1 ? "It’s a tie!" : "The winner is"}</p>
      <h2 className="tn-who">🏆 {winners.join(" & ")}</h2>
      <ol className="tn-banked">{ranked.map(p => <li key={p.name}><b>{p.name}</b><span /><em>{p.score}</em></li>)}</ol>
      <button className="btn red wide" onClick={onAgain}>Play again</button>
    </section>
  );
}

function Rules() {
  return (
    <details className="card tn-rules">
      <summary>How to play</summary>
      <ol>
        <li>Each card has a question and ten things to answer about. The youngest starts; each new card starts with the next person along.</li>
        <li>On your turn, <b>answer</b> or <b>pass</b>. To answer, tap one of the ten, say your answer out loud, then reveal it. The table decides if you said it right.</li>
        <li><b>Right:</b> you keep it and the phone moves on. <b>Wrong:</b> you’re out of this card and lose everything you picked up on it. Points from earlier cards are safe.</li>
        <li><b>Pass:</b> you keep what you’ve got, but you can’t answer again on this card. Pass when you’re not sure!</li>
        <li>The card ends when all ten are taken or nobody is left to answer. Everyone still in banks what they’re holding.</li>
        <li>The first to 30 points (15 in a short game) at the end of a card wins. Ties share the win.</li>
      </ol>
      <h3>The kinds of question</h3>
      <ul>{Object.values(TYPES).map(t => <li key={t.name}><b>{t.name}:</b> {t.how}</li>)}</ul>
    </details>
  );
}
