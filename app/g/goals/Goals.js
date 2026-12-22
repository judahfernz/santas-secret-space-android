"use client";
// New Year goals board (22 Dec 2026, Judah). See lib/goals.js for the rules and dates.
import { useEffect, useState, useCallback } from "react";
import { api, Confetti } from "../../components/ui";
import { Icon } from "../../components/icons";
import "./goals.css";

const ORDER = ["on_track", "struggling", "done"];

export default function Goals({ slug }) {
  const [d, setD] = useState(null), [err, setErr] = useState(""), [toast, setToast] = useState("");
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [editing, setEditing] = useState(null), [party, setParty] = useState(false);
  const load = useCallback(async () => {
    try { const r = await api(`/api/groups/${slug}/goals`); setD(r); setErr(""); if (r.recap) setParty(true); }
    catch (e) { setErr(e.message); }
  }, [slug]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); }, [toast]);
  async function post(body, done) {
    try { const r = await api(`/api/groups/${slug}/goals`, { body }); await load(); if (done) setToast(done); return r; }
    catch (e) { setToast(e.message); return null; }
  }
  async function add(e) {
    e.preventDefault(); if (!text.trim()) return;
    setBusy(true); const ok = await post({ action: "add", text }, "Goal set. The family can cheer you on now."); setBusy(false);
    if (ok) setText("");
  }

  if (err) return <section className="card center"><p>{err}</p><a className="btn" href={`/g/${slug}`}>Back to the group</a></section>;
  if (!d) return <section className="card center"><p className="muted"><span className="ld-xmas">Fetching the goals…</span></p></section>;
  const me = d.people.find(p => p.mine), mine = me ? me.goals : [];
  const others = d.people.filter(p => !p.mine);
  const open = mine.filter(g => g.state !== "done").length;

  return (
    <div className="gl">
      <Confetti show={party} />
      <a className="gl-back" href={`/g/${slug}`}><Icon name="back" size={18} />{d.group.name}</a>

      <header className="gl-hero">
        <span className="gl-year" aria-hidden="true">{d.year}</span>
        <h2>Goals for {d.year}</h2>
        <p>{d.canEdit ? `Set up to ${d.per} goals for the year. Everyone in ${d.group.name} sees them and can cheer you on. You’ll get a nudge to check in on 1 April, 1 July and 1 October.`
          : `Check in whenever you like. The next nudges come on 1 April, 1 July and 1 October, and on New Year’s Eve you’ll all see how the year went.`}</p>
      </header>

      {d.recap && <section className="card gl-recap">
        <h2>How {d.recap.year} went</h2>
        <p className="gl-big"><b>{d.recap.done}</b> of {d.recap.total} goals done</p>
        <ul className="gl-tally">{d.recap.people.map(p => <li key={p.name}><span>{p.name}</span><b>{p.done} of {p.all}</b></li>)}</ul>
        {d.recap.allDone.length > 0 && <p>Did every one: <b>{d.recap.allDone.join(", ")}</b> 🎉</p>}
      </section>}

      {d.checkin && open > 0 && <section className="card gl-checkin" role="status">
        <Icon name="flag" size={20} /><div><b>{d.checkin.label} check-in</b><span>Mark each of your goals below: on track, struggling or done.</span></div>
      </section>}

      <section className="card">
        <h2>Your goals</h2>
        {mine.length === 0 && !d.canAdd && <p className="hint">You didn’t set any goals this year. Goals open again on 29 December.</p>}
        <ul className="gl-list">{mine.map(g => <li key={g.id} className={"gl-goal" + (g.state === "done" ? " done" : "")}>
          {editing === g.id
            ? <EditGoal g={g} max={d.max} onCancel={() => setEditing(null)} onSave={async t => { if (await post({ action: "edit", id: g.id, text: t }, "Goal updated")) setEditing(null); }} />
            : <>
              <div className="gl-row"><p className="gl-text">{g.text}</p>
                {d.canEdit && <button className="ic-btn on-light" onClick={() => setEditing(g.id)} aria-label="Reword this goal" title="Reword"><Icon name="edit" /></button>}
                <button className="ic-btn on-light" onClick={() => post({ action: "remove", id: g.id }, "Goal taken off")} aria-label="Take this goal off" title="Take off"><Icon name="delete" /></button></div>
              <div className="gl-states" role="radiogroup" aria-label="How is it going?">
                {ORDER.map(k => <button key={k} type="button" role="radio" aria-checked={g.state === k} className={"gl-st " + k + (g.state === k ? " on" : "")}
                  onClick={async () => { const next = g.state === k ? null : k; const r = await post({ action: "state", id: g.id, state: next }); if (r && next === "done") { setParty(false); setTimeout(() => setParty(true), 30); setToast("Done! Well played."); } }}>
                  {g.state === k && <Icon name="check" size={14} />}{d.states[k]}</button>)}
              </div>
              {g.cheers > 0 && <small className="gl-cheers"><Icon name="party" size={14} />{g.cheers} {g.cheers === 1 ? "cheer" : "cheers"}</small>}
            </>}
        </li>)}</ul>
        {d.canAdd && <form className="gl-form" onSubmit={add}>
          <label htmlFor="gl-new">{mine.length ? "Another goal" : "Your first goal"}</label>
          <textarea id="gl-new" className="field" rows={2} maxLength={d.max} value={text} onChange={e => setText(e.target.value)} placeholder="Learn to swim, call Grandma every Sunday, read 12 books…" />
          <span className="hint">{d.max - text.length} letters left · {d.per - mine.length} of {d.per} left</span>
          <button className="btn red wide" disabled={busy || !text.trim()}>{busy ? "Setting…" : "Set this goal"}</button>
        </form>}
        <p className="hint gl-private">Want to keep one to yourself? Put it in the <a href={`/g/${slug}/wishes`}>wishes jar</a> as “A goal for me”. It stays sealed until New Year’s Eve.</p>
      </section>

      <section className="card">
        <h2>The family’s goals</h2>
        {others.length === 0 && <p className="hint">{d.canAdd ? "Nobody else has set one yet. Yours could be the first they see." : "Nobody else set goals this year."}</p>}
        <ul className="gl-people">{others.map(p => <li key={p.userId}>
          <h3>{p.name}</h3>
          <ul className="gl-list">{p.goals.map(g => <li key={g.id} className={"gl-goal" + (g.state === "done" ? " done" : "")}>
            <div className="gl-row"><p className="gl-text">{g.text}</p>
              {g.state && <span className={"gl-tag " + g.state}>{g.state === "done" && <Icon name="check" size={13} />}{d.states[g.state]}</span>}</div>
            <button type="button" className={"gl-cheer" + (g.cheered ? " on" : "")} aria-pressed={g.cheered} onClick={() => post({ action: "cheer", id: g.id }, g.cheered ? "" : `You cheered ${p.name} on`)}>
              <Icon name="party" size={16} />{g.cheered ? "Cheered" : "Cheer"}{g.cheers > 0 && <span className="gl-n">{g.cheers}</span>}</button>
          </li>)}</ul>
        </li>)}</ul>
      </section>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function EditGoal({ g, max, onCancel, onSave }) {
  const [t, setT] = useState(g.text);
  return <form className="gl-form" onSubmit={e => { e.preventDefault(); if (t.trim()) onSave(t); }}>
    <label htmlFor={`gl-e-${g.id}`}>Reword your goal</label>
    <textarea id={`gl-e-${g.id}`} className="field" rows={2} maxLength={max} value={t} onChange={e => setT(e.target.value)} autoFocus />
    <div className="gl-actions"><button type="button" className="btn" onClick={onCancel}>Cancel</button><button className="btn red" disabled={!t.trim()}>Save</button></div>
  </form>;
}
