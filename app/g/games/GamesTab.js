"use client";
import { useGameUnread } from "./useGameUnread";
import { useEffect, useState } from "react";
import { api, Msg } from "../../components/ui";
import { TYPES, TYPE_IDS, KINDS, myTz, todayIn, addDays, hourLabel, adventDays, PrizeAdder, PrizeList, LineupEditor } from "./common";
import { gamesTitle } from "@/lib/kindwords";
import "./games.css";
import "./game-card.css";
import "./results/results.css";
import SpinBanner from "./SpinBanner";
import LiveNow from "./LiveNow";
import GameIcon, { GameInfo } from "./GameIcon";
import { ShareButton } from "../../components/Share";
import { Icon } from "../../components/icons";
import { PartyInline } from "./party/Party";
import { EVE_HOW, EVE_SHORT, EVE_ORDER } from "./party/EveScreens";
import { EVE_GAMES } from "@/lib/partyEveContent";

const statusText = g => g.status === "cancelled" ? "Cancelled" : g.status === "over" ? "Finished" : g.status === "upcoming" ? "Starts soon" : "Live";

// 22 Dec 2026 (Judah): games you've been in that have chat messages you haven't seen. Tap one to go straight back.
function ChatNew({ slug }) {
  const u = useGameUnread(slug);
  if (!u.games.length) return null;
  return <section className="card gm-chatnew" aria-label="New in game chat">
    <h3>New in game chat</h3>
    <ul>{u.games.map(g => <li key={g.kind + g.id}><a href={g.path || `/g/${slug}#games`}>
      <span className="gm-cn-ic" aria-hidden="true"><Icon name="chat" size={18} /></span>
      <span className="gm-cn-t"><b>{g.name}</b><small>{g.n} new {g.n === 1 ? "message" : "messages"}</small></span>
      <i className="gm-cn-n" aria-hidden="true">{g.n > 9 ? "9+" : g.n}</i><Icon name="chevron" size={18} />
    </a></li>)}</ul>
  </section>;
}

// The Games tab on a group page: every game in the group, and a button for anyone to start one.
export default function GamesTab({ d }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState(null);
  const [making, setMaking] = useState(false), [showRes, setShowRes] = useState(false), [fresh, setFresh] = useState(0);
  const slug = d.group.slug;
  useEffect(() => { api(`/api/groups/${slug}/results?hours=24`).then(r => setFresh((r.results || []).length)).catch(() => {}); }, [slug]);
  const load = () => api(`/api/groups/${slug}/games?tz=${encodeURIComponent(myTz())}`).then(r => setList(r.games)).catch(e => setErr(e.message));
  useEffect(() => { load(); }, [slug]);
  const live = (list || []).filter(g => g.status === "live" || g.status === "upcoming");
  const past = (list || []).filter(g => g.status === "over" || g.status === "cancelled");
  return (
    <>
      {/* 21 Dec 2026 (Judah): one bar that stays at the top while you scroll: start a game (+), results, share, settings. */}
      <div className="gm-bar">
        <h2>{gamesTitle(d.group.kind)}</h2>
        <button type="button" className={"gm-ic" + (showRes ? " on" : "")} aria-expanded={showRes} aria-label={fresh ? `Results, ${fresh} new today` : "Results"} title="Results" onClick={() => { setShowRes(!showRes); if (!showRes) { window.scrollTo({ top: 0, behavior: "smooth" }); setFresh(0); } }}><Icon name="trophy" size={22} />{fresh > 0 && <span className="gm-dot" aria-hidden="true">{fresh}</span>}</button>
        <ShareButton iconOnly label="Share games" heading="Play games with us" intro="Send this to anyone in the group: it opens the group’s games."
          url={typeof window !== "undefined" ? `${window.location.origin}/g/${slug}#games` : ""} text={`Come and play games with ${d.group.name} on Santa’s Secret Space`} title={gamesTitle(d.group.kind)} />
        {d.me && d.me.role === "admin" && <a className="gm-ic" href={`/g/${slug}#manage`} aria-label="Group settings" title="Group settings"><Icon name="settings" size={22} /></a>}
        <button type="button" className={"gm-ic gm-plus" + (making ? " on" : "")} aria-expanded={making} aria-label={making ? "Close start a game" : "Start a game"} title="Start a game"
          onClick={() => { setMaking(!making); if (!making) window.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon name={making ? "close" : "plus"} size={26} /></button>
      </div>
      {showRes && <RecentResults slug={slug} />}
      {making && <CreateGame d={d} onClose={() => setMaking(false)} />}
      <ChatNew slug={slug} />
      <LiveNow slug={slug} results={false} />
      <SpinBanner slug={slug} />
      {err && <p className="msg err">{err}</p>}
      {live.map(g => <GameCard key={g.id} g={g} slug={slug} />)}
      {list && !list.length && !making && <section className="card center gm-empty">
        <div className="gm-empty-doors" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <span key={n}>{n}</span>)}</div>
        <h2>No games yet</h2>
        <p className="muted">A short puzzle a day, the same for everyone. Anyone in the group can start one; an advent calendar is a lovely way to count down to Christmas.</p>
        <button className="btn red" onClick={() => setMaking(true)}>Start an advent calendar</button>
      </section>}
      {(d.group.kind || "family") === "family" && !making && <a className="sp-banner start tb-strip sn-strip" href={`/g/${slug}/santa`}>
        <span className="tb-mini" aria-hidden="true">🎅</span>
        <span className="sp-text"><small>Talking Santa</small><b>Santa’s Naughty List</b><span>Hand your phone to a child and they talk to Santa out loud.</span></span>
        <span className="btn gold sm">Talk to Santa</span>
      </a>}
      {past.length > 0 && <><h3 className="gm-sub">Earlier games</h3>{past.map(g => <GameCard key={g.id} g={g} slug={slug} small />)}</>}
    </>
  );
}

