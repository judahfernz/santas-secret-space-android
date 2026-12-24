"use client";
import { useEffect, useRef, useState } from "react";
import { api, Msg, Confirm } from "../../components/ui";
import { TodayGame } from "../games/TodayGame";
import SpinBanner from "../games/SpinBanner";
import LiveNow from "../games/LiveNow";
import { myTz } from "../games/common";
import { crowd } from "@/lib/kindwords";
import "./daily.css";

const first = n => String(n || "").trim().split(/\s+/)[0] || "";
const dayWord = n => n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
const fmt = iso => new Date(iso + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

// The Today card at the top of a group's Home: today's game, the question of the day (or the weekly family story),
// who added wishes this week, what's coming up, the next occasion and "on this day" memories.
export default function Today({ d, onOpen, cel }) {
  const [t, setT] = useState(null);
  const [err, setErr] = useState(null);
  const [panel, setPanel] = useState(null);   // "occasions" or "stories"
  const ref = useRef(null);
  const slug = d.group.slug;
  const load = () => api(`/api/groups/${slug}/daily?tz=${encodeURIComponent(myTz())}`).then(x => { setT(x); setErr(null); }).catch(e => setErr(e.message));
  useEffect(() => { load(); }, [slug]);
  useEffect(() => { if (t && typeof window !== "undefined" && window.location.hash === "#today" && ref.current) ref.current.scrollIntoView({ behavior: "smooth", block: "start" }); }, [!!t]);
  const week = (cel || []).filter(c => c.days <= 7);
  const occ = t && t.nextOccasion;
  return (
    <>
    {/* Live games above everything (9 Dec 2026), then today's game, the Daily Spin, then everything else. */}
    <LiveNow slug={slug} results={false} hunt={false} />
    <div className="td-first"><TodayGame slug={slug} /></div>
    <SpinBanner slug={slug} top />
    <section className="today" id="today" ref={ref}>
      <div className="today-head">
        <h2>Today</h2>
        {t && <span className="muted">{new Date(t.day + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</span>}
      </div>
      {err && <p className="msg err">{err}</p>}
      {!t && !err && <div className="card td-q"><p className="muted" style={{ margin: 0 }}>Loading today…</p></div>}
      {t && t.question && <Question t={t} kind={d.group.kind} slug={slug} setT={setT} onStories={() => setPanel(panel === "stories" ? null : "stories")} storyOpen={panel === "stories"} />}
      {panel === "stories" && <StoryBook slug={slug} onClose={() => setPanel(null)} />}

      {t && <div className="td-strip">
        {/* 9 Dec 2026: birthdays and anniversaries are listed once, in Coming up, not as chips here too. */}
        {occ && <button className="td-chip occ" onClick={() => setPanel(panel === "occasions" ? null : "occasions")}>
          <span aria-hidden="true">{occ.emoji}</span>
          <span><b>{occ.name}</b><small>{occ.next.days === 0 ? "Today! 🎉" : `${dayWord(occ.next.days)}, ${fmt(occ.next.date)}`}</small></span>
        </button>}
        {t.recentWishes.map(w => <button key={w.id} className="td-chip wish" onClick={() => onOpen("u:" + w.id)}>
          <span aria-hidden="true">🎁</span>
          <span><b>{first(w.name)}</b><small>{w.n} new {w.n === 1 ? "wish" : "wishes"}</small></span>
        </button>)}
        <button className="td-chip add" onClick={() => setPanel(panel === "occasions" ? null : "occasions")}>
          <span aria-hidden="true">🗓️</span>
          <span><b>Occasions</b><small>{t.occasions.length ? `${t.occasions.length} marked` : t.admin ? "Pick what you celebrate" : "None marked yet"}</small></span>
        </button>
      </div>}
      {panel === "occasions" && <Occasions d={d} slug={slug} onClose={() => { setPanel(null); load(); }} />}

      {t && t.memories.length > 0 && <div className="card td-mem">
        <h3>📸 On this day</h3>
        {t.memories.map((m, i) => <div key={i} className="td-mem-row">
          <small>{m.year}</small>
          <p><b>{m.text}</b></p>
          {m.answers.map(a => <p key={a.id} className="td-mem-a"><b>{first(a.who)}:</b> {a.body}</p>)}
          {m.slug && <a href={`/c/${m.slug}`}>See the reveal</a>}
        </div>)}
      </div>}
    </section>
    </>
  );
}

// Question of the day: answer to see everyone's answers. On the weekly story day (family groups), you can also
// answer for a relative you look after, such as a grandparent who isn't on the app.
function Question({ t, kind, slug, setT, onStories, storyOpen }) {
  const q = t.question;
  const story = q.kind === "story";
  const [text, setText] = useState("");
  const [forId, setForId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [editing, setEditing] = useState(false);
  const [writing, setWriting] = useState(false);   // stories open their form on request, so Home stays short
  const mineSelf = q.answers.find(a => a.isMe);
  async function send(e) {
    e && e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api(`/api/groups/${slug}/daily`, { body: { action: "answer", questionId: q.id, body: text, personId: forId || undefined, long: story, tz: myTz() } });
      setT(x => ({ ...x, ...r })); setText(""); setForId(""); setEditing(false); setWriting(false);
    } catch (x) { setMsg({ text: x.message, err: true }); }
    finally { setBusy(false); }
  }
  async function remove(a) {
    try { await api(`/api/groups/${slug}/daily`, { body: { action: "removeAnswer", id: a.id } }); const r = await api(`/api/groups/${slug}/daily?tz=${encodeURIComponent(myTz())}`); setT(r); }
    catch (x) { setMsg({ text: x.message, err: true }); }
  }
  const canAnswer = !q.answered || editing || (story && q.forPeople.length > 0);
  const others = q.count - (q.answered ? 1 : 0);
  return (
    <div className={"card td-q" + (story ? " story" : "")}>
      <div className="row between">
        <span className="td-tag">{story ? "📖 Family story of the week" : "💬 Question of the day"}</span>
        {story || t.storyCount > 0 ? <button className="linkbtn" onClick={onStories}>{storyOpen ? "Close story book" : `Story book${t.storyCount ? ` (${t.storyCount})` : ""}`}</button> : null}
      </div>
      <p className="td-qtext">{q.text}</p>
      {!q.answered && <p className="hint" style={{ margin: "0 0 .5rem" }}>{others > 0 ? `${others} of the ${crowd(kind)} ${others === 1 ? "has" : "have"} answered. Answer to see what they said.` : "Be the first to answer. Everyone sees the answers once they’ve answered too."}</p>}
      {canAnswer && story && !writing && !editing && <button type="button" className="btn red sm" onClick={() => setWriting(true)}>{q.answered ? "Add another story" : "Write yours"}</button>}
      {canAnswer && (!story || writing || editing) && <form className="td-form" onSubmit={send}>
        {story && q.forPeople.length > 0 && <select aria-label="Answering for" value={forId} onChange={e => setForId(e.target.value)}>
          <option value="">Answering for: me</option>
          {q.forPeople.map(p => <option key={p.id} value={p.id}>Answering for: {p.name}</option>)}
        </select>}
        <textarea autoFocus={writing} value={text} maxLength={story ? 1500 : 300} rows={story ? 3 : 2} onChange={e => setText(e.target.value)}
          placeholder={story ? "Share a memory. A few sentences is perfect." : mineSelf && editing ? "Change your answer" : "Your answer, in a line"} />
        <div className="row"><button className="btn red sm" disabled={busy || !text.trim()}>{busy ? "Sending…" : q.answered && !forId && !editing && story ? "Add" : "Answer"}</button>
          {(editing || writing) && <button type="button" className="btn sm" onClick={() => { setEditing(false); setWriting(false); setText(""); }}>Cancel</button>}</div>
      </form>}
      <Msg m={msg} />
      {q.answered && <ul className="td-answers">{q.answers.map(a => <li key={a.id} className={a.mine ? "mine" : ""}>
        <b>{a.isMe ? "You" : a.who}{a.by && a.personId ? <small> (written by {a.mine ? "you" : a.by})</small> : null}</b>
        <span>{a.body}</span>
        {a.mine && <span className="td-a-act">
          {a.isMe && !editing && <button className="linkbtn" onClick={() => { setEditing(true); setText(a.body); }}>Edit</button>}
          <Confirm className="linkbtn" ask="Remove this answer?" yes="Remove" onConfirm={() => remove(a)}>Remove</Confirm>
        </span>}
      </li>)}</ul>}
    </div>
  );
}

function StoryBook({ slug, onClose }) {
  const [list, setList] = useState(null);
  useEffect(() => { api(`/api/groups/${slug}/daily?view=stories&tz=${encodeURIComponent(myTz())}`).then(r => setList(r.stories)).catch(() => setList([])); }, [slug]);
  return (
    <div className="card td-book">
      <div className="row between"><h3 style={{ margin: 0 }}>📖 The family story book</h3><button className="linkbtn" onClick={onClose}>Close</button></div>
      {!list ? <p className="muted">Opening the book…</p> : !list.length ? <p className="muted">No stories yet. Every Sunday there’s a new prompt; answer for yourself or for a relative you look after.</p>
        : list.map(s => <div key={s.day} className="td-story">
          <small>{fmt(s.day)}</small><p><b>{s.text}</b></p>
          {s.answers.map(a => <blockquote key={a.id}><p>{a.body}</p><cite>{a.isMe ? "You" : a.who}{a.by && a.personId ? `, written down by ${a.mine ? "you" : a.by}` : ""}</cite></blockquote>)}
        </div>)}
    </div>
  );
}

// The celebrations this group marks. Admins pick from a list of occasions from around the world (suggestions come from
// where members live) or add their own. Dates that move each year are set for each year. A gift exchange can be started
// for any occasion coming up.
function Occasions({ d, slug, onClose }) {
  const [o, setO] = useState(null);
  const [msg, setMsg] = useState(null);
  const [more, setMore] = useState(false);
  const [custom, setCustom] = useState({ name: "", date: "", emoji: "🎉", repeat: true });
  const [dates, setDates] = useState({});
  const [busy, setBusy] = useState(false);
  const tz = myTz();
  useEffect(() => { api(`/api/groups/${slug}/daily?view=occasions&tz=${encodeURIComponent(tz)}`).then(setO).catch(e => setMsg({ text: e.message, err: true })); }, [slug]);
  async function act(body, ok) {
    setBusy(true); setMsg(null);
    try { const r = await api(`/api/groups/${slug}/daily`, { body: { ...body, tz } }); setO(r); if (ok) setMsg({ text: ok }); return true; }
    catch (e) { setMsg({ text: e.message, err: true }); return false; }
    finally { setBusy(false); }
  }
  async function exchange(x) {
    setBusy(true); setMsg(null);
    try {
      const c = await api("/api/admin/contests", { body: { name: `${x.name} ${x.next.date.slice(0, 4)} gift exchange`, exchangeOn: x.next.date, budget: (d.lastSettings && d.lastSettings.budget) || "", rules: (d.lastSettings && d.lastSettings.rules) || "" } });
      await api(`/api/groups/${slug}`, { body: { action: "addEvent", contestId: c.id } });
      // Everyone in the group was emailed "Are you in?". Open the organizer page to set the budget, draw date and rules.
      window.location.href = `/organizer/${c.id}`;
    } catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  if (!o) return <div className="card td-occ"><p className="muted" style={{ margin: 0 }}>{msg ? msg.text : "Opening the calendar…"}</p></div>;
  const admin = o.admin;
  return (
    <div className="card td-occ">
      <div className="row between"><h3 style={{ margin: 0 }}>🗓️ Occasions you celebrate</h3><button className="linkbtn" onClick={onClose}>Close</button></div>
      <p className="hint">Every group celebrates differently, wherever you live. {admin ? `Pick yours below, or add your own (${d.group.kind === "family" ? "a family day, a name day, a reunion" : d.group.kind === "company" ? "a company anniversary, a team day, an offsite" : "a reunion, a trip, a name day"}).` : "A group admin chooses these."}</p>
      {o.occasions.length ? <ul className="td-occ-list">{o.occasions.map(x => <li key={x.id}>
        <span className="td-occ-e" aria-hidden="true">{x.emoji}</span>
        <span className="td-occ-t"><b>{x.name}</b>
          <small>{x.next ? `${fmt(x.next.date)}, ${dayWord(x.next.days)}` : x.movable ? "The date moves each year. Add this year’s date." : "No date yet"}</small></span>
        {admin && x.movable && <span className="td-occ-date">
          <input type="date" aria-label={`Date of ${x.name}`} value={dates[x.id] || ""} onChange={e => setDates({ ...dates, [x.id]: e.target.value })} />
          <button className="btn sm" disabled={busy || !dates[x.id]} onClick={() => act({ action: "occasionDate", id: x.id, date: dates[x.id] }, "Date saved.")}>Save</button>
        </span>}
        {admin && x.next && x.next.days <= 60 && x.next.days >= 3 && <button className="btn gold sm" disabled={busy} onClick={() => exchange(x)}>Gift exchange</button>}
        {admin && <Confirm className="linkbtn" ask={`Stop marking ${x.name}?`} yes="Remove" onConfirm={() => act({ action: "occasionRemove", id: x.id })}>Remove</Confirm>}
      </li>)}</ul> : <p className="muted">Nothing marked yet.</p>}
      {admin && <>
        <h4>{o.basedOn && o.basedOn.length ? `Suggested for your ${crowd(d.group.kind)}` : "Popular choices"}</h4>
        <div className="td-occ-pick">{o.suggested.map(x => <button key={x.key} className="btn sm" disabled={busy} onClick={() => act({ action: "occasionAdd", key: x.key }, `${x.name} added.`)}>{x.emoji} {x.name}</button>)}</div>
        <button className="linkbtn" onClick={() => setMore(!more)}>{more ? "Fewer" : "More celebrations from around the world"}</button>
        {more && <div className="td-occ-pick">{o.more.map(x => <button key={x.key} className="btn sm" disabled={busy} onClick={() => act({ action: "occasionAdd", key: x.key }, `${x.name} added.`)}>{x.emoji} {x.name}</button>)}</div>}
        <h4>Add your own</h4>
        <form className="td-occ-custom" onSubmit={async e => { e.preventDefault(); if (await act({ action: "occasionAdd", key: "custom", ...custom }, `${custom.name} added.`)) setCustom({ name: "", date: "", emoji: "🎉", repeat: true }); }}>
          <input aria-label="Emoji" className="td-emoji" maxLength={4} value={custom.emoji} onChange={e => setCustom({ ...custom, emoji: e.target.value })} />
          <input aria-label="Name" maxLength={60} placeholder={d.group.kind === "family" ? "e.g. Family reunion" : d.group.kind === "company" ? "e.g. Team offsite" : "e.g. Annual reunion"} value={custom.name} onChange={e => setCustom({ ...custom, name: e.target.value })} />
          <input aria-label="Date" type="date" value={custom.date} onChange={e => setCustom({ ...custom, date: e.target.value })} />
          <label className="td-check"><input type="checkbox" checked={custom.repeat} onChange={e => setCustom({ ...custom, repeat: e.target.checked })} /> Every year</label>
          <button className="btn red sm" disabled={busy || !custom.name.trim() || !custom.date}>Add</button>
        </form>
      </>}
      <Msg m={msg} />
    </div>
  );
}

// Private gift ideas about someone: "remember this for Mum". Only you ever see them, and you get a reminder
// a week before their birthday.
export function GiftNotes({ subject, name }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (open && !notes) api(`/api/notes?subject=${encodeURIComponent(subject)}`).then(r => setNotes(r.notes)).catch(e => setMsg({ text: e.message, err: true })); }, [open]);
  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try { const r = await api("/api/notes", { body: { subject, body: text } }); setNotes(r.notes); setText(""); } catch (x) { setMsg({ text: x.message, err: true }); }
  }
  async function del(id) { try { const r = await api(`/api/notes?id=${id}`, { method: "DELETE" }); setNotes(r.notes); } catch (x) { setMsg({ text: x.message, err: true }); } }
  return (
    <div className="gnotes">
      <button className="gnotes-h" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">💡</span><span><b>Your gift ideas for {name}</b><small>Only you can see these. We’ll remind you a week before their birthday.</small></span><span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && <div className="gnotes-b">
        {notes && notes.length > 0 && <ul>{notes.map(n => <li key={n.id}><span>{n.body}</span><button className="linkbtn" onClick={() => del(n.id)} aria-label={`Remove ${n.body}`}>Remove</button></li>)}</ul>}
        {notes && !notes.length && <p className="hint" style={{ marginTop: 0 }}>Heard them mention something they’d love? Jot it down before you forget.</p>}
        <form onSubmit={add} className="gnotes-f">
          <input maxLength={300} value={text} onChange={e => setText(e.target.value)} placeholder={`e.g. The book ${name} mentioned at lunch`} aria-label={`New gift idea for ${name}`} />
          <button className="btn sm red" disabled={!text.trim()}>Save</button>
        </form>
        <Msg m={msg} />
      </div>}
    </div>
  );
}

