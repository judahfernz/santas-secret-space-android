"use client";
// 25 Dec 2026 (Judah): help each other out. Suggest a missing birthday or anniversary; secret gift ideas the person
// never sees; and chip-ins, where someone puts a gift forward and others tap "I'm in". See lib/suggest.js.
import { useEffect, useState } from "react";
import { api, Msg } from "../../components/ui";

const first = n => String(n || "").trim().split(/\s+/)[0] || "them";
const call = (slug, b) => api(`/api/groups/${slug}/suggest`, { body: b });

// A date picker that opens with a button: "Suggest their birthday".
function DateForm({ label, onSave, onCancel }) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function save(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { await onSave(v); } catch (x) { setMsg({ text: x.message, err: true }); } finally { setBusy(false); }
  }
  return <form className="sg-date" onSubmit={save}>
    <label><span>{label}</span><input type="date" value={v} onChange={e => setV(e.target.value)} required /></label>
    <p className="hint">Not sure of the year? Any year is fine: only the day and month are shown.</p>
    <div className="row"><button className="btn sm red" disabled={busy || !v}>Suggest it</button><button type="button" className="btn sm" onClick={onCancel}>Cancel</button></div>
    <Msg m={msg} />
  </form>;
}

// On someone's profile: suggest their birthday, or their anniversary with the person they're married to.
export function DateHelp({ d, n, spouses = [], reload }) {
  const [open, setOpen] = useState(null);   // "birthday" or a spouse key
  const [done, setDone] = useState("");
  const slug = d.group.slug;
  const meKey = "u:" + d.me.id;
  const couples = (d.extra && d.extra.couples) || [];
  const annFor = k => (couples.find(c => (c.a === n.key && c.b === k) || (c.b === n.key && c.a === k)) || {}).anniversary;
  const needBirthday = !n.isMe && !n.birthday;
  const needAnn = spouses.filter(s => s.member && n.member && !annFor(s.key) && s.key !== meKey && n.key !== meKey);
  if (!needBirthday && !needAnn.length && !done) return null;
  return <div className="sg-help">
    {done && <p className="sg-done" role="status">✓ {done}</p>}
    {needBirthday && open !== "birthday" && <button className="sg-ask" onClick={() => setOpen("birthday")}>🎂 Know {first(n.name)}’s birthday? <b>Suggest it</b></button>}
    {open === "birthday" && <DateForm label={`${first(n.name)}’s birthday`} onCancel={() => setOpen(null)}
      onSave={async date => { await call(slug, { action: "date", kind: "birthday", subject: n.key, date }); setOpen(null); setDone(n.member ? `Suggested. ${first(n.name)} gets asked to confirm it.` : "Suggested. The people who look after them can confirm it."); reload(); }} />}
    {needAnn.map(s => open === s.key
      ? <DateForm key={s.key} label={`${first(n.name)} & ${first(s.name)}’s anniversary`} onCancel={() => setOpen(null)}
          onSave={async date => { await call(slug, { action: "date", kind: "anniversary", subject: n.key, partner: s.key, date }); setOpen(null); setDone("Suggested. They both get asked to confirm it."); reload(); }} />
      : <button key={s.key} className="sg-ask" onClick={() => setOpen(s.key)}>💍 Know {first(n.name)} & {first(s.name)}’s anniversary? <b>Suggest it</b></button>)}
  </div>;
}

// For me: "Asha suggested your birthday is 12 Mar. Right?" On Home and in My profile.
export function DateAsks({ d, reload }) {
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const asks = d.dateAsks || [];
  if (!asks.length) return msg ? <Msg m={msg} /> : null;
  async function answer(a, ok) {
    setBusy(a.id); setMsg(null);
    try { await call(d.group.slug, { action: "dateDecide", id: a.id, ok }); setMsg({ text: ok ? "Saved. Thank you!" : "Got it. Add the right date in your profile." }); reload(); }
    catch (x) { setMsg({ text: x.message, err: true }); } finally { setBusy(null); }
  }
  return <section className="card sg-asks" aria-label="Dates to confirm">
    {asks.map(a => <div key={a.id} className="sg-askrow">
      <p><span aria-hidden="true">{a.kind === "birthday" ? "🎂" : "💍"}</span> <b>{a.by}</b> suggested your {a.kind} is <b>{a.text}</b>. Is that right?</p>
      <div className="row">
        <button className="btn sm red" disabled={busy === a.id} onClick={() => answer(a, true)}>Yes, save it</button>
        <button className="btn sm" disabled={busy === a.id} onClick={() => answer(a, false)}>Not right</button>
      </div>
    </div>)}
    <Msg m={msg} />
  </section>;
}

