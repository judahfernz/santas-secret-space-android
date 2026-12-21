"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../../../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer, Confirm } from "../../../../components/ui";
import Play from "../../../games/Play";
import ScoreShare from "../../../games/ScoreShare";
import { ShareButton } from "../../../../components/Share";
import { TYPES, KINDS, myTz, todayIn, tzLabel, dayLabel, hourLabel, place, PLACE_ICON, PrizeAdder, PrizeList, LineupEditor } from "../../../games/common";
import { crowd } from "@/lib/kindwords";
import { Wayfinder, GroupTabLinks, groupHref } from "../../../GroupNav";
import "../../../groups.css";
import "../../../games/games.css";
import "../../../../components/view-edit.css";
import "../../../games/game-page.css";
import { useBackClose } from "../../../../components/useBackClose";

export default function GamePage() {
  const { slug, id } = useParams();
  const [session] = useSession();
  const [v, setV] = useState(null);
  const [err, setErr] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [dayOpen, setDayOpen] = useState(null);
  const [tab, setTab] = useState("calendar");
  const load = useCallback(() => api(`/api/games/${id}?tz=${encodeURIComponent(myTz())}`).then(r => { setV(r); setErr(null); }).catch(e => setErr(e.message)), [id]);
  useEffect(() => { if (session && session.signedIn) load(); }, [session, load]);
  function openDoor(x) {
    if (x.state === "open" || x.state === "playing") setPlaying(x.day);
    else if (x.state === "played" || x.state === "missed") setDayOpen(x.day);
  }
  const tabs = v ? [["calendar", v.kind === "advent" ? "Calendar" : "Games"], ["board", "Leaderboard"], ...(v.prizes.length || v.amOrganizer ? [["prizes", "Prizes"]] : []), ...(v.amOrganizer ? [["settings", "Settings"]] : [])] : [];
  return (
    <div className={"g-inner" + (v ? " in-game-tabs" : "")}>
      <TopBar session={session} minimal />
      {session && session.signedIn && <Wayfinder crumbs={[{ label: v ? v.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: v ? v.name : "Game" }]} />}
      <Scene compact slim>
        {/* 9 Dec 2026: the bar above already names the game, so signed-in players get a compact top: share and tabs only. */}
        {!(session && session.signedIn) && <h1>{v ? v.name : err ? "Game" : "…"}</h1>}
        {/* Share the game: the link shows the game's own picture and where it's up to in WhatsApp and other chats. */}
        {v && <div className="gp-row">
        {!v.cancelled && <div className="gp-share"><ShareButton iconOnly label="Share this game" heading={`Share ${v.name}`}
          intro={`Send it to your ${crowd(v.group.kind)} chat. The link shows the game’s picture and where it’s up to. Anyone who isn’t in ${v.group.name} yet joins it when they open the link.`}
          url={typeof window !== "undefined" ? `${window.location.origin}/g/${slug}/game/${id}` : ""}
          title={v.name} text={v.status === "over" ? `${v.name} is over. See who won 🏆` : `Play ${v.name} with ${v.group.name} 🎄 A quick puzzle a day on Santa’s Secret Space.`} /></div>}
        <div className="tabs g-scene-tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
        </div>}
      </Scene>
      <main className="page">
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/game/${id}`} title="Sign in to play" autoFocus /></section>}
        {err && <section className="card"><h2>Can’t open this game</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {v && tab === "calendar" && <Calendar v={v} openDoor={openDoor} reload={load} />}
        {v && tab === "board" && <Board v={v} />}
        {v && tab === "prizes" && <Prizes v={v} reload={load} />}
        {v && tab === "settings" && v.amOrganizer && <Settings v={v} slug={slug} reload={load} />}
      </main>
      {playing && <Play gameId={id} day={playing} game={v && v.name} kind={v && v.kind} shareUrl={typeof window !== "undefined" ? `${window.location.origin}/g/${slug}/game/${id}` : ""} onClose={() => { setPlaying(null); load(); }} onDone={load} />}
      {dayOpen && <DayView id={id} day={dayOpen} v={v} slug={slug} onClose={() => setDayOpen(null)} />}
      <Footer />
      {session && session.signedIn && <GroupTabLinks slug={slug} />}
    </div>
  );
}

function Calendar({ v, openDoor, reload }) {
  const me = v.me;
  const frozen = new Set(me.frozen || []);
  return (
    <>
      {v.status === "cancelled" && <p className="notice">This game was cancelled by an organizer. Scores so far are kept.</p>}
      {v.winner && <section className="gm-winner"><span aria-hidden="true">🏆</span><div><small>Winner</small><b>{v.winner.isMe ? "You won!" : v.winner.name}</b><span>{v.winner.total} points</span></div></section>}
      {/* 9 Dec 2026: today's door comes first, then your scores (freezes folded into the streak), then who has played. */}
      {v.today && (v.today.state === "open" || v.today.state === "playing") && <button className="gm-cta gp-cta" onClick={() => openDoor(v.today)}>
        <span>{TYPES[v.today.type].icon}</span><span><small>{v.kind === "advent" ? "Door" : "Day"} {v.today.day} is open</small><b>{TYPES[v.today.type].name}</b></span><span className="btn gold">{v.today.state === "playing" ? "Carry on" : "Play"}</span>
      </button>}
      {v.today && v.today.state === "played" && <button className="gp-done" onClick={() => openDoor(v.today)}>
        <span aria-hidden="true">✅</span><span><b>{v.kind === "advent" ? "Door" : "Day"} {v.today.day} done: {v.today.score} points</b><small>Answers and everyone’s scores tomorrow</small></span><span aria-hidden="true">›</span>
      </button>}
      <div className="gm-mine gp-mine">
        <div><b>{me.total}</b><span>your points</span></div>
        <div><b>{me.rank ? `#${me.rank}` : "–"}</b><span>of {v.board.length || 0} playing</span></div>
        <div className="gp-streak">{me.freezes > 0 && <i className="gp-frz" title={`${me.freezes} streak ${me.freezes === 1 ? "freeze" : "freezes"} left. A missed day uses one instead of breaking your streak; every 7 days played earns one back.`}>🧊 {me.freezes}</i>}<b>{me.streak ? `🔥 ${me.streak}` : "0"}</b><span>{v.kind === "weekly" ? "week" : "day"} streak{me.best > me.streak ? `, best ${me.best}` : ""}</span></div>
      </div>
      {frozen.size > 0 && <p className="gm-freeze">🧊 A streak freeze saved your streak on {[...frozen].map(d => (v.kind === "advent" ? "door " : "day ") + d).join(", ")}. {me.freezes} left.</p>}
      {v.today && !v.cancelled && <FamilyToday v={v} reload={reload} />}
      <section className={"gm-doors" + (v.kind === "advent" ? " advent" : "")} aria-label="Days">
        {v.days.map(x => {
          const t = TYPES[x.type];
          const label = x.state === "played" ? `${x.score} pts` : x.state === "open" || x.state === "playing" ? "Open" : x.state === "missed" ? (frozen.has(x.day) ? "Frozen" : "Missed") : x.date === todayIn(v.tz) ? `Today, ${hourLabel(v.openHour)}` : dayLabel(x.date);
          return <button key={x.day} className={`gm-door d-${x.state}${x.day === v.rounds && v.kind === "advent" ? " last" : ""}${x.date === todayIn(v.tz) ? " is-today" : ""}`} disabled={x.state === "locked" || v.cancelled && x.state !== "played"}
            onClick={() => openDoor(x)} aria-label={`Day ${x.day}, ${dayLabel(x.date)}: ${x.state === "locked" ? "not open yet" : x.state === "played" ? `played, ${x.score} points` : x.state === "missed" ? "missed" : `${t.name}, open now`}`}>
            <span className="gd-n">{x.day}</span>
            <span className="gd-i" aria-hidden="true">{x.state === "locked" ? "🎁" : x.state === "missed" ? (frozen.has(x.day) ? "🧊" : "❄️") : t.icon}</span>
            <span className="gd-l">{label}</span>
          </button>;
        })}
      </section>
      <p className="hint center">Doors open at {hourLabel(v.openHour)} ({tzLabel(v.tz)}) and close at midnight. {v.tzLocked ? "Your time zone is set from your first play." : ""}</p>
    </>
  );
}

