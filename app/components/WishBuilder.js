"use client";
import { useEffect, useRef, useState } from "react";
import { api, Msg } from "./ui";
import "./wish-builder.css";

// "Help me build my list": pick a budget and a few interests, and Santa's elf suggests things to add.
// Results are saved on the server, so going back to the same picks shows them again without a new search.
// "forPerson" ({ slug, id, name }) builds the list of a child or relative without an account; "addItem" saves each idea there.
export default function WishBuilder({ onAdded, startOpen = false, empty = false, forPerson = null, addItem = null }) {
  const [st, setSt] = useState(null);
  const [open, setOpen] = useState(startOpen);
  const [range, setRange] = useState("");
  const [picks, setPicks] = useState([]);
  const [custom, setCustom] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [added, setAdded] = useState({});
  const top = useRef(null);

  const who = forPerson ? forPerson.name : null;
  const q = forPerson ? `?group=${encodeURIComponent(forPerson.slug)}&person=${encodeURIComponent(forPerson.id)}` : "";
  const target = forPerson ? { group: forPerson.slug, person: forPerson.id } : {};
  useEffect(() => { api("/api/wishlist/ideas" + q).then(d => { setSt(d); setPicks((d.mine || []).slice(0, 3)); }).catch(() => setSt({ ready: false })); }, [q]);
  useEffect(() => { if (startOpen) { setOpen(true); setTimeout(() => top.current && top.current.scrollIntoView({ behavior: "smooth", block: "start" }), 200); } }, [startOpen]);
  if (!st || !st.ready) return null;

  const chips = [...new Set([...(st.mine || []), ...st.interests, ...picks])];
  const toggle = t => setPicks(p => p.includes(t) ? p.filter(x => x !== t) : p.length >= 4 ? p : [...p, t]);
  const addCustom = () => { const v = custom.trim(); if (v && !picks.includes(v) && picks.length < 4) setPicks([...picks, v]); setCustom(""); };

  async function go(more, r = range, p = picks) {
    setBusy(more ? "more" : "go"); setMsg(null);
    try {
      const d = await api("/api/wishlist/ideas", { body: { range: r, interests: p, more, ...target } });
      setRes(d);
      if (d.last) setMsg({ text: "That’s all the ideas for these picks. Try different interests for more." });
    } catch (e) { setMsg({ text: e.message, err: true }); }
    setBusy("");
  }
  async function add(i) {
    setAdded(a => ({ ...a, [i.title]: "…" }));
    try {
      const w = { title: i.title, price: i.price, url: i.link, description: "", priority: 3, image: i.images && i.images[0] ? i.images[0].src : "" };
      const r = addItem ? await addItem(w) : await api("/api/wishlist", { body: w });
      setAdded(a => ({ ...a, [i.title]: "done" }));
      onAdded && onAdded(r.items);
    } catch (e) { setAdded(a => ({ ...a, [i.title]: "" })); setMsg({ text: e.message, err: true }); }
  }
  const reopen = s => { setRange(s.range); setPicks(s.interests); go(false, s.range, s.interests); };
  const label = id => (st.ranges.find(r => r.id === id) || {}).label || (st.labels || {})[id] || id;
  const earlier = Object.values(Object.fromEntries((st.saved || []).map(s => [s.range + "|" + s.interests.join(","), s]))).slice(0, 4);
  const n = Object.values(added).filter(v => v === "done").length;

  if (!open) return (
    <div className={"wb-cta" + (empty ? " big" : "")} ref={top}>
      <span className="wb-elf" aria-hidden="true">🧝</span>
      <div><b>{who ? (empty ? `Not sure what to put on ${who}’s list?` : `More ideas for ${who}?`) : empty ? "Not sure what to ask for?" : "Need more ideas?"}</b>
        <span>{who ? `Pick a budget and what ${who} is into. Santa’s elf suggests things for the list.` : "Pick a budget and what you’re into. Santa’s elf suggests things for your list."}</span></div>
      <button className="btn gold" onClick={() => setOpen(true)}>{who ? `Help me build ${who}’s list` : "Help me build my list"}</button>
    </div>
  );

  return (
    <div className="wb" ref={top}>
      <div className="row between"><h3 className="wb-title"><span aria-hidden="true">🧝</span> {who ? `Help me build ${who}’s list` : "Help me build my list"}</h3>
        <button className="linkbtn" onClick={() => setOpen(false)}>Close</button></div>
      <p className="wb-q">1. {who ? "What should the family spend?" : "What should your Santa spend?"}</p>
      {st.market && <p className="hint wb-where">Prices in {st.market.currency}, from shops in {st.market.name}.{" "}
        {st.market.set ? <a href="/profile#country">Change country</a> : <a href="/profile#country">Not in {st.market.name}? Add your country</a>}</p>}
      <div className="toggles">{st.ranges.map(r => <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>)}</div>
      <p className="wb-q">2. {who ? `What is ${who} into?` : "What are you into?"} <span className="muted">Pick up to 4</span></p>
      <div className="toggles">{chips.map(t => <button key={t} type="button" aria-pressed={picks.includes(t)} disabled={!picks.includes(t) && picks.length >= 4} onClick={() => toggle(t)}>{t}</button>)}</div>
      <div className="addrow">
        <input aria-label="Add your own" placeholder={who ? "Something else, e.g. Unicorns" : "Something else, e.g. Board games"} maxLength={30} value={custom}
          onChange={e => setCustom(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
        <button type="button" className="btn" onClick={addCustom} disabled={picks.length >= 4}>Add</button>
      </div>
      <button className="btn red wide" disabled={!range || !picks.length || !!busy} onClick={() => go(false)}>{busy === "go" ? "The elf is thinking…" : "Show me ideas"}</button>
      {earlier.length > 0 && !res && <div className="wb-earlier"><span>Your earlier ideas:</span>
        {earlier.map(s => <button key={s.range + s.interests.join()} className="linkbtn" onClick={() => reopen(s)}>{label(s.range)} · {s.interests.join(", ")}</button>)}</div>}
      <Msg m={msg} />
      {res && <>
        <ul className="wb-ideas">{res.ideas.map(i => <li key={i.title} className={i.images && i.images.length ? "has-pic" : ""}>
          {/* A picture of this kind of thing (openly licensed, from Wikimedia Commons), not the exact product. */}
          {i.images && i.images.length > 0 && <figure className={"wb-pics" + (i.images.length > 1 ? " two" : "")}>
            {i.images.map(p => <img key={p.src} src={p.src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = "none"; }} />)}
            <figcaption>Example photo · <a href={i.images[0].page} target="_blank" rel="noopener noreferrer" className="notranslate">{i.images[0].credit}</a></figcaption>
          </figure>}
          <div className="wb-body"><b>{i.title}</b><span className="wb-price">{i.price}</span>{i.why && <small>{i.why}</small>}
            <a href={i.link} target="_blank" rel="noopener noreferrer" className="wb-shop">Look on {i.store} ↗</a></div>
          {added[i.title] === "done" ? <span className="wb-added">Added ✓</span>
            : <button className="btn sm red" disabled={added[i.title] === "…"} onClick={() => add(i)}>{added[i.title] === "…" ? "Adding…" : who ? `Add to ${who}’s list` : "Add to my list"}</button>}
        </li>)}</ul>
        <div className="row wb-foot">
          {!res.last && <button className="btn" disabled={!!busy} onClick={() => go(true)}>{busy === "more" ? "Finding more…" : "More ideas"}</button>}
          {n > 0 && <span className="wb-count">{n} added to {who ? `${who}’s` : "your"} wishlist 🎄</span>}
        </div>
      </>}
    </div>
  );
}

// One box for a first wish: paste a shop link or just type an idea.
export function QuickWish({ onAdded }) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function add(e) {
    e.preventDefault();
    const s = v.trim();
    if (!s) return;
    setBusy(true); setMsg(null);
    try {
      let item = { title: s, priority: 3 }, shopDown = false;
      if (/^https?:\/\//i.test(s)) {
        try { const p = await api("/api/wishlist/preview", { body: { url: s } }); shopDown = !!p.note; const { note, partial, ...w } = p; item = { ...w, url: p.url || s, title: p.title || s.replace(/^https?:\/\/(www\.)?/, "").slice(0, 80), priority: 3 }; }
        catch { item = { url: s, title: s.replace(/^https?:\/\/(www\.)?/, "").split(/[/?#]/)[0], priority: 3 }; }
      }
      const r = await api("/api/wishlist", { body: item });
      setV(""); setMsg({ text: shopDown
        ? `Added “${item.title.slice(0, 60)}” 🎁 That shop’s site didn’t answer, so we guessed the name from the link. You can fix it and add a price on your wishlist.`
        : `Added “${item.title.slice(0, 60)}” 🎁 Add another, or carry on.` });
      onAdded && onAdded(r.items);
    } catch (err) { setMsg({ text: err.message, err: true }); }
    setBusy(false);
  }
  return (
    <form className="quickwish" onSubmit={add}>
      <label htmlFor="qw">Add one thing you’d love</label>
      <div className="addrow">
        <input id="qw" value={v} maxLength={1000} onChange={e => setV(e.target.value)} placeholder="Paste a shop link, or type an idea" />
        <button className="btn red" disabled={busy || !v.trim()}>{busy ? "Adding…" : "Add"}</button>
      </div>
      <Msg m={msg} />
    </form>
  );
}
