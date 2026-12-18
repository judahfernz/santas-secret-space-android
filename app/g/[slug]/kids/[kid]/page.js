"use client";
// One helper's workshop (14 Dec 2026): their reindeer friend, today's job, the Nice List card, presents to open,
// real-life missions for the grown-ups to tick, every game to replay for fun, the sticker book, and (behind a
// grown-up check) the settings: presents for each card, everyday missions, the profile and who looks after them.
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, Msg, TopBar, useSession, SignInForm, Footer, Confirm } from "../../../../components/ui";
import Scene from "../../../../components/Scene";
import { myTz } from "../../../games/common";
import { Wayfinder, GroupTabLinks, groupHref } from "../../../GroupNav";
import { SHELVES, shelfOf, KID_GAMES, gameById, FACES, BANDS, REWARD_IDEAS, MISSION_IDEAS, stickerOf, cardSize, LEVELS } from "@/lib/kidgames";
import KidPlayer from "../../../kids/KidPlayer";
import { StarCard, Buddy, Present, FacePicker, useGate } from "../../../kids/KidsUI";
import "../../../groups.css";
import "../../../games/games.css";
import "../../../games/game-card.css";
import "../../../kids/kids.css";

const levelFor = (count, band) => band === "big" ? Math.min(3, 1 + Math.floor((count || 0) / 3)) : 1;