// Who in the group has played today, the group's streak ("family", "team" or "group" by type), and a Nudge for anyone who hasn't (once you've played).
function FamilyToday({ v, reload }) {
  const [sent, setSent] = useState({});
  const [msg, setMsg] = useState(null);
  const f = v.family || {};
  const w = crowd(v.group && v.group.kind);
  const iPlayed = v.today && v.today.state === "played";
  const waiting = v.board.filter(b => !b.isMe && !b.playedToday);
  const done = v.board.filter(b => b.playedToday);
  if (!v.board.length) return null;
  async function nudge(b) {
    setMsg(null);
    try {
      const r = await api(`/api/games/${v.id}`, { body: { action: "nudge", userId: b.id, tz: myTz() } });
      setSent({ ...sent, [b.id]: true });
      setMsg({ text: r.delivered ? `Nudged ${b.name.split(" ")[0]} 👋` : `Nudge saved. ${b.name.split(" ")[0]} hasn’t turned on notifications, so tell them in the chat too.` });
    } catch (e) { setMsg({ text: e.message, err: true }); }
  }
  return (
    <section className="card gm-family">
      <div className="row between">
        <h2 style={{ margin: 0 }}>The {w} today</h2>
        {f.regulars >= 2 && f.streak > 0 && <span className="gm-fam-streak" title={`Days in a row on which at least ${f.need} of you played`}>{v.group && v.group.kind === "family" ? "👨‍👩‍👧" : "🤝"} {f.streak} {f.streak === 1 ? "day" : "days"} together</span>}
      </div>
      <p className="hint" style={{ margin: ".3rem 0 .6rem" }}>{f.regulars >= 2 ? (f.today >= f.need ? `${f.today} played today, so the ${w} streak ${f.streak > 1 ? "keeps going" : "is on"} 🎉` : `${f.need - f.today} more ${f.need - f.today === 1 ? "player" : "players"} today ${f.streak > 0 ? "keeps" : "starts"} the ${w} streak.`) : `Play together to start a ${w} streak.`}</p>
      <ul className="gm-fam">
        {done.map(b => <li key={b.id} className="done"><span>✅</span><b>{b.isMe ? "You" : b.name.split(" ")[0]}</b></li>)}
        {waiting.map(b => <li key={b.id}><span>⏳</span><b>{b.name.split(" ")[0]}</b>
          {iPlayed && <button className="btn sm" disabled={sent[b.id]} onClick={() => nudge(b)}>{sent[b.id] ? "Nudged" : "Nudge"}</button>}</li>)}
      </ul>
      {!iPlayed && waiting.length > 0 && <p className="hint" style={{ margin: ".5rem 0 0" }}>Play today’s game to nudge the others.</p>}
      <Msg m={msg} />
    </section>
  );
}

