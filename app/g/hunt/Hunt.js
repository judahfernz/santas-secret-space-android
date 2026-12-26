"use client";
// Treasure hunt screens (24 Dec 2026, Judah). Rules: lib/hunt.js. One component, five views:
// set up (organizer, before launch) · run (organizer, live) · sign up a team · play (a team) · the end (results and reels).
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, Confetti } from "../../components/ui";
import { Icon } from "../../components/icons";
import { useBackClose } from "../../components/useBackClose";
import Reel from "./Reel";
import Scanner from "./Scanner";
import "./hunt.css";

const EMOJI = ["🦌", "⛄", "🎅", "🧝", "🐧", "🌟", "🎄", "🍪", "🔔", "🎁", "🐻‍❄️", "🦉"];
const MINUTES = [[30, "30 min"], [45, "45 min"], [60, "1 hour"], [90, "1½ hours"], [120, "2 hours"]];
const media = id => `/api/media/${id}`;

// Phone photos are big: shrink to 1600 px JPEG before uploading (the server takes up to 4 MB).
async function shrink(file) {
  if (!/^image\//.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), "image/jpeg", 0.82));
  } catch { return file; }
}
async function upload(slug, huntId, kind, file) {
  const f = await shrink(file);
  const r = await fetch(`/api/groups/${slug}/hunt/upload?hunt=${huntId}&kind=${kind}`, { method: "POST", headers: { "content-type": f.type || file.type }, body: f });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "That didn’t upload. Try again.");
  return j;
}

function Countdown({ endsAt, now0, label = "left" }) {
  const skew = useRef(now0 ? new Date(now0).getTime() - Date.now() : 0);
  const [t, setT] = useState(Date.now());
  useEffect(() => { const iv = setInterval(() => setT(Date.now()), 1000); return () => clearInterval(iv); }, []);
  const left = Math.max(0, new Date(endsAt).getTime() - (t + skew.current));
  const dd = Math.floor(left / 86400000), h = Math.floor(left / 3600000) % 24 + (dd ? 0 : 0), m = Math.floor(left / 60000) % 60, s = Math.floor(left / 1000) % 60;
  const hh = Math.floor(left / 3600000);
  const p = v => String(v).padStart(2, "0");
  return <div className={"hu-clock" + (left < 5 * 60000 ? " low" : "")} role="timer" aria-label={`${hh ? `${hh} hours ` : ""}${m} minutes ${s} seconds ${label}`}>
    {label !== "left" && <small className="hu-clock-pre">{label}</small>}
    {(hh ? [p(hh), p(m), p(s)] : [p(m), p(s)]).map((d, i) => <span key={i} className="hu-digits">{d}</span>).reduce((a, x, i) => i ? [...a, <b key={"c" + i} aria-hidden="true">:</b>, x] : [x], [])}
    {label === "left" && <small>left</small>}
  </div>;
}

