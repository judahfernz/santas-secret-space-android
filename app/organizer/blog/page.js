"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, fmtDate, Msg } from "../../components/ui";

const SRC = { seed: "First five", "claude-daily": "Daily (Claude)", "claude-manual": "Written on request" };
const ACT = { published: "Published", hidden: "Hidden", shown: "Shown again", failed: "Couldn’t write" };

// Organizer panel → Blog (super organizer): the guides, their readers, the daily writer and the topics still to come.
export default function BlogAdmin() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [own, setOwn] = useState({ keyword: "", title: "", lang: "en" });
  const load = useCallback(() => api("/api/admin/blog").then(setD).catch(e => setMsg({ text: e.message, err: true })), []);
  useEffect(() => { if (session && session.isSuper) load(); }, [session, load]);
  async function act(body, label) {
    setBusy(label); setMsg(null);
    try { const r = await api("/api/admin/blog", { body }); if (r.post) setMsg({ text: `Published “${r.post.title}”.` }); await load(); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    setBusy(null);
  }
  const live = d ? d.posts.filter(p => !p.hidden).length : 0;
  return (
    <AdminShell session={session} active="blog" title="Blog" crumb="Website" next="/organizer/blog"
      actions={<a className="btn" href="/blog" target="_blank" rel="noopener">Open the blog</a>}>
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        <div className="a-stats">
          <div className="stat"><small>Guides live</small><b>{d ? live : "–"}</b><span>{d ? `${d.posts.length - live} hidden` : ""}</span></div>
          <div className="stat"><small>Views, all time</small><b>{d ? d.posts.reduce((n, p) => n + p.views, 0) : "–"}</b><span>{d ? `${d.posts.reduce((n, p) => n + p.week, 0)} this week` : ""}</span></div>
          <div className="stat"><small>Next daily guide</small><b>{d && d.upcoming[0] ? "Daily, 9:30" : "–"}</b><span>{d && d.upcoming[0] ? d.upcoming[0].title : "No topics left"}</span></div>
        </div>
        <Msg m={msg} />
        <section className="panel">
          <div className="panel-head"><div><h2>Guides</h2><p>Every day from about 9:30 am India time Claude writes and publishes a new guide in English and one in Norwegian (at /no/blog). Hiding one takes it off the blog and the sitemap; nothing is deleted.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : <div style={{ overflowX: "auto" }}><table className="org-table stack">
            <thead><tr><th>Guide</th><th>Published</th><th>Views</th><th>This week</th><th></th></tr></thead>
            <tbody>{d.posts.map(p => <tr key={p.id} style={p.hidden ? { opacity: .55 } : null}>
              <td data-l="Guide"><a href={`${p.lang === "nb" ? "/no" : ""}/blog/${p.slug}`} target="_blank" rel="noopener"><b>{p.emoji} {p.title}</b></a><div className="sub">{p.lang === "nb" ? "🇳🇴 Norsk · " : ""}{SRC[p.source] || p.source} · “{p.keyword}” · {p.minutes} min{p.hidden ? " · hidden" : ""}</div></td>
              <td data-l="Published" className="muted">{fmtDate(p.published_at, false)}</td>
              <td data-l="Views">{p.views}<span className="muted"> ({p.visitors} {p.visitors === 1 ? "reader" : "readers"})</span></td>
              <td data-l="This week">{p.week}</td>
              <td><button className="btn sm" disabled={!!busy} onClick={() => act({ action: p.hidden ? "show" : "hide", id: p.id }, p.id)}>{p.hidden ? "Show" : "Hide"}</button></td>
            </tr>)}</tbody>
          </table></div>}
        </section>
        <div className="ov-grid">
          <section className="panel">
            <div className="panel-head"><div><h2>Coming next</h2><p>The daily writer takes the first topic not yet covered.</p></div></div>
            {d && <ol className="ov-plain">{d.upcoming.map(t => <li key={t.keyword}><b>{t.title}</b><small>“{t.keyword}”</small></li>)}</ol>}
            <button className="btn red" disabled={!!busy || (d && !d.aiKey)} onClick={() => act({ action: "write" }, "write")}>{busy === "write" ? "Claude is writing… (up to a minute)" : "Write the next one now"}</button>
            <h3 className="g-sub" style={{ marginTop: "1.2rem" }}>Next Norwegian guides</h3>
            {d && d.upcomingNb && <ol className="ov-plain notranslate">{d.upcomingNb.slice(0, 5).map(t => <li key={t.keyword}><b>{t.title}</b><small>“{t.keyword}”</small></li>)}</ol>}
            <button className="btn" disabled={!!busy || (d && !d.aiKey)} onClick={() => act({ action: "write", lang: "nb" }, "write-nb")}>{busy === "write-nb" ? "Claude is writing… (up to a minute)" : "Write the next Norwegian one now"}</button>
          </section>
          <section className="panel">
            <div className="panel-head"><div><h2>Write about something else</h2><p>Give a search phrase and a working title.</p></div></div>
            <label className="first" htmlFor="bk">Search phrase</label>
            <input id="bk" maxLength={80} value={own.keyword} onChange={e => setOwn({ ...own, keyword: e.target.value })} placeholder="e.g. secret santa for book lovers" />
            <label htmlFor="bt">Working title</label>
            <input id="bt" maxLength={120} value={own.title} onChange={e => setOwn({ ...own, title: e.target.value })} placeholder="e.g. Secret Santa gifts for people who love books" />
            <label htmlFor="bl">Language</label>
            <select id="bl" value={own.lang} onChange={e => setOwn({ ...own, lang: e.target.value })}><option value="en">English</option><option value="nb">Norsk</option></select>
            <button className="btn" style={{ marginTop: ".8rem" }} disabled={!!busy || !own.keyword.trim() || !own.title.trim()} onClick={() => act({ action: "write", ...own }, "own")}>{busy === "own" ? "Writing…" : "Write and publish"}</button>
          </section>
        </div>
        <section className="panel">
          <div className="panel-head"><div><h2>Log</h2></div></div>
          {d && (d.log.length ? <ul className="ov-plain">{d.log.map((l, i) => <li key={i}><b>{ACT[l.action] || l.action}{l.title ? `: ${l.title}` : ""}</b><small>{fmtDate(l.at)}{l.by_email ? ` · ${l.by_email}` : ""}{l.action === "failed" ? ` · ${l.detail}` : ""}</small></li>)}</ul> : <p className="empty">Nothing yet.</p>)}
        </section>
      </>}
    </AdminShell>
  );
}