// The 🏆 in the bar opens the last few results here; the full list is on the Results page.
function RecentResults({ slug }) {
  const [r, setR] = useState(null);
  useEffect(() => { api(`/api/groups/${slug}/results`).then(x => setR((x.results || []).slice(0, 4))).catch(() => setR([])); }, [slug]);
  return (
    <section className="card gm-res">
      {!r ? <p className="muted small">Loading results…</p> : !r.length ? <p className="muted small">No finished games yet. Results show here when a game ends.</p> :
        <ul>{r.map(x => <li key={x.kind + x.id}><span aria-hidden="true">{x.emoji}</span><span><b>{x.name || x.game}</b><small>{x.headline}</small></span></li>)}</ul>}
      <a className="btn sm" href={`/g/${slug}/results`}>See all results</a>
    </section>
  );
}

// A running game with today's door stands out (13 Dec 2026): the door number, today's game and one big button.
function GameCard({ g, slug, small }) {
  const t = g.today && TYPES[g.today.type];
  const st = g.today && g.today.state;
  const href = `/g/${slug}/game/${g.id}`;
  const fmtStart = () => new Date(g.startDate + "T12:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  const meta = (
    <div className="gc-meta">
      {g.winner ? <span>🏆 {g.winner.isMe ? "You won" : `${g.winner.name} won`} with {g.winner.total}</span>
        : g.leader ? <span>👑 {g.leader.name} leads with {g.leader.total}</span> : <span>{g.status === "upcoming" ? `Starts ${fmtStart()}` : "Nobody has played yet"}</span>}
      {g.me && g.me.total > 0 && <span>You: {g.me.total} pts{g.me.rank ? `, #${g.me.rank}` : ""}{g.me.streak > 1 ? ` · 🔥 ${g.me.streak}` : ""}</span>}
    </div>
  );
  if (!small && g.status === "live" && g.today) {
    const open = st === "open" || st === "playing";
    const unit = g.kind === "weekly" ? "Week" : "Day";
    return (
      <a className={"card gm-card gc-live" + (open ? " is-open" : "")} href={href}>
        <div className="gc-top">
          <span className="gc-status s-live">Live</span>
          <span className="muted">{KINDS[g.kind]}{g.rounds > 1 ? `, ${g.rounds} ${g.kind === "weekly" ? "weeks" : "days"}` : ""}</span>
        </div>
        <h3>{g.name}</h3>
        <div className="gc-door-row">
          <span className="gc-door" aria-hidden="true"><small>{unit}</small>{g.today.day}</span>
          <span className="gc-door-text">
            <b>{t.icon} {t.name}</b>
            <span>{st === "played" ? `Done today: you scored ${g.today.score}` : open ? (st === "playing" ? "You've started: finish it" : "Today's door is open") : st === "locked" ? "Opens later today" : "Closed"}</span>
          </span>
        </div>
        <span className={"btn wide gc-play " + (open ? "red" : "")}>{open ? (st === "playing" ? `Carry on with ${unit.toLowerCase()} ${g.today.day}` : `Play ${unit.toLowerCase()} ${g.today.day}`) : st === "played" ? "See the leaderboard" : "See the calendar"}</span>
        {meta}
      </a>
    );
  }
  return (
    <a className={"card gm-card" + (small ? " small" : "") + (g.status === "cancelled" ? " off" : "")} href={href}>
      <div className="gc-top">
        <span className={"gc-status s-" + g.status}>{statusText(g)}</span>
        <span className="muted">{KINDS[g.kind]}{g.rounds > 1 ? `, ${g.rounds} ${g.kind === "weekly" ? "weeks" : "days"}` : ""}</span>
      </div>
      <h3>{g.name}</h3>
      {meta}
    </a>
  );
}