function Board({ v }) {
  if (!v.board.length) return <section className="card center"><h2>No scores yet</h2><p className="muted">Play today’s game to get on the board.</p></section>;
  return (
    <section className="card">
      <h2>Leaderboard</h2>
      <ol className="gm-board">
        {v.board.map(b => <li key={b.id} className={b.isMe ? "me" : ""}>
          <span className="gb-rank">{PLACE_ICON[b.rank] || b.rank}</span>
          <span className="gb-name"><b>{b.name}{b.isMe ? " (you)" : ""}</b><small>{b.played} played{b.streak > 1 ? `, 🔥 ${b.streak}` : ""}</small>
            {b.badges.length > 0 && <span className="gb-badges">{b.badges.map(x => <span key={x.k} title={x.label}>{x.icon} {x.label}</span>)}</span>}</span>
          <span className="gb-pts">{b.total}</span>
        </li>)}
      </ol>
      <p className="hint">Badges: 👑 won a day, 🔥 played 3+ days in a row, 🧠 a perfect answer score, 🎄 played every day.</p>
    </section>
  );
}

function Prizes({ v, reload }) {
  const [msg, setMsg] = useState(null);
  const act = async body => { try { await api(`/api/games/${v.id}`, { body }); await reload(); } catch (e) { setMsg({ text: e.message, err: true }); throw e; } };
  return (
    <section className="card">
      <h2>Prizes</h2>
      <p className="hint" style={{ marginTop: 0 }}>Everyone plays for badges and bragging rights.{v.prizes.length ? " The organizers have added real prizes too:" : ""}</p>
      <PrizeList prizes={v.prizes} onRemove={v.amOrganizer ? p => act({ action: "removePrize", prizeId: p.id }).catch(() => {}) : null}
        onHide={v.amOrganizer ? (p, h) => act({ action: "prizeHide", prizeId: p.id, ...h }).catch(() => {}) : null} />
      {v.amOrganizer && <><h3 style={{ marginTop: "1.2rem" }}>Add a prize</h3><PrizeAdder onAdd={p => act({ action: "addPrize", ...p })} /></>}
      <Msg m={msg} />
    </section>
  );
}

