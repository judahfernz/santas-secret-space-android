"use client";
// Time capsule and wishes jar (21 Dec 2026, Judah). One screen for each; both are sealed boxes the whole group opens
// together later. Until then you see how full it is and your own things only. See lib/keepsakes.js.
import { useEffect, useState, useCallback } from "react";
import { api, Confetti } from "../../components/ui";
import { Icon } from "../../components/icons";
import { CameraSheet, VideoBubble, canRecordVideo } from "../../components/Media";
import { Jar, Chest, FlipClock } from "./Art";
import "./keepsakes.css";

const shortDate = s => new Date(s + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const fmt = s => new Date(s + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
const daysTo = s => Math.max(0, Math.ceil((Date.parse(s + "T00:00:00") - Date.now()) / 864e5));
const TEXT = {
  capsule: { name: "Time capsule", art: "🎁", verb: "Seal it in", empty: "Nothing inside yet. Be the first.",
    intro: "Write a letter, record a short video or add a photo for the family. Nobody can open it, not even the organizers, until the day it opens for everyone.",
    write: "A message for the family", ph: "What happened this year that you want to remember? What do you hope for next Christmas?" },
  wishes: { name: "Wishes jar", art: "✨", verb: "Drop it in the jar", empty: "The jar is empty. Drop in the first wish.",
    intro: "Wish something for yourself, for someone here, or for the whole family, or keep a private goal for the year. The jar opens on New Year’s Eve, so you can all see which wishes came true.",
    write: "Your wish", ph: "This year I hope…" }
};
const FOR = [["self", "For me"], ["goal", "A goal for me"], ["someone", "For someone"], ["family", "For the family"]];

export default function Keepsakes({ slug, kind }) {
  const T = TEXT[kind], other = kind === "capsule" ? "wishes" : "capsule";
  const [d, setD] = useState(null), [err, setErr] = useState(""), [toast, setToast] = useState(""), [party, setParty] = useState(false), [drop, setDrop] = useState(0);
  const load = useCallback(async () => {
    try { const r = await api(`/api/groups/${slug}/keepsakes?kind=${kind}`); setD(r); setErr("");
      if (r.current && r.current.open || r.past.some(b => b.open && Date.now() - Date.parse(b.openOn) < 3 * 864e5)) setParty(true); }
    catch (e) { setErr(e.message); }
  }, [slug, kind]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); }, [toast]);
  async function post(body, done) {
    try {
      await api(`/api/groups/${slug}/keepsakes`, { body: { kind, ...body } }); await load();
      // A new entry: scroll up to the jar or the capsule and watch it go in, then say so.
      if (body.action === "add") { window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => setDrop(x => x + 1), 350); setTimeout(() => setToast(done), 1700); }
      else setToast(done);
      return true;
    }
    catch (e) { setToast(e.message); return false; }
  }

  if (err) return <section className="card center"><p>{err}</p><a className="btn" href={`/g/${slug}`}>Back to the group</a></section>;
  if (!d) return <section className="card center"><p className="muted"><span className="ld-xmas">Opening the lid…</span></p></section>;
  const c = d.current, opened = [c, ...d.past].filter(b => b && b.open), sealed = [c, ...d.past].filter(b => b && !b.open);
  const halfway = kind === "wishes" && c && !c.open && c.closed && new Date().getMonth() >= 5;

  return (
    <div className="ks">
      <Confetti show={party} />
      <a className="ks-back" href={`/g/${slug}`}><Icon name="back" size={18} />{d.group.name}</a>

      {opened.map(b => <Opened key={b.id} b={b} kind={kind} T={T} />)}

      {c && !c.open && <section className={"ks-hero " + kind}>
        <div className="ks-snow" aria-hidden="true" />
        {kind === "wishes"
          ? <Jar count={c.count} drop={drop} sealed={c.closed} label={`${c.season + 1}`} />
          : <Chest count={c.count} drop={drop} sealed={c.closed} title={`Christmas ${c.season}`} sub={`opens ${shortDate(c.openOn)}`} />}
        <h2>{c.closed ? (kind === "wishes" ? "The jar is sealed" : "Locked until it opens") : `${c.count} ${c.count === 1 ? (kind === "wishes" ? "wish" : "thing") : (kind === "wishes" ? "wishes" : "things")} inside`}</h2>
        <p>{c.closed ? <>{c.count} from {c.people} {c.people === 1 ? "person" : "people"}. Nobody can look inside until <b>{fmt(c.openOn)}</b>.</>
          : <>From {c.people} {c.people === 1 ? "person" : "people"}. Add until <b>{fmt(c.closeOn)}</b>; it opens for everyone on <b>{fmt(c.openOn)}</b>.</>}</p>
        <FlipClock to={c.openOn} label={kind === "wishes" ? "The jar opens in" : "The capsule opens in"} />
      </section>}

      {c && !c.open && !c.closed && <AddForm kind={kind} T={T} slug={slug} mine={c.entries.length} limit={d.limits.per} max={d.limits.max} post={post} setToast={setToast} />}

      {sealed.map(b => b.entries.length > 0 && <section key={b.id} className="card ks-mine">
        <h2>{halfway && b === c ? "Halfway check: your wishes" : "What you put in"}</h2>
        <p className="hint">{halfway && b === c ? "Only you can see these until the jar opens. How are they going?" : "Only you can see these until it opens."}</p>
        <ul className="ks-list">{b.entries.map(e => <Entry key={e.id} e={e} kind={kind} onRemove={() => post({ action: "remove", id: e.id }, "Taken out")} />)}</ul>
      </section>)}

      {c && !c.open && !c.closed && c.count === 0 && <p className="ks-empty">{T.empty}</p>}

      <section className="card ks-how">
        <h2>How it works</h2>
        <p>{T.intro}</p>
        {d.admin && sealed[0] && <MoveOpening box={sealed[0]} post={post} />}
      </section>

      <a className="ks-other glass" href={`/g/${slug}/${other}`}>
        <span className="ks-oart" aria-hidden="true">{TEXT[other].art}</span>
        <span><b>{TEXT[other].name}</b><small>{other === "capsule" ? "Messages and videos for next Christmas" : "Hopes for the year ahead"}</small></span>
        <Icon name="chevron" size={20} />
      </a>
      {toast && <div className="ks-toast"><span className="toast" role="status"><Icon name="check" size={18} />{toast}</span></div>}
    </div>
  );
}