// Hidden gift ideas and chip-ins for someone. The person never sees this section, or anything in it.
export function HiddenIdeas({ d, n, wishes = [] }) {
  const slug = d.group.slug;
  const [ideas, setIdeas] = useState(null);
  const [form, setForm] = useState(null);   // null, "idea" or "chip"
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const nm = first(n.name);
  useEffect(() => { if (!n.isMe) api(`/api/groups/${slug}/suggest?subject=${encodeURIComponent(n.key)}`).then(r => setIdeas(r.ideas)).catch(e => setMsg({ text: e.message, err: true })); }, [slug, n.key]);
  if (n.isMe) return null;
  async function act(b) {
    setBusy(true); setMsg(null);
    try { const r = await call(slug, { ...b, subject: n.key }); if (r.ideas) setIdeas(r.ideas); return true; }
    catch (x) { setMsg({ text: x.message, err: true }); return false; } finally { setBusy(false); }
  }
  const chips = (ideas || []).filter(i => i.together && i.status !== "cancelled");
  const plain = (ideas || []).filter(i => !i.together);
  return <section className="sg-box" aria-labelledby={"sg-h-" + n.key}>
    <h3 className="g-sub" id={"sg-h-" + n.key}>🤫 Ideas and chip-ins for {nm}</h3>
    <p className="hint" style={{ marginTop: 0 }}>{nm} never sees this. Everyone else in the group does.</p>
    {chips.length > 0 && <ul className="sg-list">{chips.map(i => <ChipIn key={i.id} i={i} nm={nm} busy={busy} act={act} />)}</ul>}
    {plain.length > 0 && <ul className="sg-list">{plain.map(i => <Idea key={i.id} i={i} busy={busy} act={act} />)}</ul>}
    {ideas && !ideas.length && !form && <p className="muted" style={{ margin: ".2rem 0 .6rem" }}>No ideas yet. Heard {nm} mention something? Add it, or ask others to go in on a bigger gift with you.</p>}
    {form ? <IdeaForm kind={form} nm={nm} wishes={wishes} onCancel={() => setForm(null)} onSave={async b => { if (await act({ action: "idea", ...b })) setForm(null); }} busy={busy} />
      : <div className="row sg-actions">
        <button className="btn sm" onClick={() => setForm("idea")}>💡 Suggest a gift</button>
        <button className="btn sm" onClick={() => setForm("chip")}>🤝 Start a chip-in</button>
      </div>}
    <Msg m={msg} />
  </section>;
}