function Settings({ v, slug, reload }) {
  const [name, setName] = useState(v.name);
  const [lineup, setLineup] = useState(v.lineup || []);
  const [editing, setEditing] = useState(false);
  const [members, setMembers] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api(`/api/groups/${slug}`).then(r => setMembers(r.members)).catch(() => {}); }, [slug]);
  const act = async (body, ok) => { setBusy(true); setMsg(null); try { const r = await api(`/api/games/${v.id}`, { body }); await reload(); if (ok) setMsg({ text: ok }); return r; } catch (e) { setMsg({ text: e.message, err: true }); } finally { setBusy(false); } };
  async function suggest() { try { const r = await api(`/api/groups/${slug}/games`, { body: { action: "suggest", rounds: v.rounds } }); setLineup(lineup.map((t, i) => (v.lockedDays.includes(i + 1) ? t : r.lineup[i]))); } catch {} }
  const orgIds = v.organizers.map(o => String(o.id));
  return (
    <>
      {/* Name and line-up: read-only until Edit; nothing changes until Save. */}
      {!editing ? <section className="card">
        <div className="ve-head"><h2>Settings</h2>
          <button className="btn sm" onClick={() => { setName(v.name); setLineup(v.lineup || []); setMsg(null); setEditing(true); }}>Edit</button></div>
        <dl className="ve-list"><div><dt>Name</dt><dd>{v.name}</dd></div></dl>
        <h3 style={{ marginTop: "1rem" }}>Line-up</h3>
        <ol className="gm-lineup">{(v.lineup || []).map((t, i) => <li key={i} className={v.lockedDays.includes(i + 1) ? "fixed" : ""}>
          <span className="gl-day"><b>Day {i + 1}</b>{v.days[i] ? <small>{dayLabel(v.days[i].date)}</small> : null}</span>
          <span>{TYPES[t] ? `${TYPES[t].icon} ${TYPES[t].name}` : t}</span>
        </li>)}</ol>
        <Msg m={msg} />
      </section> : <section className="card ve-editing">
        <h2>Edit settings</h2>
        <p className="hint" style={{ marginTop: 0 }}>Nothing changes until you save.</p>
        <label htmlFor="gs-name">Name</label>
        <input id="gs-name" maxLength={60} value={name} onChange={e => setName(e.target.value)} />
        <h3 style={{ marginTop: "1.2rem" }}>Line-up</h3>
        <LineupEditor lineup={lineup} dates={v.days.map(x => x.date)} fixed={v.lockedDays} onChange={setLineup} onSuggest={suggest} busy={busy} />
        <p className="hint">Days that have already opened stay as they are.</p>
        <div className="ve-actions">
          <button className="btn red" disabled={busy || !name.trim()} onClick={async () => {
            let ok = true;
            if (name.trim() !== v.name) ok = !!(await act({ action: "update", name }));
            if (ok && JSON.stringify(lineup) !== JSON.stringify(v.lineup || [])) ok = !!(await act({ action: "lineup", lineup }));
            if (ok) { setEditing(false); setMsg({ text: "Saved." }); }
          }}>{busy ? "Saving…" : "Save"}</button>
          <button className="btn" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
        </div>
        <Msg m={msg} />
      </section>}
      <section className="card">
        <h2>Organizers</h2>
        <ul className="gm-orgs">{v.organizers.map(o => <li key={o.id}><span>{o.name}{o.lead ? " (started it)" : ""}</span>{!o.lead && <Confirm className="linkbtn" ask={`Remove ${o.name} as an organizer?`} yes="Remove" onConfirm={() => act({ action: "removeOrganizer", userId: o.id }, `${o.name} is no longer an organizer.`)}>Remove</Confirm>}</li>)}</ul>
        <div className="gm-chips">{members.filter(m => !orgIds.includes(String(m.id))).map(m => <Confirm key={m.id} className="" danger={false} ask={`Make ${m.name} an organizer of this game?`} yes="Yes" onConfirm={() => act({ action: "addOrganizer", userId: m.id }, `${m.name} can now help run this game.`)}>+ {m.name}</Confirm>)}</div>
      </section>
      {!v.cancelled && !v.over && <section className="card">
        <h2>Cancel this game</h2>
        <p className="hint">Nobody can play after this. Scores so far are kept.</p>
        <Confirm ask="Cancel the game for everyone?" yes="Cancel game" onConfirm={() => act({ action: "cancel" }, "Cancelled.")}>Cancel game</Confirm>
      </section>}
    </>
  );
}

