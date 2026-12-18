"use client";
import PushToggle from "./Push";
import { useEffect, useState } from "react";
import { api, Msg, InterestPicker } from "./ui";
import "./view-edit.css";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = iso => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${+m[2]} ${MON[+m[1] - 1]}` : ""; };
const FIELDS = ["nm", "age", "country", "bday", "ann", "likes", "dislikes", "about"];

// What your Secret Santa sees about you. Used on the profile page and the Me tabs of Secret Santas and groups.
// Shown read-only first; Edit opens the fields, Save keeps them and Cancel puts everything back.
// A link to #country, #bday or #ann (or the "ss-edit" event with a field id) opens it straight on that field.
export function ProfileForm({ profile, onSaved, compact, brief }) {
  const start = () => ({ name: "", age: "", about: "", likes: "", dislikes: "", interests: [], ...profile, age: profile?.age ?? "" });
  const [f, setF] = useState(start);
  const [saved, setSaved] = useState(start);
  const [editing, setEditing] = useState(false);
  const [focus, setFocus] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  // Birthday lives with your groups; it's saved alongside the rest of your details.
  const [bday, setBday] = useState({ date: "", saved: "", label: "" });
  // Wedding anniversary: shared with the person you're married to in a family tree.
  const [ann, setAnn] = useState({ date: "", saved: "", spouses: [], couple: null });
  // Where you live (optional): sets the currency and shops for gift ideas.
  const [ctry, setCtry] = useState({ code: "", saved: "", options: [], guess: null });
  function openAt(field) { setEditing(true); setMsg(null); setFocus(FIELDS.includes(field) ? field : "nm"); }
  useEffect(() => { api("/api/country").then(r => {
    const loc = (typeof navigator !== "undefined" && (navigator.language || "").split("-")[1] || "").toUpperCase();
    const guess = r.guess || (r.options.some(o => o.code === loc) ? loc : null);
    setCtry({ code: r.country || "", saved: r.country || "", options: r.options, guess });
    const h = location.hash.slice(1);
    if (["country", "bday", "ann"].includes(h)) openAt(h);
  }).catch(() => {}); }, []);
  useEffect(() => {
    const on = e => openAt(e.detail);
    // A #country link clicked on the same page (e.g. from "Help me build my list") only changes the hash.
    const hash = () => { const h = location.hash.slice(1); if (["country", "bday", "ann"].includes(h)) openAt(h); };
    window.addEventListener("ss-edit", on); window.addEventListener("hashchange", hash);
    return () => { window.removeEventListener("ss-edit", on); window.removeEventListener("hashchange", hash); };
  }, []);
  // Once the fields are on screen, jump to the one that was asked for.
  useEffect(() => {
    if (!editing || !focus) return;
    const t = setTimeout(() => { const el = document.getElementById(focus); if (el) { el.scrollIntoView({ block: "center" }); el.focus(); } setFocus(null); }, 60);
    return () => clearTimeout(t);
  }, [editing, focus]);
  useEffect(() => { api("/api/anniversary").then(r => setAnn({ date: r.mine ? r.mine.date : "", saved: r.mine ? r.mine.date : "", spouses: r.spouses || [], couple: r.couple })).catch(() => {}); }, []);
  useEffect(() => { api("/api/groups").then(r => { const b = r.birthday; if (b) setBday({ date: b.date || "", saved: b.date || "", label: `${b.day} ${MON[b.month - 1]}` }); }).catch(() => {}); }, []);
  async function save() {
    setBusy(true);
    try {
      await api("/api/profile", { body: f });
      if (bday.date && bday.date !== bday.saved) { await api("/api/groups", { body: { action: "birthday", date: bday.date } }); setBday({ ...bday, saved: bday.date, label: dayMonth(bday.date) }); }
      if (ctry.code !== ctry.saved) { await api("/api/country", { body: { country: ctry.code || null } }); setCtry({ ...ctry, saved: ctry.code }); }
      if (ann.date && ann.date !== ann.saved) { await api("/api/anniversary", { body: { date: ann.date } }); setAnn({ ...ann, saved: ann.date }); }
      setSaved(f); setEditing(false);
      setMsg({ text: "Saved. Your Santa will see the update. 🎄" }); onSaved && onSaved(f); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  function cancel() {
    setF(saved); setBday(b => ({ ...b, date: b.saved })); setAnn(a => ({ ...a, date: a.saved })); setCtry(c => ({ ...c, code: c.saved }));
    setEditing(false); setMsg(null);
  }

  if (!editing) {
    // Only what's filled in is listed; everything still missing goes on one short "Not added yet" line.
    const country = ctry.saved ? (ctry.options.find(o => o.code === ctry.saved) || {}).name || ctry.saved : null;
    const bdayText = bday.saved ? dayMonth(bday.saved) : bday.label;
    const annText = ann.saved ? dayMonth(ann.saved) : ann.couple ? `${ann.couple.day} ${MON[ann.couple.month - 1]}` : "";
    const all = [
      ["Name", saved.name, "nm"],
      ["Age", saved.age !== "" && saved.age != null ? String(saved.age) : "", "age"],
      ["Country", country, "country"],
      ["Birthday", bdayText, "bday"],
      ["Anniversary", annText, "ann"],
      ["Into", (saved.interests || []).length ? <ul className="chips">{saved.interests.map(t => <li key={t}>{t}</li>)}</ul> : "", "nm", "Things you’re into"],
      ["Loves", saved.likes, "likes", "Favourite things"],
      ["Avoid", saved.dislikes, "dislikes", "Please avoid"],
      ["About", saved.about, "about", "About you"]
    ];
    const rows = all.filter(r => r[1]);
    const missing = all.filter(r => !r[1]);
    // Inside a Secret Santa or group: one line instead of the full card. The full view lives on My profile.
    if (brief) return (
      <section className={"card ve-compact ve-brief" + (compact ? "" : " wrapped")}>
        <div className="ve-head">
          <div><h2>About you</h2>
            <p className="hint" style={{ margin: ".15rem 0 0" }}>{rows.length} of {all.length} added{missing.length ? `. Next: ${(missing[0][3] || missing[0][0]).toLowerCase()}.` : ". All done ✨"}</p>
            <div className="ve-meter" aria-hidden="true"><i style={{ width: Math.round(rows.length / all.length * 100) + "%" }} /></div></div>
          <button type="button" className={"btn sm" + (missing.length ? " red" : "")} onClick={() => openAt(missing.length ? missing[0][2] : "nm")}>{missing.length ? "Finish" : "Edit"}</button>
        </div>
        <Msg m={msg} />
      </section>
    );
    return (
      <section className={"card ve-compact" + (compact ? "" : " wrapped")}>
        <div className="ve-head">
          <div><h2>About you</h2><p className="hint" style={{ margin: ".15rem 0 0" }}>Your Secret Santa sees this, plus your wishlist.</p></div>
          <button type="button" className="btn sm" onClick={() => openAt("nm")}>Edit</button>
        </div>
        {rows.length > 0 && <dl className="ve-list">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        {missing.length > 0 && <p className="ve-missing"><span>Not added yet:</span> {missing.map(([k, , field, long], i) => <span key={k}>{i > 0 && ", "}<button type="button" className="ve-add" onClick={() => openAt(field)}>{long || k}</button></span>)}</p>}
        <Msg m={msg} />
      </section>
    );
  }
  return (
    <section className={"card ve-editing" + (compact ? "" : " wrapped")}>
      <h2>Edit your details</h2>
      <p className="hint" style={{ marginTop: 0 }}>Your Secret Santa sees this, plus your wishlist. Nothing changes until you save.</p>
      <div className="grid2">
        <div><label htmlFor="nm">Your name</label><input id="nm" maxLength={60} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div><label htmlFor="age">Age <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label><input id="age" type="number" min="1" max="120" value={f.age} onChange={e => setF({ ...f, age: e.target.value })} /></div>
      </div>
      {ctry.options.length > 0 && <>
        <label htmlFor="country">Country you live in <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
        <select id="country" value={ctry.code} onChange={e => setCtry({ ...ctry, code: e.target.value })}>
          <option value="">Not set (prices in Indian rupees)</option>
          {ctry.options.map(o => <option key={o.code} value={o.code}>{o.name} ({o.currency})</option>)}
        </select>
        <p className="hint" style={{ marginTop: ".3rem" }}>Gift ideas for you, and ideas you look up, use this country’s money and shops.{" "}
          {!ctry.code && ctry.guess && ctry.guess !== "IN" && <button type="button" className="linkbtn" onClick={() => setCtry({ ...ctry, code: ctry.guess })}>Use {(ctry.options.find(o => o.code === ctry.guess) || {}).name}</button>}</p>
      </>}
      <label htmlFor="bday">Birthday <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <input id="bday" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={bday.date} onChange={e => setBday({ ...bday, date: e.target.value })} />
      <p className="hint" style={{ marginTop: ".3rem" }}>{bday.label && !bday.saved ? `Saved as ${bday.label}. Pick the full date to update it. ` : ""}Others only see the day and month. Your family groups get a reminder two weeks before.</p>
      <label htmlFor="ann">Wedding anniversary <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <input id="ann" type="date" min="1940-01-01" max={new Date().toISOString().slice(0, 10)} value={ann.date} onChange={e => setAnn({ ...ann, date: e.target.value })} />
      <p className="hint" style={{ marginTop: ".3rem" }}>{ann.couple && !ann.saved ? `Already added by ${ann.spouses.join(" and ") || "your spouse"}: ${ann.couple.day} ${MON[ann.couple.month - 1]}. ` : ""}{ann.spouses.length ? `Shared with ${ann.spouses.join(" and ")}, so either of you can add it.` : "Shared with the person you’re married to once you’re linked in a family tree."} Others only see the day and month.</p>
      <label>Things you’re into</label>
      <InterestPicker value={f.interests || []} onChange={v => setF({ ...f, interests: v })} />
      <label htmlFor="likes">Favourite things</label>
      <textarea id="likes" maxLength={400} value={f.likes} onChange={e => setF({ ...f, likes: e.target.value })} placeholder="e.g. Dark chocolate, anything blue, filter coffee" />
      <label htmlFor="dislikes">Please avoid</label>
      <textarea id="dislikes" maxLength={400} value={f.dislikes} onChange={e => setF({ ...f, dislikes: e.target.value })} style={{ minHeight: "4rem" }} placeholder="e.g. Scented candles, nuts (allergic)" />
      <label htmlFor="about">A little about you <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <textarea id="about" maxLength={400} value={f.about} onChange={e => setF({ ...f, about: e.target.value })} placeholder="e.g. Weekend baker, always cold, learning the guitar" />
      <div className="ve-actions">
        <button className="btn red" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save my details"}</button>
        <button className="btn" disabled={busy} onClick={cancel}>Cancel</button>
      </div>
      <Msg m={msg} />
    </section>
  );
}

export function Notifications({ initial }) {
  const [on, setOn] = useState(initial !== false);
  const [msg, setMsg] = useState(null);
  async function toggle(v) {
    setOn(v);
    try { await api("/api/profile", { body: { notifyOnly: true, notify: v } }); setMsg({ text: v ? "Updates are on." : "Updates are off. You’ll still hear when names are drawn." }); }
    catch (e) { setOn(!v); setMsg({ text: e.message, err: true }); }
  }
  return (
    <section className="card ve-compact">
      <div className="toggle-row">
        <div><h2 style={{ marginBottom: ".15rem" }}>Updates</h2>
          <p className="hint" style={{ margin: 0 }}>Emails and notifications for wishlist changes, chat messages and gifts.</p></div>
        <label className="switch"><input type="checkbox" checked={on} onChange={e => toggle(e.target.checked)} aria-label="Email updates" /><span /></label>
      </div>
      <Msg m={msg} />
      <PushToggle brief />
    </section>
  );
}

// A section that starts folded, so Me pages stay short. Opens itself when the link points at it (#id).
export function Fold({ id, title, sub, open, children }) {
  const [isOpen, setOpen] = useState(!!open);
  useEffect(() => {
    const check = () => { if (id && location.hash.slice(1) === id) setOpen(true); };
    check(); window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [id]);
  return (
    <details id={id} className="card fold" open={isOpen} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary><span>{title}{sub && <small>{sub}</small>}</span></summary>
      <div className="fold-in">{isOpen && children}</div>
    </details>
  );
}

// The way into the organizer panel from a Me page (it replaced the gold strip at the top).
export function OrganizerLink({ href = "/organizer", sub }) {
  return (
    <section className="card ve-compact">
      <a className="me-org" href={href}><span className="mo-i" aria-hidden="true">🎅</span>
        <span className="mo-c"><b>Organizer panel</b><small>{sub || "Run your Secret Santas, people, draws and reminders."}</small></span><span aria-hidden="true">›</span></a>
    </section>
  );
}