export default function Hunt({ slug, id }) {
  const [d, setD] = useState(null), [err, setErr] = useState(""), [toast, setToast] = useState(""), [party, setParty] = useState(false);
  const join = typeof window !== "undefined" ? new URLSearchParams(location.search).get("join") : null;
  const [preview, setPreview] = useState(null);
  const load = useCallback(async () => {
    try { setD(await api(`/api/groups/${slug}/hunt${id ? `?id=${id}` : ""}`)); setErr(""); }
    catch (e) { setErr(e.message); }
  }, [slug, id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (join) api(`/api/groups/${slug}/hunt?join=${encodeURIComponent(join)}`).then(r => setPreview(r.preview)).catch(e => setErr(e.message)); }, [slug, join]);
  const live = d && d.hunt && d.hunt.status === "live";
  // 26 Dec 2026 (Judah): keep every phone in step. Teams waiting for the start refresh every few seconds once the planned
  // time is near (so clue 1 opens by itself the moment the organizer presses Start), everyone refreshes every 5 seconds
  // during the hunt, and straight away when they come back to the app.
  const waiting = d && d.hunt && d.hunt.status === "draft" && d.hunt.role !== "organizer";
  const near = waiting && (!d.hunt.launchAt || new Date(d.hunt.launchAt).getTime() - Date.now() < 30 * 60000);
  const every = live ? 5000 : near ? 4000 : waiting ? 30000 : 0;
  useEffect(() => { if (!every) return; const iv = setInterval(() => { if (!document.hidden) load(); }, every); return () => clearInterval(iv); }, [every, load]);
  useEffect(() => { const f = () => { if (!document.hidden) load(); }; document.addEventListener("visibilitychange", f); window.addEventListener("focus", f);
    return () => { document.removeEventListener("visibilitychange", f); window.removeEventListener("focus", f); }; }, [load]);
  // The moment it starts: a big "Go!" for teams, with clue 1 right under it.
  const [go, setGo] = useState(false); const prevStatus = useRef(null);
  useEffect(() => { const st = d && d.hunt ? d.hunt.status : null; if (prevStatus.current === "draft" && st === "live" && d.hunt.role !== "organizer") { setGo(true); setParty(false); setTimeout(() => setParty(true), 30); } prevStatus.current = st; }, [d]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3000); return () => clearTimeout(t); }, [toast]);
  // Celebrate when the team's count goes up.
  const prevDone = useRef(null);
  useEffect(() => { const n = d && d.hunt && d.hunt.team ? d.hunt.team.done : null; if (n !== null && prevDone.current !== null && n > prevDone.current) { setParty(false); setTimeout(() => setParty(true), 30); } prevDone.current = n; }, [d]);
  const post = async (body, ok) => { try { const r = await api(`/api/groups/${slug}/hunt`, { body: { id: d && d.hunt ? d.hunt.id : id, ...body } }); await load(); if (ok) setToast(ok); return r; } catch (e) { setToast(e.message); return null; } };

  if (preview && d && (!d.hunt || d.hunt.role === "none" || d.hunt.role === "member")) return <JoinPreview p={preview} slug={slug} code={join} onJoined={() => { location.href = `/g/${slug}/hunt/${preview.id}`; }} />;
  if (err && !d) return <section className="card center"><p>{err}</p>{!preview && <a className="btn" href={`/g/${slug}`}>Back to the group</a>}</section>;
  if (!d) return <section className="card center"><p className="muted"><span className="ld-xmas">Unrolling the map…</span></p></section>;
  const h = d.hunt;
  return (
    <div className="hu">
      <Confetti show={party} />
      {d.me && d.me.member !== false && <a className="hu-back" href={`/g/${slug}#games`}><Icon name="back" size={18} />{d.group.name}</a>}
      {!h ? <NewHunt slug={slug} past={d.past} onMade={nid => { location.href = `/g/${slug}/hunt/${nid}`; }} />
        : h.role === "organizer" ? (h.status === "draft" ? <Setup slug={slug} h={h} post={post} reload={load} setToast={setToast} /> : <Run slug={slug} h={h} post={post} />)
        : h.status === "over" ? <TheEnd h={h} />
        : h.role === "player" ? <Play slug={slug} h={h} post={post} reload={load} setToast={setToast} />
        : <SignUp h={h} post={post} />}
      {go && h && <GoSplash h={h} onClose={() => { setGo(false); setTimeout(() => { const el = document.getElementById("hu-clue"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Hero({ h, children, slim }) {
  const [big, setBig] = useState(false);
  return <header className={"hu-hero" + (slim ? " slim" : "")}>
    {h && h.cover ? <button type="button" className="hu-cover" onClick={() => setBig(true)} aria-label="See the hunt poster"><img src={media(h.cover)} alt="" /></button> : <span className="hu-compass" aria-hidden="true">🧭</span>}
    {big && <Poster id={h.cover} onClose={() => setBig(false)} />}
    <h2>{h ? h.name : "Treasure hunt"}</h2>
    {h && h.area && <p className="hu-area"><Icon name="pin" size={16} />{h.area}</p>}
    {children}
  </header>;
}

function Poster({ id, onClose, alt = "The hunt poster" }) {
  useBackClose(true, onClose);
  return createPortal(<div className="hu-reel-back hu-zoom" onClick={onClose} role="dialog" aria-modal="true" aria-label={alt}>
    <img className="hu-poster" src={media(id)} alt={alt} />
    <button type="button" className="hu-zoom-x" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
  </div>, document.body);
}
// A button that needs two taps (pop-up confirms don't work in some phone apps): the first tap asks, the second does it.
function TwoTap({ className = "btn", onGo, children, sure = "Tap again to confirm", disabled }) {
  const [arm, setArm] = useState(false);
  useEffect(() => { if (!arm) return; const t = setTimeout(() => setArm(false), 5000); return () => clearTimeout(t); }, [arm]);
  return <button type="button" className={className + (arm ? " hu-armed" : "")} disabled={disabled} onClick={() => { if (!arm) { setArm(true); return; } setArm(false); onGo(); }}>{arm ? sure : children}</button>;
}
const mins = (t, now0) => Math.max(0, Math.round(((now0 ? new Date(now0).getTime() : Date.now()) - new Date(t).getTime()) / 60000));
const hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
const dur = (t, now0) => { if (!t) return ""; const m = mins(t, now0); return m < 1 ? "under a minute" : hm(m); };   // "for 5 min"
const ago = (t, now0) => { if (!t) return ""; const m = mins(t, now0); return m < 1 ? "just now" : `${hm(m)} ago`; };  // "5 min ago"
// The start, on every team's phone.
function GoSplash({ h, onClose }) {
  useBackClose(true, onClose);
  const team = h.role === "player";
  return createPortal(<div className="hu-sheet-back hu-go-back" role="dialog" aria-modal="true" aria-label="The hunt has started">
    <section className="hu-go-card">
      <div className="hu-go-rocket" aria-hidden="true">🚀</div>
      <h2>{h.name} has started!</h2>
      <p>{team ? `Here’s clue 1. Read it, work out where it leads, and go! When you find the spot, take a team photo there to unlock the next clue.` : "Join a team or start one to get clue 1."}</p>
      <button type="button" className="btn red wide" onClick={onClose}>{team ? "🧭 Open clue 1" : "Join a team"}</button>
    </section>
  </div>, document.body);
}
// When it starts (a scheduled hunt) or how long is left.
function When({ h }) {
  if (h.status === "live") return <Countdown endsAt={h.endsAt} now0={h.now} />;
  if (h.status === "draft" && h.launchAt) return <>
    {new Date(h.launchAt).getTime() > Date.now() ? <Countdown endsAt={h.launchAt} now0={h.now} label="Starts in" />
      : <p className="hu-go">⏳ Starting any moment… {h.autoStart ? "" : "waiting for the go-ahead"}</p>}
    <p className="hu-when">{new Date(h.launchAt).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })} · {h.minutes} minutes on the clock</p>
  </>;
  return <p>Starting soon. Your first clue appears the moment it starts.</p>;
}
function Rules({ h, open = true }) {
  if (!h.rules) return null;
  return <details className="card hu-rules" open={open}><summary><h2>📜 Rules</h2></summary><p>{h.rules}</p></details>;
}
// Every clue as a card: found ✓, the one you're on, and the rest locked until you get there.
function ClueTiles({ total, done = 0, live }) {
  return <section className="hu-tiles" aria-label={`${total} clues, ${done} found`}>{Array.from({ length: total }, (_, i) =>
    <div key={i} className={"hu-tile" + (i < done ? " done" : live && i === done ? " now" : "")}>
      <span aria-hidden="true">{i < done ? "✅" : live && i === done ? "🧭" : "🔒"}</span><b>Clue {i + 1}</b><small>{i < done ? "Found" : live && i === done ? "Now" : "Hidden"}</small>
    </div>)}</section>;
}

// ---- Organizer: make one ----
function NewHunt({ slug, past, onMade }) {
  const [f, setF] = useState({ name: "Christmas treasure hunt", area: "", minutes: 60, clues: 5 }), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const make = async e => { e.preventDefault(); setBusy(true); setErr("");
    try { const r = await api(`/api/groups/${slug}/hunt`, { body: { action: "create", ...f } }); onMade(r.id); } catch (x) { setErr(x.message); setBusy(false); } };
  return <>
    <Hero h={null}><p>Hide clues around the house, the garden or the street. Teams race the clock to find them all, with a photo at every spot.</p></Hero>
    <form className="card hu-form" onSubmit={make}>
      <h2>Set up a hunt</h2>
      <label htmlFor="hn">Name</label><input id="hn" className="field" value={f.name} maxLength={60} onChange={e => setF({ ...f, name: e.target.value })} />
      <label htmlFor="ha">Rough area <small>(optional)</small></label><input id="ha" className="field" value={f.area} maxLength={120} placeholder="The house and back garden, not the road" onChange={e => setF({ ...f, area: e.target.value })} />
      <span className="hu-lab">How long it runs</span>
      <div className="hu-chips" role="radiogroup" aria-label="How long it runs">{MINUTES.map(([m, l]) => <button key={m} type="button" role="radio" aria-checked={f.minutes === m} className={"hu-chip" + (f.minutes === m ? " on" : "")} onClick={() => setF({ ...f, minutes: m })}>{l}</button>)}</div>
      <label htmlFor="hc">How many clues</label>
      <div className="hu-stepper"><button type="button" aria-label="Fewer clues" onClick={() => setF({ ...f, clues: Math.max(1, f.clues - 1) })}>−</button><output id="hc">{f.clues}</output><button type="button" aria-label="More clues" onClick={() => setF({ ...f, clues: Math.min(30, f.clues + 1) })}>+</button></div>
      {err && <p className="hu-err" role="alert">{err}</p>}
      <button className="btn red wide" disabled={busy}>{busy ? "Setting up…" : "Next: write the clues"}</button>
    </form>
    {past && past.length > 0 && <section className="card"><h2>Past hunts</h2><ul className="hu-past">{past.map(p => <li key={p.id}><a href={`/g/${slug}/hunt/${p.id}`}>🗺️ {p.name}<small>Results and reels</small></a></li>)}</ul></section>}
  </>;
}

function Setup({ slug, h, post, reload, setToast }) {
  const toLocal = t => { if (!t) return ""; const d = new Date(t); const o = d.getTimezoneOffset(); return new Date(d.getTime() - o * 60000).toISOString().slice(0, 16); };
  const [clues, setClues] = useState(h.clues), [busy, setBusy] = useState(false),
    [info, setInfo] = useState({ name: h.name, area: h.area || "", minutes: h.minutes, rules: h.rules || "", qr: h.qr, cover: h.cover, start: toLocal(h.launchAt), autoStart: h.autoStart });
  useEffect(() => { setClues(h.clues); }, [h.clues.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (i, k, v) => setClues(cs => cs.map((c, j) => j === i ? { ...c, [k]: v } : c));
  const save = async (extra = {}) => { setBusy(true);
    const { start, ...rest } = info;
    const r = await post({ action: "save", ...rest, launchAt: start ? new Date(start).toISOString() : null, clues, ...extra }); setBusy(false); return r; };
  const coverFile = async f => { if (!f) return; try { const r = await upload(slug, h.id, "clue", f); setInfo(i => ({ ...i, cover: r.id })); } catch (e) { setToast(e.message); } };
  const file = async (i, f) => { if (!f) return; set(i, "uploading", true);
    try { const r = await upload(slug, h.id, "clue", f); setClues(cs => cs.map((c, j) => j === i ? { ...c, media: r.id, mediaKind: f.type === "application/pdf" ? "pdf" : "image", uploading: false } : c)); }
    catch (e) { setToast(e.message); set(i, "uploading", false); } };
  const ready = clues.some(c => c.body.trim() || c.media);
  const blank = clues.filter(c => !c.body.trim() && !c.media).map(c => c.n);
  // 26 Dec 2026 (Judah): the organizer can always start right now, whatever the countdown says. No pop-up confirm
  // (some phone apps block them): the first tap asks, the second starts. Saving first is tried, but never blocks it.
  const [sure, setSure] = useState(false);
  const startNow = async () => {
    if (!sure) { setSure(true); setTimeout(() => setSure(false), 6000); return; }
    setSure(false); setBusy(true);
    try { await save(); } catch {}
    setBusy(false);
    await post({ action: "launch" }, "The hunt is on! Everyone’s been told.");
  };
  const startBtn = <button type="button" className="btn red wide hu-now" disabled={busy || !ready} onClick={startNow}>{!ready ? "Add words or a picture to a clue first" : sure ? "Tap again to start it now" : "🚀 Start the hunt now"}</button>;
  return <>
    <Hero h={h}>{h.launchAt ? <When h={h} /> : null}<div className="hu-nowbox">{startBtn}<small>Starts straight away for everyone, whatever the countdown says. The {info.minutes}-minute clock runs from your tap.{blank.length > 0 && ready ? ` Clue ${blank.join(", ")} ${blank.length === 1 ? "is" : "are"} blank and will be left out.` : ""}</small></div>{h.launchAt ? null : <p>Write each clue{h.qr ? ", then print the QR codes and hide one at each spot" : ""}. When you launch, the {h.minutes}-minute countdown starts.</p>}</Hero>
    <section className="card hu-form">
      <h2>The hunt</h2>
      <label htmlFor="sn">Name</label><input id="sn" className="field" value={info.name} maxLength={60} onChange={e => setInfo({ ...info, name: e.target.value })} />
      <label htmlFor="sa">Rough area</label><input id="sa" className="field" value={info.area} maxLength={120} placeholder="The house and back garden" onChange={e => setInfo({ ...info, area: e.target.value })} />
      <span className="hu-lab">How long it runs</span>
      <div className="hu-chips" role="radiogroup" aria-label="How long it runs">{MINUTES.map(([m, l]) => <button key={m} type="button" role="radio" aria-checked={info.minutes === m} className={"hu-chip" + (info.minutes === m ? " on" : "")} onClick={() => setInfo({ ...info, minutes: m })}>{l}</button>)}</div>
      <label htmlFor="st">Planned start <small>(optional; teams see a countdown to it)</small></label>
      <input id="st" type="datetime-local" className="field" value={info.start} onChange={e => setInfo({ ...info, start: e.target.value })} />
      {info.start && <label className="hu-switch"><input type="checkbox" checked={info.autoStart} onChange={e => setInfo({ ...info, autoStart: e.target.checked })} />
        <span><b>Start it by itself at that time</b><small>{info.autoStart ? "It starts on its own; you don’t need to be there." : "You press Start when everyone’s ready. You’ll get a reminder at that time."}</small></span></label>}
      <label htmlFor="sr">Rules <small>(teams see these before and during the hunt)</small></label>
      <textarea id="sr" className="field" rows={6} maxLength={1500} value={info.rules} onChange={e => setInfo({ ...info, rules: e.target.value })} placeholder="Stay together. Wear shoes. Don’t move other teams’ clues." />
      <span className="hu-lab">Poster <small>(optional)</small></span>
      {info.cover ? <div className="hu-media-prev"><img src={media(info.cover)} alt="The hunt poster" /><button type="button" className="linkbtn" onClick={() => setInfo({ ...info, cover: null })}>Take it off</button></div>
        : <label className="hu-up"><input type="file" accept="image/*" onChange={e => coverFile(e.target.files[0])} />🖼️ Add a poster</label>}
      <label className="hu-switch"><input type="checkbox" checked={info.qr} onChange={e => setInfo({ ...info, qr: e.target.checked })} />
        <span><b>Use QR codes</b><small>{info.qr ? "Teams scan a code at each spot to move on straight away." : "No printing: you approve every team photo yourself."}</small></span></label>
    </section>
    <ol className="hu-clues">{clues.map((c, i) => <li key={c.id} className="card hu-clue-ed">
      <div className="hu-ed-head"><span className="hu-num">{c.n}</span><b>Clue {c.n}</b>
        {clues.length > 1 && <button type="button" className="ic-btn on-light" aria-label={`Take clue ${c.n} out`} onClick={async () => { await save({ removeClue: c.id }); await reload(); }}><Icon name="delete" /></button>}</div>
      <label htmlFor={`cb${i}`}>The clue</label>
      <textarea id={`cb${i}`} className="field" rows={3} maxLength={600} value={c.body} placeholder={i === 0 ? "I’m cold inside but I keep your milk fresh…" : "Where Santa’s helpers hang their stockings…"} onChange={e => set(i, "body", e.target.value)} />
      <div className="hu-media-row">
        {c.media ? <div className="hu-media-prev">{c.mediaKind === "pdf" ? <a href={media(c.media)} target="_blank" rel="noreferrer">📄 PDF clue</a> : <img src={media(c.media)} alt={`Picture for clue ${c.n}`} />}
          <button type="button" className="linkbtn" onClick={() => setClues(cs => cs.map((x, j) => j === i ? { ...x, media: null, mediaKind: null } : x))}>Take it off</button></div>
          : <label className="hu-up"><input type="file" accept="image/*,application/pdf" onChange={e => file(i, e.target.files[0])} />{c.uploading ? "Uploading…" : "📎 Add a picture or PDF"}</label>}
      </div>
      <label htmlFor={`ch${i}`}>Hint <small>(optional, teams can open it if they’re stuck)</small></label>
      <input id={`ch${i}`} className="field" maxLength={200} value={c.hint} onChange={e => set(i, "hint", e.target.value)} />
      <label htmlFor={`ca${i}`}>📍 Where it leads <small>(only organizers see this, next to each team’s photo)</small></label>
      <input id={`ca${i}`} className="field" maxLength={200} value={c.answer || ""} placeholder="The fish tank, under the stairs" onChange={e => set(i, "answer", e.target.value)} />
    </li>)}</ol>
    <div className="card hu-row hu-tools">
      <button type="button" className="btn" disabled={busy || clues.length >= 30} onClick={async () => { await save({ addClue: true }); await reload(); }}>+ Add a clue</button>
      <button type="button" className="btn" disabled={busy} onClick={async () => { if (await save()) setToast("Saved"); }}>Save</button>
      {info.qr && <a className="btn" href={`/g/${slug}/hunt/${h.id}/qr`} onClick={() => save()}>🖨️ Print QR codes</a>}
    </div>
    <section className="card hu-launch">
      <p>{!ready ? "Add words or a picture to at least one clue before it can start." : info.start && info.autoStart ? `${clues.length} clues ready. It starts by itself at the time above, tells everyone in the group, and the countdown begins. Until then teams can sign up.` : `${clues.length} clues ready. When you press Start, everyone in the group is told and the ${info.minutes}-minute countdown begins.${info.start ? " Until then teams can sign up." : ""}`}</p>
      {info.start && info.autoStart ? <>
        <button type="button" className="btn wide" disabled={busy || !ready} onClick={async () => { if (await save()) setToast("Saved. It starts by itself at that time."); }}>💾 Save the hunt</button>
        <button type="button" className="linkbtn" disabled={busy || !ready} onClick={startNow}>{sure ? "Tap again to start it now" : "Start it now instead"}</button>
      </> : <>
        <button type="button" className="btn wide" disabled={busy || !ready} onClick={startNow}>{sure ? "Tap again to start it now" : "🚀 Start the hunt"}</button>
        {info.start && <button type="button" className="linkbtn" disabled={busy} onClick={async () => { if (await save()) setToast("Saved. Teams can sign up; start it when you’re ready."); }}>Save changes</button>}
      </>}
    </section>
  </>;
}

// ---- Organizer: running (mission control, 26 Dec 2026, Judah) ----
// Photos to check (each next to its clue and where it leads), every team against every clue, a message to every team,
// and what's happened lately.
const REASONS = ["We can’t see the spot", "Not the whole team", "Wrong place", "Too blurry"];
function Run({ slug, h, post }) {
  const [look, setLook] = useState(null), [cell, setCell] = useState(null);
  const live = h.status === "live";
  return <>
    <Hero h={h} slim>{live ? <>
      {/* 26 Dec 2026: make it unmistakable that it has started, so the clock isn't read as a countdown to the start. */}
      <p className="hu-started">✅ The hunt has started{h.startedAt ? ` at ${new Date(h.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}. Teams are playing now.</p>
      <Countdown endsAt={h.endsAt} now0={h.now} label="Time left to play" />
    </> : <p>The hunt is over.</p>}</Hero>
    {live && <section className="card">
      <h2>📸 Photos to check {h.pending.length > 0 && <span className="hu-badge">{h.pending.length}</span>}</h2>
      {h.pending.length === 0 ? <p className="hint">{h.qr ? "When a team sends a photo without scanning the QR code, it shows here next to its clue." : "Every team photo comes here, next to the clue it’s for. You’ll get a notification for each one."}</p>
        : <ul className="hu-pend">{h.pending.map(p => <li key={p.id}>
          <button type="button" className="hu-pend-img" onClick={() => setLook(p)} aria-label={`Check ${p.team}’s photo for clue ${p.clue}`}>{p.photo && <img src={media(p.photo)} alt="" />}</button>
          <div className="hu-pend-txt">
            <b>{p.team}</b>
            <span className="hu-pend-clue"><span className="hu-num sm">{p.clue}</span>Clue {p.clue}{p.last ? " (the last one)" : ""}</span>
            {p.clueBody && <small className="hu-pend-body">{p.clueBody.split("\n")[0]}</small>}
            {p.answer && <small>📍 {p.answer}</small>}
            <small>Waiting {dur(p.at, h.now)}{p.by ? ` · sent by ${p.by}` : ""}{p.tries.length ? ` · try ${p.tries.length + 1}` : ""}</small>
            <div className="hu-row"><button className="btn red sm" onClick={() => setLook(p)}>Check it</button>
              <button className="btn green sm hu-approve" onClick={() => post({ action: "decide", find: p.id, ok: true }, `Approved. ${p.team} has their next clue.`)}>✅ Approve</button></div>
          </div>
        </li>)}</ul>}
    </section>}
    <Grid h={h} post={post} onCell={(t, c) => setCell({ t, c })} live={live} />
    {live && <Notice h={h} post={post} />}
    {h.status === "over" && <TheEnd h={h} embedded />}
    {h.feed && h.feed.length > 0 && <details className="card hu-feed" open={live}><summary><h2>🕒 What’s happening</h2></summary>
      <ul>{h.feed.map((e, i) => <li key={i}><small>{new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small><span>{e.text}</span></li>)}</ul></details>}
    <section className="card">
      <h2>Organizer</h2>
      <div className="hu-row">
        {h.qr && <a className="btn" href={`/g/${slug}/hunt/${h.id}/qr`}>🖨️ QR codes</a>}
        {live && <button className="btn" onClick={() => post({ action: "extend", minutes: 10 }, "10 more minutes for everyone.")}>⏱️ +10 minutes</button>}
        {live && <TwoTap sure="Tap again to end it for everyone" onGo={() => post({ action: "end" }, "The hunt is over.")}>🏁 End now</TwoTap>}
      </div>
      <details className="hu-cl"><summary>All {h.total} clues and where they lead</summary><ol>{h.clues.map(c => <li key={c.id}>{c.body || (c.mediaKind === "pdf" ? "📄 PDF" : "🖼️ Picture")}{c.answer && <small> · 📍 {c.answer}</small>}{c.hint && <small> · 💡 {c.hint}</small>}</li>)}</ol></details>
    </section>
    {h.canPlay && h.status !== "over" && <JoinList h={h} post={post} title="Want to play instead? Join a team" />}
    {look && <Review p={look} onClose={() => setLook(null)} post={post} />}
    {cell && <CellSheet h={h} t={cell.t} c={cell.c} onClose={() => setCell(null)} onCheck={p => { setCell(null); setLook(p); }} />}
  </>;
}
// Checking a photo: the clue (words, picture, where it leads) and the team's photo together.
function Review({ p, onClose, post }) {
  useBackClose(true, onClose);
  const [note, setNote] = useState(""), [zoom, setZoom] = useState(null), [busy, setBusy] = useState(false);
  const decide = async ok => { setBusy(true); await post({ action: "decide", find: p.id, ok, note: ok ? "" : note }, ok ? `Approved. ${p.team} has their next clue.` : "Sent back to try again."); setBusy(false); onClose(); };
  return createPortal(<div className="hu-sheet-back" onClick={onClose}><section className="hu-sheet hu-review" role="dialog" aria-modal="true" aria-label={`${p.team}, clue ${p.clue}`} onClick={e => e.stopPropagation()}>
    <div className="hu-sheet-head"><b>{p.team} · Clue {p.clue}</b><button className="ic-btn on-light" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
    <div className="hu-rv-grid">
      <div className="hu-rv-clue"><small className="hu-rv-lab">The clue</small>
        {p.clueMedia && p.clueKind !== "pdf" && <button type="button" className="hu-rv-cimg" onClick={() => setZoom(p.clueMedia)} aria-label="See the clue picture"><img src={media(p.clueMedia)} alt="" /></button>}
        {p.clueBody && <p className="hu-rv-text">{p.clueBody}</p>}
        <p className="hu-rv-ans">📍 {p.answer || <span className="muted">You didn’t note where it leads. Add it to the clue next time.</span>}</p>
      </div>
      <div className="hu-rv-photo"><small className="hu-rv-lab">Their photo · {ago(p.at)}{p.by ? ` · ${p.by}` : ""}</small>
        {p.photo && <button type="button" className="hu-rv-pimg" onClick={() => setZoom(p.photo)} aria-label="See their photo full size"><img src={media(p.photo)} alt={`${p.team}’s photo for clue ${p.clue}`} /></button>}
      </div>
    </div>
    {p.tries.length > 0 && <div className="hu-rv-tries"><small className="hu-rv-lab">Sent back before</small>{p.tries.map((x, i) => <span key={i}>{x.photo && <img src={media(x.photo)} alt="" />}<small>{x.note || "No reason given"}</small></span>)}</div>}
    <label htmlFor="nt">If it’s not right, say why <small>(optional)</small></label>
    <div className="hu-chips">{REASONS.map(r => <button key={r} type="button" className={"hu-chip sm" + (note === r ? " on" : "")} onClick={() => setNote(note === r ? "" : r)}>{r}</button>)}</div>
    <input id="nt" className="field" maxLength={140} value={note} onChange={e => setNote(e.target.value)} placeholder="Or write your own" />
    <div className="hu-row hu-rv-btns"><button className="btn" disabled={busy} onClick={() => decide(false)}>↩️ Send back</button>
      <button className="btn green hu-approve" disabled={busy} onClick={() => decide(true)} aria-label={p.last ? "Approve: they’ve found the treasure" : `Approve and open clue ${p.clue + 1}`}>✅ Approve</button></div>
    {zoom && <Poster id={zoom} alt="Full size" onClose={() => setZoom(null)} />}
  </section></div>, document.body);
}
const CELL = { found: "✅", check: "📸", retry: "↩️", now: "🧭", locked: "" };
const CELL_SAY = { found: "found", check: "photo to check", retry: "sent back, trying again", now: "looking now", locked: "not reached yet" };
function Grid({ h, post, onCell, live }) {
  if (!h.grid || !h.grid.length) return <section className="card"><h2>Teams</h2><p className="hint">No teams yet. Anyone in the group can sign one up from the hunt page.</p></section>;
  const rows = [...h.grid].sort((a, b) => b.done - a.done || (a.since && b.since ? new Date(a.since) - new Date(b.since) : 0));
  return <section className="card"><h2>🗺️ Team progress</h2>
    <p className="hu-legend"><span>✅ found</span><span>📸 to check</span><span>↩️ sent back</span><span>🧭 looking</span></p>
    <ol className="hu-grid">{rows.map(t => <li key={t.id} className={t.finished ? "fin" : ""}>
      <div className="hu-grid-head"><span className="hu-temo" aria-hidden="true">{t.emoji}</span>
        <span className="hu-tn"><b>{t.name}</b><small>{t.finished ? "🏆 Found every clue" : live ? `On clue ${t.done + 1} for ${dur(t.since, h.now)}${t.hints ? ` · 💡 ${t.hints}` : ""}` : `${t.done} of ${h.total} found`}{t.people.length ? ` · ${t.people.slice(0, 4).join(", ")}` : ""}</small></span>
        <b className="hu-sc">{t.done}/{h.total}</b></div>
      <div className="hu-cells">{t.cells.map(c => <button key={c.n} type="button" className={"hu-cell " + c.state} disabled={c.state === "locked"} onClick={() => onCell(t, c)} aria-label={`${t.name}, clue ${c.n}: ${CELL_SAY[c.state]}`}>
        <span>{c.n}</span>{CELL[c.state] && <i aria-hidden="true">{CELL[c.state]}</i>}</button>)}</div>
      {live && !t.finished && <div className="hu-grid-act"><TwoTap className="linkbtn" sure={`Tap again: let them past clue ${t.done + 1}`} onGo={() => post({ action: "through", team: t.id }, `${t.name} can go on to the next clue.`)}>Stuck? Let them through clue {t.done + 1}</TwoTap></div>}
    </li>)}</ol></section>;
}
function CellSheet({ h, t, c, onClose, onCheck }) {
  useBackClose(true, onClose);
  const clue = h.clues.find(x => x.n === c.n) || {};
  const pend = c.state === "check" ? h.pending.find(p => p.id === c.find) : null;
  return createPortal(<div className="hu-sheet-back" onClick={onClose}><section className="hu-sheet" role="dialog" aria-modal="true" aria-label={`${t.name}, clue ${c.n}`} onClick={e => e.stopPropagation()}>
    <div className="hu-sheet-head"><b>{t.emoji} {t.name} · Clue {c.n}</b><button className="ic-btn on-light" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
    <p className="hu-cell-st">{CELL[c.state]} {c.state === "found" ? `Found${c.at ? ` at ${new Date(c.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}${c.how === "organizer" ? " (you let them through)" : c.how === "qr" ? " (scanned the code)" : ""}` : c.state === "now" ? `Looking for it now, for ${dur(t.since, h.now)}` : c.state === "retry" ? "Their photo was sent back. They’re trying again." : "Photo waiting for you."}</p>
    {c.photo && <img className="hu-big" src={media(c.photo)} alt={`${t.name}’s photo for clue ${c.n}`} />}
    {clue.body && <p className="hu-rv-text">{clue.body}</p>}
    {clue.answer && <p className="hu-rv-ans">📍 {clue.answer}</p>}
    {pend && <button className="btn red wide" onClick={() => onCheck(pend)}>Check this photo</button>}
  </section></div>, document.body);
}
// A message to every team (shows at the top of their screen, and as a notification).
function Notice({ h, post }) {
  const [text, setText] = useState("");
  return <section className="card hu-notice-ed"><h2>📣 Tell every team</h2>
    {h.notice && <p className="hu-notice-now">Showing now: “{h.notice.text}” <button type="button" className="linkbtn" onClick={() => post({ action: "notice", text: "" }, "Message taken down.")}>Take it down</button></p>}
    <div className="hu-notice-row"><input className="field" maxLength={200} value={text} onChange={e => setText(e.target.value)} placeholder="10 minutes left! Meet at the front door at the end." aria-label="Message to every team" />
      <button type="button" className="btn red" disabled={!text.trim()} onClick={async () => { if (await post({ action: "notice", text }, "Sent to every team.")) setText(""); }}>Send</button></div>
  </section>;
}

function Board({ h }) {
  if (!h.board.length) return <section className="card"><h2>Teams</h2><p className="hint">No teams yet. Anyone in the group can sign one up.</p></section>;
  return <section className="card"><h2>Leaderboard</h2><ol className="hu-board">{h.board.map((t, i) => <li key={t.id} className={(h.team && h.team.id === t.id ? "me " : "") + (t.finished ? "fin" : "")}>
    <span className="hu-rank">{i + 1}</span><span className="hu-temo" aria-hidden="true">{t.emoji}</span>
    <span className="hu-tn"><b>{t.name}</b><small>{[...t.people, ...t.names].slice(0, 6).join(", ")}{t.finished ? " · found the treasure 🏆" : ""}</small></span>
    <span className="hu-track" aria-label={`${t.done} of ${h.total} clues`}><i style={{ width: `${h.total ? (t.done / h.total) * 100 : 0}%` }} /></span>
    <b className="hu-sc">{t.done}/{h.total}</b>
  </li>)}</ol></section>;
}

// ---- Sign up a team ----
// 26 Dec 2026 (Judah): people in the group can join any team with one tap; starting a new team is underneath.
function JoinList({ h, post, title = "Join a team" }) {
  if (!h.board.length) return null;
  return <section className="card"><h2>{title}</h2><ul className="hu-joinlist">{h.board.map(t => <li key={t.id}>
    <span className="hu-temo" aria-hidden="true">{t.emoji}</span>
    <span className="hu-tn"><b>{t.name}</b><small>{[...t.people, ...t.names].slice(0, 5).join(", ") || "No one yet"}</small></span>
    <button type="button" className="btn red sm" onClick={() => post({ action: "join", team: t.id }, `You’re in ${t.name}!`)}>Join</button>
  </li>)}</ul></section>;
}
function SignUp({ h, post }) {
  const [name, setName] = useState(""), [emoji, setEmoji] = useState(EMOJI[h.board.length % EMOJI.length]), [names, setNames] = useState(["", ""]), [busy, setBusy] = useState(false);
  const live = h.status === "live";
  return <>
    <Hero h={h} slim>{live ? <><p className="hu-started">🚀 It has started! Join a team to get clue 1.</p><When h={h} /></> : <When h={h} />}</Hero>
    {h.notice && <NoticeBar n={h.notice} />}
    {h.canJoin && <JoinList h={h} post={post} />}
    <form className="card hu-form" onSubmit={async e => { e.preventDefault(); setBusy(true); await post({ action: "team", name, emoji, names }, "Team signed up! Send your teammates the team link."); setBusy(false); }}>
      <h2>{h.canJoin && h.board.length ? "Or start a new team" : "Sign up your team"}</h2>
      <label htmlFor="tn">Team name</label><input id="tn" className="field" value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="The Reindeer Rangers" />
      <span className="hu-lab">Team badge</span>
      <div className="hu-emoji" role="radiogroup" aria-label="Team badge">{EMOJI.map(x => <button key={x} type="button" role="radio" aria-checked={emoji === x} className={emoji === x ? "on" : ""} onClick={() => setEmoji(x)}>{x}</button>)}</div>
      <span className="hu-lab">Who’s in your team? <small>(optional, anyone: kids, cousins, friends)</small></span>
      {names.map((n, i) => <input key={i} className="field" aria-label={`Teammate ${i + 1}`} value={n} maxLength={40} placeholder={`Teammate ${i + 1}`} onChange={e => setNames(ns => ns.map((x, j) => j === i ? e.target.value : x))} />)}
      {names.length < 12 && <button type="button" className="linkbtn" onClick={() => setNames([...names, ""])}>+ Another teammate</button>}
      <button className="btn red wide" disabled={busy || !name.trim()}>{busy ? "Signing up…" : `${emoji} Sign up the team`}</button>
    </form>
    <ClueTiles total={h.total} />
    <Rules h={h} open={!live} />
  </>;
}
function NoticeBar({ n }) {
  return <section className="hu-noticebar" role="status"><span aria-hidden="true">📣</span><div><small>From the organizer · {new Date(n.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small><b>{n.text}</b></div></section>;
}

function JoinPreview({ p, slug, code, onJoined }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return <div className="hu"><Hero h={{ name: p.hunt }}><p>You’ve been asked to join a team.</p></Hero>
    <section className="card hu-joincard"><span className="hu-joinemo" aria-hidden="true">{p.emoji}</span><h2>{p.team}</h2>
      <p>{p.status === "over" ? "This hunt is over." : `Join ${p.team} for the treasure hunt in ${p.group}. You’ll see the clues and can send your team’s photos.`}</p>
      {err && <p className="hu-err" role="alert">{err}</p>}
      {p.status !== "over" && <button className="btn red wide" disabled={busy} onClick={async () => { setBusy(true); setErr("");
        try { await api(`/api/groups/${slug}/hunt`, { body: { action: "join", id: p.id, code } }); onJoined(); } catch (e) { setErr(e.message); setBusy(false); } }}>Join {p.team}</button>}
    </section></div>;
}

// ---- Play ----
// 26 Dec 2026 (Judah): the clue the team is on comes first: open it, see the picture (tap for full size), read it, then
// take a team photo at the spot it leads to. The photo is shown before sending, and can be swapped while it waits.
function Play({ slug, h, post, reload, setToast }) {
  const t = h.team, c = h.clue;
  const [busy, setBusy] = useState(false), [scan, setScan] = useState(false), [share, setShare] = useState(false), [pick, setPick] = useState(null), [zoom, setZoom] = useState(null);
  const scanned = typeof window !== "undefined" && new URLSearchParams(location.search).get("scanned");
  const choose = f => { if (!f) return; setPick(p => { if (p) URL.revokeObjectURL(p.url); return { file: f, url: URL.createObjectURL(f) }; }); };
  const send = async () => { if (!pick || !c) return; setBusy(true);
    try { const up = await upload(slug, h.id, "photo", pick.file); const r = await post({ action: "photo", clue: c.id, photo: up.id });
      if (r) { setToast(r.finished ? "🏆 You found the treasure!" : r.approved ? `Clue ${c.n} found! Here’s the next one.` : "Photo sent. The organizer will check it."); URL.revokeObjectURL(pick.url); setPick(null); } }
    catch (e) { setToast(e.message); } finally { setBusy(false); } };
  const link = typeof window !== "undefined" ? `${location.origin}/g/${slug}/hunt/${h.id}?join=${t.join}` : "";
  if (t.finished) return <TheEnd h={h} />;
  const next = c ? (c.n < h.total ? `clue ${c.n + 1}` : "the treasure") : "";
  const cam = (label, cls = "btn red hu-cam") => <label className={cls + (busy ? " busy" : "")}><input type="file" accept="image/*" capture="environment" disabled={busy} onChange={e => { choose(e.target.files[0]); e.target.value = ""; }} />{label}</label>;
  return <>
    <Hero h={h} slim><When h={h} /></Hero>
    {h.notice && <NoticeBar n={h.notice} />}
    {h.status === "draft" && <section className="card hu-waitcard"><p className="hu-chest" aria-hidden="true">⏳</p><h2>You’re in {t.emoji} {t.name}</h2>
      <p>Clue 1 opens right here the moment the organizer starts the hunt. Keep this page open; it updates by itself.</p></section>}
    {c && <section id="hu-clue" className="hu-scroll">
      <p className="hu-cn">Clue {c.n} of {h.total}</p>
      {c.media && (c.mediaKind === "pdf" ? <a className="btn wide" href={media(c.media)} target="_blank" rel="noreferrer">📄 Open the clue</a>
        : <button type="button" className="hu-cimg-btn" onClick={() => setZoom(c.media)} aria-label={`See clue ${c.n}’s picture full size`}><img className="hu-cimg" src={media(c.media)} alt={`Picture clue ${c.n}`} /><span className="hu-zoomhint">🔍 Tap to see it bigger</span></button>)}
      {c.body && <p className="hu-ctext">{c.body}</p>}
      {c.hasHint && (c.hint ? <p className="hu-hint">💡 {c.hint}</p> : <button type="button" className="linkbtn" onClick={() => post({ action: "hint" })}>💡 Stuck? Open the hint</button>)}
    </section>}
    {c && <section className="card hu-act">
      <ol className="hu-steps" aria-label="What to do">
        <li className="done"><span>1</span>Read the clue</li>
        <li className={c.state === "pending" ? "done" : "now"}><span>2</span>Find the spot it leads to</li>
        <li className={c.state === "pending" ? "now" : ""}><span>3</span>Take a team photo there{h.qr ? " (or scan its code)" : ""}</li>
      </ol>
      {c.state === "pending" ? <div className="hu-sent">{c.photo && <img src={media(c.photo)} alt="The photo you sent" />}<p className="hu-wait">⏳ Photo sent{c.at ? ` ${ago(c.at, h.now)}` : ""}. The organizer is checking it; {next} opens as soon as they approve.{h.qr ? " Scan the code at the spot to skip the wait." : ""}</p></div>
        : c.state === "scanned" || scanned ? <p className="hu-ok">🎯 Code scanned! Now take your team photo here to unlock {next}.</p>
        : c.state === "rejected" ? <p className="hu-err">↩️ The organizer sent your photo back: {c.note || "they couldn’t see the spot."} Take another one.</p>
        : <p className="hint">Found the spot? Get the whole team in the photo with the spot behind you, then send it.{h.qr ? " Scan the code there too and you move on straight away." : ` The organizer checks it and ${next} opens.`}</p>}
      <div className="hu-row">
        {c.state === "pending" ? cam("📸 Send a different photo", "btn hu-cam") : cam(busy ? "Sending…" : "📸 Take the team photo")}
        {h.qr && c.state !== "scanned" && <button type="button" className="btn" onClick={() => setScan(true)}>🔳 Scan the code</button>}
      </div>
    </section>}
    <section className="card hu-team">
      <span className="hu-temo big" aria-hidden="true">{t.emoji}</span>
      <div className="hu-tn"><b>{t.name}</b><small>{[...t.people, ...t.names].join(", ")}</small></div>
      <button type="button" className="btn sm" onClick={() => setShare(true)}>Team link</button>
    </section>
    <ClueTiles total={h.total} done={t.done} live={h.status === "live"} />
    <Rules h={h} open={h.status !== "live"} />
    {h.found.length > 0 && <details className="card hu-cl"><summary>Clues you’ve found ({h.found.length})</summary><ol className="hu-foundlist">{h.found.map(f => <li key={f.n}>
      {f.photo && <button type="button" onClick={() => setZoom(f.photo)} aria-label={`Your photo for clue ${f.n}`}><img src={media(f.photo)} alt="" /></button>}
      <span><b>Clue {f.n}</b>{f.body ? ` ${f.body.split("\n")[0]}` : f.mediaKind === "pdf" ? " 📄 PDF clue" : " 🖼️ Picture clue"}</span></li>)}</ol></details>}
    <Board h={h} />
    <p className="hu-leave"><TwoTap className="linkbtn" sure="Tap again to leave the team" onGo={() => post({ action: "leave" })}>Leave the team</TwoTap></p>
    {pick && <PhotoCheck pick={pick} busy={busy} next={next} onSend={send} onRetake={choose} onClose={() => { if (!busy) { URL.revokeObjectURL(pick.url); setPick(null); } }} />}
    {zoom && <Poster id={zoom} alt="Full size" onClose={() => setZoom(null)} />}
    {scan && <Scanner onClose={() => setScan(false)} onCode={url => { setScan(false); const m = String(url).match(/\/h\/([A-Za-z0-9_-]{6,30})/); if (m) location.href = `/h/${m[1]}`; else setToast("That isn’t one of the hunt’s codes."); }} />}
    {share && <ShareTeam link={link} name={t.name} onClose={() => setShare(false)} />}
  </>;
}
// See the photo before it goes to the organizer.
function PhotoCheck({ pick, busy, next, onSend, onRetake, onClose }) {
  useBackClose(true, onClose);
  return createPortal(<div className="hu-sheet-back" onClick={onClose}><section className="hu-sheet" role="dialog" aria-modal="true" aria-label="Your team photo" onClick={e => e.stopPropagation()}>
    <div className="hu-sheet-head"><b>Send this photo?</b><button className="ic-btn on-light" onClick={onClose} aria-label="Close" disabled={busy}><Icon name="close" /></button></div>
    <img className="hu-big" src={pick.url} alt="Your team photo" />
    <p className="hint">Can you see the whole team and the spot? If it’s right, {next} opens.</p>
    <div className="hu-row hu-rv-btns">
      <label className={"btn hu-cam" + (busy ? " busy" : "")}><input type="file" accept="image/*" capture="environment" disabled={busy} onChange={e => { onRetake(e.target.files[0]); e.target.value = ""; }} />🔄 Retake</label>
      <button type="button" className="btn red" disabled={busy} onClick={onSend}>{busy ? "Sending…" : "✅ Send it"}</button>
    </div>
  </section></div>, document.body);
}
function ShareTeam({ link, name, onClose }) {
  useBackClose(true, onClose);
  const [copied, setCopied] = useState(false);
  return createPortal(<div className="hu-sheet-back" onClick={onClose}><section className="hu-sheet" role="dialog" aria-modal="true" aria-label="Team link" onClick={e => e.stopPropagation()}>
    <div className="hu-sheet-head"><b>Invite to {name}</b><button className="ic-btn on-light" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
    <p>Anyone with this link can join your team, even if they’re not in the group. They’ll only see the hunt.</p>
    <input className="field" readOnly value={link} onFocus={e => e.target.select()} aria-label="Team link" />
    <div className="hu-row">
      <button className="btn" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(link).then(() => setCopied(true)); }}>{copied ? "Copied" : "Copy"}</button>
      {typeof navigator !== "undefined" && navigator.share && <button className="btn red" onClick={() => navigator.share({ title: `Join ${name}`, text: `Join our treasure hunt team, ${name}!`, url: link }).catch(() => {})}>Share</button>}
    </div>
  </section></div>, document.body);
}

// ---- The end ----
function TheEnd({ h, embedded }) {
  const [play, setPlay] = useState(null);
  const mine = h.team ? (h.reels || []).find(r => r.team === h.team.id) : null;
  const winner = h.board[0];
  return <>
    {!embedded && <Hero h={h}><div className="hu-chest" aria-hidden="true">{h.team && h.team.finished ? "🏆" : "🗝️"}</div>
      <p>{h.team && h.team.finished ? `${h.team.name} found every clue!` : h.status === "over" ? "The hunt is over." : ""}</p></Hero>}
    {h.status === "over" && winner && <section className="card hu-win"><span aria-hidden="true">{winner.emoji}</span><div><small>Winners</small><b>{winner.name}</b><small>{winner.done} of {h.total} clues{winner.finished ? ", found the treasure" : ""}</small></div></section>}
    {mine && mine.shots.length > 0 && <section className="card hu-reelcta"><h2>Your team’s reel</h2><p>{mine.shots.length} photos from the hunt, one after another.</p><button className="btn red wide" onClick={() => setPlay(mine)}>▶ Watch {mine.name}’s reel</button></section>}
    {h.reels && h.reels.filter(r => r !== mine && r.shots.length).length > 0 && <section className="card"><h2>Every team’s reel</h2><ul className="hu-reels">{h.reels.filter(r => r !== mine && r.shots.length).map(r => <li key={r.team}><button className="btn" onClick={() => setPlay(r)}>{r.emoji} {r.name} <small>{r.shots.length} photos</small></button></li>)}</ul></section>}
    {!embedded && <Board h={h} />}
    {play && <Reel reel={play} hunt={h.name} total={h.total} onClose={() => setPlay(null)} />}
  </>;
}