function Link({ i }) { return i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer">{i.title}</a> : <span>{i.title}</span>; }

function Idea({ i, busy, act }) {
  return <li className={"sg-item" + (i.claim ? " taken" : "")}>
    <div className="sg-main"><b><Link i={i} /></b>{i.price && <span className="sg-price">{i.price}</span>}
      {i.note && <small>{i.note}</small>}<small className="muted">Idea from {i.by}</small></div>
    <div className="sg-side">
      {!i.claim && <button className="btn sm" disabled={busy} onClick={() => act({ action: "reserve", id: i.id })}>Reserve</button>}
      {i.claim && !i.claim.mine && <span className="sg-tag">{i.status === "bought" ? "Bought" : "Reserved"} by {i.claim.by}</span>}
      {i.claim && i.claim.mine && <>
        <span className="sg-tag mine">{i.status === "bought" ? "You bought it" : "You reserved it"}</span>
        {i.status !== "bought" && <button className="linkbtn" disabled={busy} onClick={() => act({ action: "bought", id: i.id })}>Mark bought</button>}
        <button className="linkbtn" disabled={busy} onClick={() => act({ action: "release", id: i.id })}>Undo</button>
      </>}
      {!i.claim && i.mine && <button className="linkbtn" disabled={busy} onClick={() => act({ action: "together", id: i.id })}>Ask others to chip in</button>}
      {i.mine && !i.claim && <button className="linkbtn" disabled={busy} onClick={() => act({ action: "ideaRemove", id: i.id })}>Remove</button>}
    </div>
  </li>;
}

function ChipIn({ i, nm, busy, act }) {
  const open = i.status === "idea";
  return <li className={"sg-item sg-chip" + (open ? "" : " decided")}>
    <div className="sg-main">
      <b>🤝 <Link i={i} /></b>{i.price && <span className="sg-price">{i.price}</span>}
      {i.note && <small>{i.note}</small>}
      <small className="muted">{i.by === "you" ? "You started this" : `${i.by} started this`}{i.fromWish ? `, from ${nm}’s wishlist` : ""}</small>
      <p className="sg-who"><b>{i.count} {i.count === 1 ? "person" : "people"} in</b>{i.maxPeople ? ` (up to ${i.maxPeople})` : ""}: {i.people.join(", ")}
        {i.share && <span className="sg-each"> · about {i.share} each</span>}</p>
      {!open && <p className="sg-on">{i.status === "bought" ? "✓ Bought" : "✓ It’s on: they’re getting it"}</p>}
    </div>
    <div className="sg-side">
      {open && !i.joined && <button className="btn sm red" disabled={busy || i.full} onClick={() => act({ action: "join", id: i.id })}>{i.full ? "Full" : "I’m in"}</button>}
      {open && i.joined && !i.mine && <><span className="sg-tag mine">You’re in</span><button className="linkbtn" disabled={busy} onClick={() => act({ action: "leave", id: i.id })}>Leave</button></>}
      {open && i.mine && <><button className="btn sm" disabled={busy} onClick={() => act({ action: "go", id: i.id })}>Go ahead with {i.count}</button>
        <button className="linkbtn" disabled={busy} onClick={() => act({ action: "cancel", id: i.id })}>Call it off</button></>}
      {!open && i.mine && i.status !== "bought" && <button className="linkbtn" disabled={busy} onClick={() => act({ action: "chipBought", id: i.id })}>Mark bought</button>}
    </div>
  </li>;
}

function IdeaForm({ kind, nm, wishes, onSave, onCancel, busy }) {
  const [f, setF] = useState({ title: "", url: "", price: "", note: "", wishId: "", maxPeople: "" });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const chip = kind === "chip";
  const fromWish = chip && f.wishId;
  return <form className="sg-form" onSubmit={e => { e.preventDefault(); onSave({ ...f, together: chip, maxPeople: f.maxPeople ? Number(f.maxPeople) : null }); }}>
    <h4>{chip ? `Start a chip-in for ${nm}` : `Suggest a gift for ${nm}`}</h4>
    {chip && wishes.length > 0 && <label><span>From {nm}’s wishlist (optional)</span>
      <select value={f.wishId} onChange={set("wishId")}><option value="">Something else</option>{wishes.filter(w => !w.claim).map(w => <option key={w.id} value={w.id}>{w.title || "A wish"}{w.price ? ` (${w.price})` : ""}</option>)}</select></label>}
    {!fromWish && <>
      <label><span>The gift</span><input maxLength={200} value={f.title} onChange={set("title")} placeholder="e.g. A good pair of walking boots" required /></label>
      <label><span>Link (optional)</span><input type="url" maxLength={1000} value={f.url} onChange={set("url")} placeholder="https://" /></label>
      <label><span>Price (optional)</span><input maxLength={40} value={f.price} onChange={set("price")} placeholder="e.g. 6,000" /></label>
    </>}
    <label><span>Note (optional)</span><input maxLength={300} value={f.note} onChange={set("note")} placeholder={chip ? "e.g. Let’s decide by Friday" : "e.g. Size M, she loves green"} /></label>
    {chip && <label><span>How many people at most? (optional)</span><input type="number" min={2} max={50} value={f.maxPeople} onChange={set("maxPeople")} placeholder="No limit" /></label>}
    {chip && <p className="hint">You’re in it straight away. Everyone else (not {nm}) gets asked to join, and you decide when to go ahead.</p>}
    <div className="row"><button className="btn sm red" disabled={busy || (!fromWish && !f.title.trim())}>{chip ? "Ask everyone" : "Add the idea"}</button><button type="button" className="btn sm" onClick={onCancel}>Cancel</button></div>
  </form>;
}
