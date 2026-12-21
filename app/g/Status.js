"use client";
// Status (21 Dec 2026, Judah): short videos or photos everyone in the group can watch for 24 hours. A row of rings on
// the group's Home and People tabs ("+ Your status" first), and a ring on a person's picture on their profile. Tap a
// ring to watch: tap the right side for the next one, the left side to go back. Your own shows who has watched it.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Plus, X, Eye, Trash2 } from "lucide-react";
import { api, Confirm } from "../components/ui";
import { CameraSheet } from "../components/Media";
import "./status.css";
import { useBackClose } from "../components/useBackClose";

// One shared copy per group, so Home, People and profiles stay in step.
const stores = {};
function storeFor(slug) {
  if (stores[slug]) return stores[slug];
  const s = { data: null, subs: new Set(), timer: null };
  s.load = async () => { try { s.data = await api(`/api/groups/${slug}/status`); s.subs.forEach(f => f()); } catch {} };
  s.subscribe = f => { s.subs.add(f); if (s.subs.size === 1) { s.load(); s.timer = setInterval(() => { if (!document.hidden) s.load(); }, 60000); } return () => { s.subs.delete(f); if (!s.subs.size) clearInterval(s.timer); }; };
  return (stores[slug] = s);
}
export function useStatus(slug) {
  const s = storeFor(slug);
  const data = useSyncExternalStore(s.subscribe, () => s.data, () => null);
  return { people: (data && data.people) || [], loaded: !!data, reload: s.load };
}
const initials = n => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");

export function StatusBar({ d, label = true }) {
  const slug = d.group.slug;
  const { people, loaded, reload } = useStatus(slug);
  const [view, setView] = useState(null), [cam, setCam] = useState(false);
  const mine = people.find(p => p.mine);
  const others = people.filter(p => !p.mine);
  if (!loaded) return null;
  return (
    <section className="st-bar" aria-label="Status">
      {label && <h3 className="st-h">Status <small>disappears after 24 hours</small></h3>}
      <ul className="st-row">
        <li><button type="button" className="st-pick" onClick={() => mine ? setView(mine.userId) : setCam(true)} aria-label={mine ? "Your status" : "Add to your status"}>
          <span className={"st-ring" + (mine ? " own" : " add")}><span className="st-av">{initials(d.me.name || "Me")}</span>{!mine && <i className="st-plus"><Plus size={14} aria-hidden="true" /></i>}</span>
          <small>{mine ? "Your status" : "Add yours"}</small></button></li>
        {others.map(p => <li key={p.userId}><button type="button" className="st-pick" onClick={() => setView(p.userId)} aria-label={`${p.name}’s status${p.allSeen ? "" : ", new"}`}>
          <span className={"st-ring" + (p.allSeen ? " seen" : "")}><span className="st-av">{initials(p.name)}</span></span><small>{p.name}</small></button></li>)}
        {!others.length && <li className="st-empty">Nobody else has posted today. Be the first!</li>}
      </ul>
      {view && <StatusViewer slug={slug} people={people} start={view} onClose={() => { setView(null); reload(); }} onAdd={() => { setView(null); setCam(true); }} />}
      {cam && <AddStatus slug={slug} onClose={() => setCam(false)} onDone={reload} />}
    </section>
  );
}

export function AddStatus({ slug, onClose, onDone }) {
  return <CameraSheet slug={slug} purpose="status" title="Add to your status" allowPhoto caption onClose={onClose}
    onSent={async m => { await api(`/api/groups/${slug}/status`, { body: { media: m.id, caption: m.caption } }); onDone && onDone(); }} />;
}

// A ring around someone's picture (their profile): tap it to watch their status.
export function StatusRing({ slug, userId, children }) {
  const { people, reload } = useStatus(slug);
  const [open, setOpen] = useState(false);
  const p = people.find(x => x.userId === String(userId));
  if (!p) return children;
  return <>
    <button type="button" className={"st-around" + (p.allSeen ? " seen" : "")} onClick={() => setOpen(true)} aria-label={`Watch ${p.name}’s status`}>{children}</button>
    {open && <StatusViewer slug={slug} people={people} start={p.userId} only onClose={() => { setOpen(false); reload(); }} />}
  </>;
}