function CreateGame({ d, onClose }) {
  const tz = myTz(), today = todayIn(tz);
  const defStart = today.slice(5) <= "12-01" && today.slice(5) >= "11-01" ? `${today.slice(0, 4)}-12-01` : today;
  const [f, setF] = useState({ kind: "advent", name: "", startDate: defStart, rounds: adventDays(defStart), openHour: 7 });
  const [lineup, setLineup] = useState(null);
  const [co, setCo] = useState([]);
  const [prizes, setPrizes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const slug = d.group.slug;
  const n = f.kind === "once" ? 1 : Math.max(1, Math.min(f.kind === "weekly" ? 52 : 31, Number(f.rounds) || 1));
  const step = f.kind === "weekly" ? 7 : 1;
  const dates = Array.from({ length: n }, (_, i) => addDays(f.startDate || today, i * step));
  async function suggest() {
    try { const r = await api(`/api/groups/${slug}/games`, { body: { action: "suggest", rounds: n } }); setLineup(r.lineup); }
    catch (e) { setMsg({ text: e.message, err: true }); }
  }
  useEffect(() => { if (!lineup || lineup.length !== n) suggest(); }, [n]);
  function setKind(kind) { if (kind === "party" || kind === "live") { setF({ ...f, kind }); return; } setF({ ...f, kind, rounds: kind === "advent" ? adventDays(defStart) : kind === "weekly" ? 8 : 1, startDate: kind === "advent" ? defStart : today }); setLineup(null); }
  async function create() {
    setBusy(true); setMsg(null);
    try {
      const r = await api(`/api/groups/${slug}/games`, { body: { ...f, rounds: n, tz, lineup, coOrganizers: co, prizes } });
      window.location.href = `/g/${slug}/game/${r.id}`;
    } catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  const others = d.members.filter(m => !m.isMe);
  return (
    <section className="card gm-create">
      <div className="row between"><h2 style={{ margin: 0 }}>Start a game</h2><button className="linkbtn" onClick={onClose}>Cancel</button></div>
      <p className="hint">You’ll be the organizer. Everyone in {d.group.name} can play.</p>
      <div className="gm-kinds" role="radiogroup" aria-label="Kind of game">
        {[["advent", "🗓️", "Advent calendar", "A door a day until Christmas Eve"], ["weekly", "📅", "Weekly puzzle", "One game a week, all year"], ["once", "⚡", "One-off challenge", "A single game for an occasion"], ["live", "🎟️", "Live games", "Tombola, drawing, cards and more"], ["party", "🎉", "Party games", "Ten quick, clean games for the room"]].map(([k, i, t, s]) =>
          <button key={k} role="radio" aria-checked={f.kind === k} className={f.kind === k ? "on" : ""} onClick={() => setKind(k)}><span>{i}</span><b>{t}</b><small>{s}</small></button>)}
      </div>
      {f.kind === "live" ? <LiveGames slug={slug} family={(d.group.kind || "family") === "family"} /> : f.kind === "party" ? <PartyInline slug={slug} /> : <>
      <label htmlFor="gm-name">Name</label>
      <input id="gm-name" maxLength={60} value={f.name} placeholder={KINDS[f.kind]} onChange={e => setF({ ...f, name: e.target.value })} />
      <div className="grid2">
        <div><label htmlFor="gm-start">{f.kind === "once" ? "Day" : "First day"}</label><input id="gm-start" type="date" min={today} value={f.startDate} onChange={e => { setF({ ...f, startDate: e.target.value, ...(f.kind === "advent" ? { rounds: adventDays(e.target.value) } : {}) }); setLineup(null); }} /></div>
        {f.kind !== "once" ? <div><label htmlFor="gm-n">How many {f.kind === "weekly" ? "weeks" : "days"}</label><input id="gm-n" type="number" min="1" max={f.kind === "weekly" ? 52 : 31} value={f.rounds} onChange={e => setF({ ...f, rounds: e.target.value })} /></div> : <div />}
      </div>
      <label htmlFor="gm-hour">Opens at</label>
      <select id="gm-hour" value={f.openHour} onChange={e => setF({ ...f, openHour: Number(e.target.value) })}>
        {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
      </select>
      <p className="hint">Each person’s own time zone. A day stays open until midnight where they are, and missed days can’t be played later.</p>
      {lineup && <><label>Line-up</label><LineupEditor lineup={lineup} dates={dates} onChange={setLineup} onSuggest={suggest} /></>}
      {others.length > 0 && <>
        <label>Co-organizers <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
        <div className="gm-chips">{others.map(m => <button key={m.id} type="button" aria-pressed={co.includes(m.id)} className={co.includes(m.id) ? "on" : ""} onClick={() => setCo(co.includes(m.id) ? co.filter(x => x !== m.id) : [...co, m.id])}>{m.name}</button>)}</div>
      </>}
      <label>Prizes <span className="muted" style={{ fontWeight: 400 }}>(optional, on top of badges and bragging rights)</span></label>
      <PrizeList prizes={prizes} onRemove={(_, i) => setPrizes(prizes.filter((__, k) => k !== i))} />
      <PrizeAdder onAdd={async p => setPrizes([...prizes, p])} />
      <button className="btn red wide" style={{ marginTop: "1rem" }} disabled={busy || !lineup} onClick={create}>{busy ? "Setting up…" : `Start ${f.name.trim() || KINDS[f.kind].toLowerCase()}`}</button>
      </>}
      <Msg m={msg} />
    </section>
  );
}

// Live games: the whole group plays together. Live Tombola (Housie), Sketch & Guess (8 Dec 2026), Texas Hold'em and Blackjack (9 Dec 2026), Roulette (15 Dec 2026), Word Tiles (20 Dec 2026), Virar (27 Dec 2026) and the Daily Spin. Nothing on the Games tab
// advertises them; they're started from here, and only show at the top of Home and Games once one is on.
// Family groups also get Santa's Naughty List (the talking Santa), which also has its own strip on the Games tab.
const LIVE = [
  { k: "tombola", path: "tombola", name: "Live Tombola (Housie)", line: "Housie for the whole group: you roll, everyone sees each ball pop out live.",
    who: "Any number", time: "20–40 min", how: ["Everyone gets tickets on their phone and numbers are marked for them.", "The caller rolls the glass globe; each ball pops up live on every phone and the TV.", "Shout first for early five, lines and full house. False calls are spotted."] },
  { k: "sketch", path: "sketch", name: "Sketch & Guess", line: "Take turns to draw a secret word on your phone while everyone guesses. Solo or teams, Beginner or Advanced.",
    who: "3+ players", time: "15–30 min", how: ["One person draws a secret word with their finger.", "Everyone else types guesses; the faster you guess, the more you score.", "The drawer scores too when people get it. Everyone takes a turn."] },
  { k: "ten", path: "ten", name: "Genius 10", line: "A pass-the-phone quiz: ten answers on every card. Answer or pass before you slip up.",
    who: "2+ players", time: "15–30 min", how: ["Each card has one question with ten right answers.", "On your turn, give an answer or pass. A wrong answer loses what you'd banked on that card.", "Kids, Family or Expert, with questions about your country."] },
  { k: "wordtiles", path: "wordtiles", name: "Word Tiles", line: "The classic crossword tile game for 2 to 4: seven tiles each, bonus squares, every word checked as you play.",
    who: "2–4 players", time: "45–90 min", how: ["Everyone gets 7 letter tiles; the first word covers the ★.", "Build words across and down, joined to what's there. Bonus squares double or triple.", "Use all 7 in one go for 50 extra. Highest score when the tiles run out wins."] },
  { k: "virar", path: "virar", name: "Virar Fast", line: "The calling card game from Mumbai’s local trains: say how many hands you’ll make, then make exactly that many. Play on phones, or keep score for real cards.",
    who: "3–10 players", time: "20–60 min", how: ["Pick how you’re playing: real cards with the scorer, or on the app where it deals to everyone’s phones.", "Call how many hands you’ll make. The calls can’t add up to the number of cards each.", "Hit your call exactly to score double. Miss it, over or under, and you lose points."] },
  { k: "holdem", path: "poker", name: "Texas Hold’em", line: "No-limit poker with Christmas cards and chips. You deal, and you can play too.",
    who: "2–8 players", time: "30–60 min", how: ["Everyone gets two cards only they can see; five shared cards come out in the middle.", "Bet, call, raise or fold each round. Pretend chips, never money.", "Best five-card hand takes the pot. Bust out? The dealer can top you up."] },
  { k: "blackjack", path: "blackjack", name: "Blackjack", line: "Everyone against the house: get closer to 21 without going over.",
    who: "1–7 players", time: "15–30 min", how: ["Place a bet, then you and the house get two cards.", "Hit for another card or stand. Go over 21 and you bust.", "Beat the house’s total to win your bet back and more."] },
  { k: "roulette", path: "roulette", name: "Roulette", line: "The casino wheel with chips, never money. You spin; everyone bets from their own phone.",
    who: "Any number", time: "15–30 min", how: ["Everyone places chips on numbers, colours or groups from their phone.", "The host spins and everyone watches the ball land.", "Winning bets pay out; the biggest stack at the end wins."] },
  { k: "hunt", path: "hunt", name: "Treasure Hunt", line: "Hide clues around the house or garden; teams race the clock to find them all, with a photo at every spot.",
    who: "Teams of any size", time: "30–90 min", how: ["You write the clues (words, a picture or a PDF) and print a QR code for each spot.", "Teams sign up with their own names, kids and friends too, and get one clue at a time.", "At each spot they take a team photo and scan the code, or you approve the photo. Beat the clock, then watch your team’s reel."] },
  { k: "spin", path: "spin", name: "Daily Spin", line: "One pull a day each, a lucky one every day and a big draw at the end.",
    who: "Everyone", time: "10 seconds a day", how: ["Once a day, spin the prize wheel from your phone.", "Every spin is an entry; one lucky spinner wins each day.", "A big draw at the end of the run."] },
  { k: "santa", path: "santa", name: "Santa’s Naughty List", line: "Hand your phone to a child and they talk to Santa out loud.", family: true, open: "Open",
    who: "Kids", time: "5–10 min", how: ["Tap the microphone and hand the phone to a child.", "Santa chats back out loud and keeps their Nice list.", "You keep the Naughty list, just for grown-ups."] }
];

// 22 Dec 2026 (Judah): the Christmas Eve games, listed with the live games. They run on the party engine, so Start
// opens the party page with that game picked.
const EVE_LIVE = EVE_ORDER.map(k => ({ k, path: `party?game=${k}`, name: EVE_GAMES[k].name, line: EVE_SHORT[k].hook, eve: true,
  who: EVE_GAMES[k].min > 1 ? `${EVE_GAMES[k].min}+ players` : "Any number", time: EVE_SHORT[k].time, how: EVE_HOW[k] }));

function LiveGames({ slug, family }) {
  const [open, setOpen] = useState(null);
  const g = [...LIVE, ...EVE_LIVE].find(x => x.k === open);
  return (
    <div className="gm-live">
      {LIVE.filter(x => !x.family || family).map(x => <button key={x.k} type="button" className="gm-live-pick" onClick={() => setOpen(x.k)}>
        <GameIcon k={x.k} />
        <span><b>{x.name}</b><small>{x.line}</small></span>
        <span className="btn red sm">{x.open || "Start"}</span>
      </button>)}
      <h3 className="gm-sub">🎄 Christmas Eve games</h3>
      {EVE_LIVE.map(x => <button key={x.k} type="button" className="gm-live-pick" onClick={() => setOpen(x.k)}>
        <GameIcon k={x.k} />
        <span><b>{x.name}</b><small>{x.line}</small></span>
        <span className="btn red sm">Start</span>
      </button>)}
      <p className="hint">Once a live game is on, it shows at the top of the group’s Home and Games for everyone.</p>
      {g && <GameInfo k={g.k} name={g.name} line={g.line} tags={[g.who, g.time]} how={g.how} onClose={() => setOpen(null)}>
        <a className="btn red wide" href={`/g/${slug}/${g.path}`}>{g.open || "Start"} {g.name}</a>
      </GameInfo>}
    </div>
  );
}

// Party games (9 Dec 2026): their own category under Start a game. Tapping it opens the party games page (/g/{group}/party).

// TodayGame moved to ./TodayGame.js (22 Dec 2026) so the group Home doesn't load the whole Games tab.
export { TodayGame } from "./TodayGame";