function AddForm({ kind, T, slug, mine, limit, max, post, setToast }) {
  const [text, setText] = useState(""), [forK, setForK] = useState("self"), [about, setAbout] = useState(""), [named, setNamed] = useState(true);
  const [busy, setBusy] = useState(false), [cam, setCam] = useState(false), [canCam, setCanCam] = useState(false);
  useEffect(() => { setCanCam(canRecordVideo()); }, []);
  const full = mine >= limit;
  async function add(e) {
    e && e.preventDefault(); if (!text.trim()) return;
    setBusy(true);
    const ok = await post({ action: "add", text, for: forK, about, named }, kind === "wishes" ? "Your wish is in the jar" : "Sealed in the capsule");
    setBusy(false); if (ok) { setText(""); setAbout(""); }
  }
  if (full) return <section className="card"><p className="hint" style={{ margin: 0 }}>You’ve added {limit}, the most each person can. Take one out to add another.</p></section>;
  return <section className="card ks-add">
    <form onSubmit={add} className="ks-form">
      {kind === "wishes" && <div className="ks-for" role="radiogroup" aria-label="Who is the wish for?">{FOR.map(([k, l]) =>
        <button type="button" key={k} role="radio" aria-checked={forK === k} className={"pl-kind" + (forK === k ? " on" : "")} onClick={() => setForK(k)}>{l}</button>)}</div>}
      {kind === "wishes" && forK === "someone" && <div className="field-wrap"><label htmlFor="ks-about">Who for</label><input id="ks-about" className="field" value={about} onChange={e => setAbout(e.target.value)} maxLength={60} placeholder="Their name" /></div>}
      <div className="field-wrap"><label htmlFor="ks-text">{kind === "wishes" && forK === "goal" ? "Your goal" : T.write}</label>
        <textarea id="ks-text" className="field" rows={kind === "capsule" ? 5 : 3} value={text} onChange={e => setText(e.target.value)} maxLength={max} placeholder={kind === "wishes" && forK === "goal" ? "Something you want to do this year, just for you" : T.ph} />
        <span className="hint">{max - text.length} letters left</span></div>
      {kind === "wishes" && <label className="ks-named"><input type="checkbox" checked={named} onChange={e => setNamed(e.target.checked)} /> Show my name when the jar opens</label>}
      <button className="btn red wide" disabled={busy || !text.trim()}>{busy ? "Adding…" : T.verb}</button>
      {kind === "capsule" && canCam && <button type="button" className="btn wide ks-cam" onClick={() => setCam(true)}><Icon name="video" size={18} />Record a video or add a photo</button>}
    </form>
    {cam && <CameraSheet slug={slug} purpose="capsule" title="For the time capsule" allowPhoto caption
      onSent={async m => { const ok = await post({ action: "add", media: m.id, text: m.caption || "" }, "Sealed in the capsule"); if (!ok) throw new Error("Couldn’t seal that. Try again."); }}
      onClose={() => setCam(false)} />}
  </section>;
}