function StatusViewer({ slug, people, start, only = false, onClose, onAdd }) {
  useBackClose(true, onClose);
  const list = only ? people.filter(p => p.userId === start) : people;
  const [pi, setPi] = useState(Math.max(0, list.findIndex(p => p.userId === start)));
  const person = list[pi];
  const [ii, setIi] = useState(() => { const k = person ? person.items.findIndex(i => !i.seen) : 0; return k < 0 ? 0 : k; });
  const [prog, setProg] = useState(0), [paused, setPaused] = useState(false), [who, setWho] = useState(null), [el, setEl] = useState(null);
  const vid = useRef(null), t0 = useRef(0), raf = useRef(0);
  const item = person && person.items[ii];
  useEffect(() => { setEl(document.body); document.documentElement.classList.add("cam-open"); return () => document.documentElement.classList.remove("cam-open"); }, []);
  const next = useCallback(() => {
    if (!person) return onClose();
    if (ii < person.items.length - 1) { setIi(ii + 1); return; }
    if (pi < list.length - 1) { const np = list[pi + 1]; const k = np.items.findIndex(i => !i.seen); setPi(pi + 1); setIi(k < 0 ? 0 : k); return; }
    onClose();
  }, [person, ii, pi, list, onClose]);
  const prev = () => { if (ii > 0) setIi(ii - 1); else if (pi > 0) { setPi(pi - 1); setIi(list[pi - 1].items.length - 1); } };
  useEffect(() => { if (item && !item.seen && !person.mine) api(`/api/groups/${slug}/status`, { body: { action: "seen", id: item.id } }).catch(() => {}); setProg(0); setWho(null); t0.current = performance.now(); }, [item && item.id]); // eslint-disable-line
  // Photos show for 5 seconds; videos for their length.
  useEffect(() => {
    if (!item) return;
    cancelAnimationFrame(raf.current);
    const step = () => {
      if (!paused) {
        if (item.kind === "photo") { const p = (performance.now() - t0.current) / 5000; setProg(p); if (p >= 1) return next(); }
        else if (vid.current && vid.current.duration) setProg(vid.current.currentTime / vid.current.duration);
      } else t0.current += 16;
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [item, paused, next]);
  useEffect(() => { const k = e => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") next(); if (e.key === "ArrowLeft") prev(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
  if (!el || !item) return null;
  async function showWho() { setPaused(true); try { setWho((await api(`/api/groups/${slug}/status?views=${item.id}`)).viewers); } catch { setWho([]); } }
  async function remove() { await api(`/api/groups/${slug}/status`, { body: { action: "remove", id: item.id } }).catch(() => {}); onClose(); }
  const ago = Math.max(1, Math.round((Date.now() - new Date(item.at)) / 3600e3));
  return createPortal(
    <div className="stv" role="dialog" aria-modal="true" aria-label={`${person.name}’s status`}>
      <div className="stv-segs">{person.items.map((x, i) => <span key={x.id}><i style={{ width: `${i < ii ? 100 : i === ii ? Math.min(100, prog * 100) : 0}%` }} /></span>)}</div>
      <div className="stv-top">
        <span className="st-av sm">{initials(person.name)}</span><b>{person.mine ? "Your status" : person.name}</b><small>{ago === 1 ? "within the hour" : `${ago} hours ago`}</small>
        <button type="button" className="cam-ic" onClick={onClose} aria-label="Close"><X size={24} aria-hidden="true" /></button>
      </div>
      <div className="stv-media" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        {item.kind === "photo" ? <img src={`/api/media/${item.media}`} alt={item.caption || `${person.name}’s photo`} />
          : <video key={item.id} ref={vid} src={`/api/media/${item.media}`} autoPlay playsInline onEnded={next} onPause={() => {}} />}
        <button type="button" className="stv-tap l" onClick={prev} aria-label="Previous" />
        <button type="button" className="stv-tap r" onClick={next} aria-label="Next" />
      </div>
      {item.caption && <p className="stv-cap">{item.caption}</p>}
      {person.mine && <div className="stv-own">
        <button type="button" className="cam-pill" onClick={showWho}><Eye size={18} aria-hidden="true" /> Seen by {item.views || 0}</button>
        {onAdd && <button type="button" className="cam-pill" onClick={onAdd}><Plus size={18} aria-hidden="true" /> Add more</button>}
        <Confirm className="cam-pill" ask="Remove this from your status?" yes="Remove" onConfirm={remove}><Trash2 size={18} aria-hidden="true" /> Remove</Confirm>
      </div>}
      {who && <div className="stv-who"><b>Seen by</b>{who.length ? <ul>{who.map((w, i) => <li key={i}>{w.name}</li>)}</ul> : <p>Nobody yet.</p>}
        <button type="button" className="cam-pill" onClick={() => { setWho(null); setPaused(false); }}>Close</button></div>}
    </div>, el);
}