// A past day: your result, and the answers from the next day.
function DayView({ id, day, onClose, v, slug }) {
  useBackClose(true, onClose);
  const [r, setR] = useState(null);
  useEffect(() => { api(`/api/games/${id}?tz=${encodeURIComponent(myTz())}&day=${day}`).then(x => setR(x.round)).catch(() => {}); }, [id, day]);
  useEffect(() => { const k = e => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const t = r && TYPES[r.type];
  return (
    <div className="gm-play-wrap" role="dialog" aria-modal="true" aria-label={`Day ${day}`} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="gm-play">
        <header className="gm-play-top"><div><span className="gm-day-pill">Day {day}{r ? `, ${dayLabel(r.date)}` : ""}</span><h2>{t ? `${t.icon} ${t.name}` : "…"}</h2></div><button className="gm-x" onClick={onClose} aria-label="Close">×</button></header>
        {r && <>
          {r.result ? <p className="gm-line">You scored <b>{r.result.total}</b> ({r.result.base} + {r.result.bonus} speed bonus).</p> : <p className="muted">You missed this day.</p>}
          {r.result && v && <ScoreShare game={v.name} kind={v.kind} day={day} type={r.type} result={r.result} streak={0} url={typeof window !== "undefined" ? `${window.location.origin}/g/${slug}/game/${id}` : ""} />}
          {r.revealed && r.answer ? <Answers r={r} /> : <p className="hint">Answers are revealed the next day, once this day’s game has closed.</p>}
          {r.scores && r.scores.length > 0 && <><h3>Scores that day</h3><ol className="gm-board compact">{r.scores.map((s, i) => <li key={i} className={s.isMe ? "me" : ""}><span className="gb-rank">{PLACE_ICON[i + 1] || i + 1}</span><span className="gb-name"><b>{s.name}</b></span><span className="gb-pts">{s.total}</span></li>)}</ol></>}
        </>}
      </div>
    </div>
  );
}

function Answers({ r }) {
  const a = r.answer, p = r.public || {}, mine = r.result && r.result.right;
  if (r.type === "trivia") return <ol className="gm-ans">{p.questions.map((q, i) => <li key={i}><span>{q.q}</span><b>{q.options[a.key[i]]}</b>{mine && <em>{mine[i] ? "✓" : "✗"}</em>}</li>)}</ol>;
  if (r.type === "odd") return <ol className="gm-ans">{p.sets.map((s, i) => <li key={i}><span>{s.join(", ")}</span><b>{s[a.key[i]]}</b><small>{a.why && a.why[i]}</small>{mine && <em>{mine[i] ? "✓" : "✗"}</em>}</li>)}</ol>;
  if (r.type === "anagram") return <ol className="gm-ans">{p.scrambled.map((s, i) => <li key={i}><span>{s}</span><b>{a.words[i].toUpperCase()}</b>{mine && <em>{mine[i] ? "✓" : "✗"}</em>}</li>)}</ol>;
  if (r.type === "word") return <p className="gm-line">The word was <b className="gm-big">{a.word.toUpperCase()}</b></p>;
  if (r.type === "number") return <p className="gm-line">Target {a.target}. One way: <b>{a.example.replace(/\*/g, "×").replace(/\//g, "÷")}</b></p>;
  if (r.type === "sudoku") return <div className="gs-grid small" aria-label="Solution">{a.sol.flatMap((row, i) => row.map((n, j) => <span key={`${i}${j}`} className={(p.givens && p.givens[i][j] ? "given " : "") + (j === 2 ? "br " : "") + (i % 2 === 1 && i < 5 ? "bb" : "")}>{n}</span>))}</div>;
  return null;
}