function Entry({ e, kind, onRemove, open }) {
  return <li className="ks-entry">
    {e.media && (e.kind === "photo" ? <img className="ks-photo" src={`/api/media/${e.media}`} alt={`Photo from ${e.by}`} loading="lazy" /> : <VideoBubble id={e.media} secs={e.secs} />)}
    <div className="ks-body">
      {kind === "wishes" && <span className="chip quiet">{e.for === "goal" ? (open ? (e.by === "You" ? "Your goal" : e.by === "Someone" ? "A goal" : `${e.by}’s goal`) : "A goal for me") : e.for === "family" ? "For the family" : e.for === "someone" ? `For ${e.about || "someone"}` : open ? `For ${e.by === "You" ? "you" : e.by === "Someone" ? "themselves" : e.by}` : "For me"}</span>}
      {e.text && <p>{e.text}</p>}
      {open && <small className="ks-by">{e.by === "You" ? "From you" : e.by === "Someone" ? "No name on this one" : `From ${e.by}`}</small>}
    </div>
    {onRemove && <button className="ic-btn on-light" onClick={onRemove} aria-label="Take this out" title="Take this out"><Icon name="delete" /></button>}
  </li>;
}

function Opened({ b, kind, T }) {
  return <section className={"card ks-open " + kind}>
    <div className={"ks-hero open " + kind}><div className="ks-snow" aria-hidden="true" />
      {kind === "wishes" ? <Jar count={b.count} open label={`${b.season + 1}`} /> : <Chest count={b.count} open title={`Christmas ${b.season}`} sub="opened" />}</div>
    <div className="ks-oh"><div>
      <h2>{kind === "capsule" ? `Christmas ${b.season}, opened` : `Wishes for ${b.season + 1}`}</h2>
      <small>Opened {fmt(b.openOn)} · {b.count} {b.count === 1 ? "thing" : "things"} from {b.people} {b.people === 1 ? "person" : "people"}</small></div></div>
    {b.entries.length ? <ul className="ks-list">{b.entries.map(e => <Entry key={e.id} e={e} kind={kind} open />)}</ul> : <p className="muted">Nobody put anything in this one.</p>}
  </section>;
}

function MoveOpening({ box, post }) {
  const [to, setTo] = useState(""), [show, setShow] = useState(false);
  if (!show) return <button className="linkbtn" onClick={() => setShow(true)}>Admins: open it later</button>;
  return <form className="ks-move" onSubmit={async e => { e.preventDefault(); if (await post({ action: "move", box: box.id, to }, "Opening day moved")) setShow(false); }}>
    <div className="field-wrap"><label htmlFor="ks-to">New opening day</label><input id="ks-to" type="date" className="field" min={box.openOn} value={to} onChange={e => setTo(e.target.value)} required /></div>
    <p className="hint">It can only move later, never earlier, so nobody can open it early.</p>
    <div className="row" style={{ gap: 8 }}><button type="button" className="btn" onClick={() => setShow(false)}>Cancel</button><button className="btn red">Move it</button></div>
  </form>;
}