// Group settings (admins): question of the day is off unless the group turns it on.
export function QotdSetting({ slug }) {
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { api(`/api/groups/${slug}/daily?tz=${encodeURIComponent(myTz())}`).then(r => setOn(!!r.qotd)).catch(() => setOn(false)); }, [slug]);
  if (on === null) return null;
  async function flip(v) {
    setBusy(true); setMsg("");
    try { const r = await api(`/api/groups/${slug}/daily`, { body: { action: "qotd", on: v } }); setOn(!!r.qotd); setMsg(r.qotd ? "Question of the day is on." : "Question of the day is off."); }
    catch (e) { setMsg(e.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="qotd-set">
      <h3 className="g-sub">Question of the day</h3>
      <p className="hint" style={{ marginTop: 0 }}>One light question a day for everyone in the group (and a story prompt on Sundays in family groups), shown on Home. Off unless you turn it on.</p>
      <label style={{ display: "flex", alignItems: "center", gap: ".6rem", margin: 0, fontWeight: 700 }}><input type="checkbox" style={{ width: "1.3rem", height: "1.3rem", margin: 0, flex: "none" }} checked={on} disabled={busy} onChange={e => flip(e.target.checked)} /> Show a question of the day</label>
      <p className="msg" role="status">{msg}</p>
    </div>
  );
}