export default function KidHome() {
  const { slug, kid: kidId } = useParams();
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [play, setPlay] = useState(null);
  const [msg, setMsg] = useState(null);
  const [grown, setGrown] = useState(false);
  const [guard, gate] = useGate();
  const load = useCallback(() => api(`/api/groups/${slug}/kids?kid=${kidId}&tz=${encodeURIComponent(myTz())}`).then(r => { setD(r); setErr(null); }).catch(e => setErr(e.message)), [slug, kidId]);
  useEffect(() => { if (session && session.signedIn) load(); }, [session, load]);
  useEffect(() => { if (d && d.kid.carer && /[?&]new=1/.test(window.location.search)) setGrown(true); }, [d]);
  const act = async (body) => { const r = await api(`/api/groups/${slug}/kids`, { body: { kid: kidId, tz: myTz(), ...body } }); if (r.kid) setD(x => ({ ...x, kid: r.kid })); return r; };
  const k = d && d.kid;
  const tg = k && gameById(k.today.game);
  const onPlayed = useCallback(async gameId => { const r = await api(`/api/groups/${slug}/kids`, { body: { kid: kidId, action: "play", game: gameId, tz: myTz() } }); if (r.kid) setD(x => ({ ...x, kid: r.kid })); return r; }, [slug, kidId]);
  const close = useCallback(() => setPlay(null), []);
  // ?play=<game> opens a game straight away (links from the games list and for testing; 18 Dec 2026).
  useEffect(() => { if (!k) return; const g = new URLSearchParams(window.location.search).get("play"); if (g && gameById(g)) setPlay({ id: g, level: 1, today: g === k.today.game }); }, [!!k]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="g-inner kg">
      <TopBar session={session} minimal />
      {session && session.signedIn && <Wayfinder crumbs={[{ label: d ? d.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Little Helpers", href: `/g/${slug}/kids` }, { label: k ? k.name : "Helper" }]} />}
      <Scene compact slim>
        <h1>{k ? k.name : "Little Helper"}</h1>
        {k && <p className="lede">{k.level} · ⭐ {k.total} {k.total === 1 ? "star" : "stars"}{k.streak > 1 ? ` · 🔥 ${k.streak} days in a row` : ""}</p>}
      </Scene>
      <main className="page kg-main">
        {!session && <section className="card center"><p className="muted">Opening the workshop…</p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/kids/${kidId}`} title="Sign in to open the workshop" autoFocus /></section>}
        {err && <section className="card"><h2>Can't open this workshop</h2><p>{err}</p><a className="btn red" href={`/g/${slug}/kids`}>Back to Little Helpers</a></section>}
        {k && <>
          <section className="card kg-me">
            <Buddy level={k.level} done={k.card.done} face={k.face} />
            <div>
              <small className="kg-me-k">Reindeer friend</small>
              <p className="kg-lv"><b>{k.level}</b></p>
              {k.card.done < LEVELS.length - 1 && <p className="kg-next">Fill this card to become <b>{k.nextLevel}</b></p>}
              <p className="kg-stats"><span>{k.band === "little" ? "Little Elf games" : "Workshop Helper games"}</span>{k.streak > 0 && <span>🔥 {k.streak} {k.streak === 1 ? "day" : "days"} in a row</span>}</p>
            </div>
          </section>

          {k.ready.length > 0 && <section className="card gm-card gc-live is-open kg-present-card"><Present key={k.ready[0].card} ready={k.ready[0]} kidName={k.name} onOpen={async card => { const r = await act({ action: "unwrap", card }); return r; }} /></section>}

          <section className={"card gm-card gc-live kg-today" + (k.today.played ? " done" : " is-open")}>
            <div className="gc-top">
              <span className={"gc-status " + (k.today.played ? "s-done" : "s-live")}>{k.today.played ? "Done ✓" : "Today"}</span>
              <span className="muted">Today's job for {k.name}</span>
            </div>
            <div className="gc-door-row">
              <span className="gc-door kg-door-icon" aria-hidden="true">{tg.icon}</span>
              <span className="gc-door-text"><b>{tg.name}</b><span>Practises {tg.habit.toLowerCase()}</span></span>
            </div>
            <button type="button" className={"btn wide gc-play" + (k.today.played ? "" : " red")} onClick={() => setPlay({ id: tg.id, level: k.today.level, today: true })} data-track="kids-play-today">
              {k.today.played ? "Play again for fun" : "Play for ⭐⭐⭐"}
            </button>
          </section>

          <StarCard card={k.card} name={k.name} />

          <section className="card kg-missions">
            <h2>Do it for real</h2>
            {!k.missions.length && <p className="muted">After today's game, its real-life mission shows up here. {k.carer ? "Add everyday missions under Grown-ups." : ""}</p>}
            <ul>{k.missions.map(m => <li key={m.key} className={m.done ? "done" : ""}>
              <span className="kg-m-text"><small>{m.from}</small>{m.text}</span>
              {m.done ? <span className="kg-m-ok">✓ +{m.stars} ⭐</span>
                : k.carer ? <button type="button" className="btn gold sm" onClick={() => guard(`Did ${k.name} really do it?`, async () => { try { await act({ action: "mission", key: m.key }); setMsg({ text: `Ho ho ho! Well done, ${k.name}! +${m.stars} stars.` }); } catch (e) { setMsg({ text: e.message, err: true }); } })}>We did it! +{m.stars}</button>
                : <span className="kg-m-ask">A grown-up of {k.name}'s can tick this</span>}
            </li>)}</ul>
            <Msg m={msg} />
          </section>

          <section className="kg-more">
            <h3 className="gm-sub">Play for fun</h3>
            {SHELVES.map(([key, label, icon]) => { const list = KID_GAMES.filter(g => g.bands.includes(k.band) && shelfOf(g) === key); return list.length ? <div key={key} className="kg-shelf">
              <h4><span aria-hidden="true">{icon}</span> {label} <small>{list.length}</small></h4>
              <ul className="kg-games">{list.map(g => <li key={g.id}>
              <button type="button" className={"kg-game" + (g.id === tg.id ? " today" : "")} onClick={() => setPlay({ id: g.id, level: levelFor(k.counts[g.id], k.band), today: g.id === tg.id })}>
                <span aria-hidden="true">{g.icon}</span><b>{g.name}</b><small>{g.id === tg.id ? "Today's job" : k.counts[g.id] ? `Played ${k.counts[g.id]}×${k.band === "big" ? ` · level ${levelFor(k.counts[g.id], k.band)}` : ""}` : "New!"}</small>
              </button></li>)}</ul></div> : null; })}
          </section>

          <section className="card kg-stickers">
            <h2>Sticker book</h2>
            {k.stickers.length ? <ul>{k.stickers.map(s => { const st = stickerOf(s); return <li key={s} title={st.name}><span aria-hidden="true">{st.icon}</span><small>{st.name}</small></li>; })}</ul>
              : <p className="muted">Play a game for the first time to win its sticker.</p>}
            {k.opened.length > 0 && <><h3>Presents opened</h3><ul className="kg-opened">{k.opened.map(o => <li key={o.card}>🎁 Card {o.card}: {o.text || "a surprise"}</li>)}</ul></>}
          </section>

          {k.carer && <section className="kg-grown">
            {!grown ? <button type="button" className="btn ghost-light" onClick={() => guard("Open the grown-ups' settings", () => setGrown(true))}>🔒 Grown-ups</button>
              : <GrownUps k={k} d={d} slug={slug} act={act} onDeleted={() => { window.location.href = `/g/${slug}/kids`; }} onClose={() => setGrown(false)} />}
          </section>}
        </>}
      </main>
      <Footer />
      {session && session.signedIn && <GroupTabLinks slug={slug} />}
      {play && k && <KidPlayer kid={k} gameId={play.id} level={play.level} isToday={play.today} onClose={close} onPlayed={onPlayed} />}
      {gate}
    </div>
  );
}

function GrownUps({ k, d, slug, act, onDeleted, onClose }) {
  const [msg, setMsg] = useState(null);
  const run = async (body, ok) => { setMsg(null); try { await act(body); if (ok) setMsg({ text: ok }); } catch (e) { setMsg({ text: e.message, err: true }); } };
  const cards = Array.from({ length: 5 }, (_, i) => k.card.card + i);
  const queued = Object.fromEntries(k.queue.map(q => [q.card, q]));
  return (
    <div className="card kg-panel">
      <div className="kg-panel-head"><h2>Grown-ups</h2><button type="button" className="btn sm ghost" onClick={onClose}>Close</button></div>

      <h3>Presents on the Nice List cards</h3>
      <p className="hint">{k.name} is on card {k.card.card} ({k.card.have}/{k.card.size} stars). Choose what each full card unwraps. A card with nothing chosen opens as "Santa is still choosing".</p>
      <ul className="kg-rw">{cards.map(c => <RewardRow key={c} card={c} size={cardSize(c)} q={queued[c]} current={c === k.card.card} run={run} />)}</ul>

      <h3>Everyday missions</h3>
      <p className="hint">These show on {k.name}'s page every day next to the game's mission. Each is worth 2 stars when you tap "We did it".</p>
      <ul className="kg-routine">{k.routine.map(r => <li key={r.id}><span>{r.text}</span><button type="button" className="btn sm ghost" onClick={() => run({ action: "routine-remove", id: r.id })}>Remove</button></li>)}</ul>
      <AddMission run={run} />

      <h3>{k.name}'s profile</h3>
      <Profile k={k} run={run} />

      <h3>Who looks after {k.name}</h3>
      <p className="hint">These grown-ups can tick missions, choose presents and change settings. Anyone in the group can play with {k.name}.</p>
      <ul className="kg-carers">{k.carers.map(c => <li key={c.id}><span>{c.name}</span>{k.carers.length > 1 && <button type="button" className="btn sm ghost" onClick={() => run({ action: "carer-remove", user: c.id })}>Remove</button>}</li>)}</ul>
      <AddCarer k={k} members={d.members || []} run={run} />

      <Msg m={msg} />
      <div className="kg-danger">
        <Confirm ask={`Remove ${k.name} and their stars from the kids' corner?`} yes="Yes, remove" className="btn sm ghost" onConfirm={async () => { await act({ action: "delete" }); onDeleted(); }}>Remove {k.name}</Confirm>
      </div>
    </div>
  );
}

function RewardRow({ card, size, q, current, run }) {
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(q ? q.text : "");
  const [url, setUrl] = useState(q ? q.url : "");
  useEffect(() => { setText(q ? q.text : ""); setUrl(q ? q.url : ""); }, [q]);
  return (
    <li className={current ? "now" : ""}>
      <div className="kg-rw-head"><b>Card {card}</b><small>{size} stars{current ? " · now" : ""}</small>
        {!edit && <span className="kg-rw-what">{q ? <>🎁 {q.text}</> : <i>Not chosen yet</i>}</span>}
        {!edit && <button type="button" className="btn sm" onClick={() => setEdit(true)}>{q ? "Change" : "Choose"}</button>}
      </div>
      {edit && <div className="kg-rw-edit">
        <div className="kg-ideas">{REWARD_IDEAS.map(i => <button type="button" key={i} className={text === i ? "on" : ""} onClick={() => setText(i)}>{i}</button>)}</div>
        <input value={text} maxLength={120} onChange={e => setText(e.target.value)} placeholder="Or write your own: new crayons" aria-label={`Present for card ${card}`} />
        <input value={url} maxLength={500} onChange={e => setUrl(e.target.value)} placeholder="Shop link (optional)" aria-label="Shop link" inputMode="url" />
        <div className="kg-row">
          {q && <button type="button" className="btn sm ghost" onClick={() => { run({ action: "reward-remove", card }); setEdit(false); }}>Clear</button>}
          <button type="button" className="btn sm ghost" onClick={() => setEdit(false)}>Cancel</button>
          <button type="button" className="btn sm red" disabled={!text.trim()} onClick={() => { run({ action: "reward-set", card, text, url }, "Saved. It stays a surprise until the card is full."); setEdit(false); }}>Save</button>
        </div>
      </div>}
    </li>
  );
}

function AddMission({ run }) {
  const [t, setT] = useState("");
  return (
    <div className="kg-addm">
      <div className="kg-ideas">{MISSION_IDEAS.map(i => <button type="button" key={i} onClick={() => setT(i)} className={t === i ? "on" : ""}>{i}</button>)}</div>
      <div className="kg-row"><input value={t} maxLength={80} onChange={e => setT(e.target.value)} placeholder="Or write your own" aria-label="Everyday mission" />
        <button type="button" className="btn sm red" disabled={!t.trim()} onClick={() => { run({ action: "routine-add", text: t }, "Added."); setT(""); }}>Add</button></div>
    </div>
  );
}

function Profile({ k, run }) {
  const [name, setName] = useState(k.name);
  const [face, setFace] = useState(k.face);
  const [birth, setBirth] = useState(k.birth || "");
  const [band, setBand] = useState(k.bandSet ? k.band : "auto");
  const [hidden, setHidden] = useState(k.hidden);
  return (
    <div className="kg-profile">
      <label htmlFor="kp-n">Name</label><input id="kp-n" value={name} maxLength={24} onChange={e => setName(e.target.value)} />
      <label htmlFor="kp-b">Birth month</label><input id="kp-b" type="month" value={birth} onChange={e => setBirth(e.target.value)} />
      <label>Games</label>
      <div className="kg-seg">{[["auto", "By age"], ["little", BANDS.little], ["big", BANDS.big]].map(([v, l]) => <button type="button" key={v} className={band === v ? "on" : ""} onClick={() => setBand(v)}>{l}</button>)}</div>
      <label>Friend</label><FacePicker value={face} onChange={setFace} />
      <label className="check"><input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)} /> Only {k.name}'s grown-ups can see {k.name} in this group</label>
      <button type="button" className="btn red" onClick={() => run({ action: "update", name, face, birth, band, hidden }, "Saved.")}>Save</button>
    </div>
  );
}

function AddCarer({ k, members, run }) {
  const ids = new Set(k.carers.map(c => String(c.id)));
  const others = members.filter(m => !ids.has(String(m.id)));
  const [u, setU] = useState("");
  if (!others.length) return null;
  return (
    <div className="kg-row">
      <select value={u} onChange={e => setU(e.target.value)} aria-label="Add a grown-up"><option value="">Add a grown-up from the group…</option>{others.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      <button type="button" className="btn sm" disabled={!u} onClick={() => { run({ action: "carer-add", user: u }, "Added."); setU(""); }}>Add</button>
    </div>
  );
}
