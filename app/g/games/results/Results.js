"use client";
import { useEffect, useState } from "react";
import Scene from "../../../components/Scene";
import { api } from "../../../components/ui";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import "../../groups.css";
import "./results.css";

// Results (13 Dec 2026): every finished live game in the group, newest first, so anyone can look back at what happened.
// Since 21 Dec 2026 results are no longer listed on Home and Games: the 🏆 in the Games bar opens the latest ones (with a count of today's).
const MEDAL = ["🥇", "🥈", "🥉"];
const when = iso => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = iso => new Date(iso).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export function ResultCard({ r, slug, open = true }) {
  return (
    <article className="rs-card" id={`r-${r.id}`}>
      <header className="rs-head">
        <span className="rs-emoji" aria-hidden="true">{r.emoji}</span>
        <span className="rs-title"><b>{r.name && r.name !== r.game ? `${r.game}: ${r.name}` : r.game}</b><small>{when(r.endedAt)}{r.how ? ` · ${r.how}` : ""}</small></span>
      </header>
      <p className="rs-headline">🏆 {r.headline}</p>
      {open && r.podium && r.podium.length > 0 && <ol className="rs-podium">{r.podium.map((p, i) => {
        // Places by score: ties share a place, and nobody gets a medal for nothing.
        const place = 1 + r.podium.filter(x => x.score > p.score).length;
        return <li key={i}>
        <span className="rs-place">{p.score > 0 ? MEDAL[place - 1] || place : "·"}</span><b>{p.name}</b>
        <em>{Number(p.score).toLocaleString("en")} {p.unit}{p.net != null && p.net !== 0 ? ` (${p.net > 0 ? "+" : ""}${p.net.toLocaleString("en")})` : ""}</em>
      </li>; })}</ol>}
      {open && r.lines && r.lines.length > 0 && <ul className="rs-lines">{r.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
    </article>
  );
}

export default function Results({ slug }) {
  const [list, setList] = useState(null), [err, setErr] = useState(null), [more, setMore] = useState(false), [busy, setBusy] = useState(false), [group, setGroup] = useState(null);
  const load = before => api(`/api/groups/${slug}/results${before ? `?before=${encodeURIComponent(before)}` : ""}`).then(r => {
    setGroup(r.group); setMore(r.more); setList(l => before ? [...(l || []), ...r.results.filter(x => !(l || []).some(y => y.kind === x.kind && y.id === x.id))] : r.results);
  }).catch(e => setErr(e.message));
  useEffect(() => { load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (list && location.hash) { const el = document.querySelector(location.hash); if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("rs-flash"); } } }, [list]);
  const groups = [];
  (list || []).forEach(r => { const d = day(r.endedAt); const last = groups[groups.length - 1]; if (last && last.d === d) last.items.push(r); else groups.push({ d, items: [r] }); });
  return (
    <div className="g-inner">
      <Wayfinder crumbs={[{ label: group ? group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: "Results" }]} />
      <Scene compact slim><h1>🏆 Results</h1><p className="lede">Every finished game in the group: who won, and the scores.</p></Scene>
      <main className="page rs-page">
        {err && <section className="card"><h2>Can’t open the results</h2><p>{err}</p></section>}
        {!list && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Polishing the trophies…</span></p></section>}
        {list && !list.length && <section className="card center"><h2>No results yet</h2><p className="muted">When a live game (Tombola, Sketch &amp; Guess, cards, party games, Genius 10, Word Tiles or the Daily Spin) ends, its results appear here.</p><a className="btn red" href={groupHref(slug, "games")}>Start a game</a></section>}
        {groups.map(gr => <section key={gr.d} className="rs-day"><h2 className="rs-date">{gr.d}</h2>{gr.items.map(r => <ResultCard key={r.kind + r.id} r={r} slug={slug} />)}</section>)}
        {more && <button className="btn wide" disabled={busy} onClick={async () => { setBusy(true); await load(list[list.length - 1].endedAt); setBusy(false); }}>{busy ? "Loading…" : "Show older results"}</button>}
      </main>
      <GroupTabLinks slug={slug} />
    </div>
  );
}

// On Home and Games: results from the last 24 hours, then they're only on the Results page.
// A Live Tombola already shows its own result strip for its first 12 hours, so it joins here after that.
export function ResultsStrip({ slug }) {
  const [list, setList] = useState([]);
  useEffect(() => {
    let dead = false;
    const go = () => api(`/api/groups/${slug}/results?hours=24`).then(r => { if (!dead) setList(r.results || []); }).catch(() => {});
    go(); const t = setInterval(go, 60000);
    return () => { dead = true; clearInterval(t); };
  }, [slug]);
  const show = list.filter(r => !(r.kind === "tombola" && Date.now() - Date.parse(r.endedAt) < 12 * 3600e3));
  if (!show.length) return null;
  return (
    <div className="rs-strip">
      {show.map(r => <a key={r.kind + r.id} className="rs-mini" href={`/g/${slug}/results#r-${r.id}`}>
        <span className="rs-emoji" aria-hidden="true">{r.emoji}</span>
        <span className="rs-mini-text"><small>{r.game} · finished {new Date(r.endedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</small><b>🏆 {r.headline}</b></span>
        <span className="btn gold sm">Results</span>
      </a>)}
    </div>
  );
}
