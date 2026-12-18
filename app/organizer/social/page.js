"use client";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, Msg } from "../../components/ui";
import "../traffic/traffic.css";
import "../giveaway/giveaway.css";
import "./social.css";

// Organizer panel → Social analytics (super organizer only, 16 Dec 2026). Instagram account numbers by day, every reel
// with its numbers and verdict, and visits to the site that came from Instagram. Spec: project doc batch-social-analytics.md.
const RANGES = [[7, "7 days"], [30, "30 days"], [90, "90 days"]];
const n = v => v == null ? "–" : Number(v).toLocaleString("en-GB");
const ist = (offset = 0) => new Date(Date.now() + 5.5 * 36e5 - offset * 864e5).toISOString().slice(0, 10);
const label = d => d ? new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "–";
const VERDICT = { "too early": "Too early", winner: "Winner", average: "Average", flop: "Flop" };
const COLS = [["posted_on", "Date"], ["plays", "Plays"], ["likes", "Likes"], ["comments", "Comments"], ["shares", "Shares"], ["saves", "Saves"], ["reach", "Reach"], ["follows", "Follows"]];

function FollowerChart({ daily, visits, days }) {
  const pts = useMemo(() => {
    const f = Object.fromEntries(daily.map(d => [d.day, d.followers]));
    const v = Object.fromEntries(visits.map(d => [d.day, d.visitors]));
    const out = []; let last = null;
    const first = daily.find(d => d.followers != null);
    for (let i = days - 1; i >= 0; i--) { const k = ist(i); if (f[k] != null) last = f[k]; else if (first && k < first.day) last = null; out.push({ day: k, followers: f[k] ?? last, real: f[k] != null, visitors: v[k] || 0 }); }
    return out;
  }, [daily, visits, days]);
  const W = 720, H = 200, L = 38, R = 12, T = 14, B = 26;
  const fmax = Math.max(10, ...pts.map(p => p.followers || 0));
  const vmax = Math.max(4, ...pts.map(p => p.visitors));
  const x = i => L + (pts.length === 1 ? 0 : (i * (W - L - R)) / (pts.length - 1));
  const y = (v, m) => T + (H - T - B) * (1 - v / m);
  const line = pts.map((p, i) => p.followers == null ? null : `${x(i).toFixed(1)},${y(p.followers, fmax).toFixed(1)}`).filter(Boolean);
  const every = Math.ceil(pts.length / 6);
  const bw = Math.max(2, (W - L - R) / pts.length - 3);
  return (
    <div className="tr-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Followers by day and visits from Instagram over ${days} days`}>
        {[0, .5, 1].map(f => <g key={f}><line x1={L} x2={W - R} y1={y(fmax * f, fmax)} y2={y(fmax * f, fmax)} className="grid" /><text x={L - 6} y={y(fmax * f, fmax) + 4} textAnchor="end" className="ax">{Math.round(fmax * f)}</text></g>)}
        {pts.map((p, i) => p.visitors > 0 && <rect key={p.day} x={x(i) - bw / 2} width={bw} y={y(p.visitors, vmax) } height={H - B - y(p.visitors, vmax)} className="so-bar"><title>{`${label(p.day)}: ${p.visitors} visitors from Instagram`}</title></rect>)}
        {line.length > 1 && <polyline points={line.join(" ")} className="ln" />}
        {pts.map((p, i) => p.real && <circle key={p.day} cx={x(i)} cy={y(p.followers, fmax)} r="3.5" className="dot"><title>{`${label(p.day)}: ${p.followers} followers`}</title></circle>)}
        {pts.map((p, i) => (i % every === 0 || i === pts.length - 1) && <text key={"l" + p.day} x={x(i)} y={H - 6} textAnchor={i === pts.length - 1 ? "end" : i === 0 ? "start" : "middle"} className="ax">{label(p.day)}</text>)}
      </svg>
      <p className="so-legend"><span className="so-key ln" /> Followers (dots: days counted) <span className="so-key bar" /> Visitors to the site from Instagram</p>
    </div>
  );
}

function Field({ name, label: l, type = "number", value, set, wide }) {
  return <label className={"so-f" + (wide ? " wide" : "")}><span>{l}</span>
    {type === "textarea" ? <textarea name={name} value={value ?? ""} onChange={e => set(name, e.target.value)} rows={2} />
      : <input name={name} type={type} inputMode={type === "number" ? "numeric" : undefined} value={value ?? ""} onChange={e => set(name, e.target.value)} />}</label>;
}

export default function Social() {
  const [session] = useSession();
  const [days, setDays] = useState(30);
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [sort, setSort] = useState(["posted_on", -1]);
  const [day, setDay] = useState({ day: ist() });
  const [post, setPost] = useState({ verdict: "too early" });
  const [paste, setPaste] = useState("");
  const [msg, setMsg] = useState(null);
  const load = () => api(`/api/admin/social?days=${days}`).then(setD).catch(e => setErr(e.message));
  useEffect(() => { if (session && session.isSuper) load(); }, [session, days]);
  const send = async (b, ok, reset) => { setMsg(null); try { const r = await api("/api/admin/social", { body: b }); setMsg({ text: typeof ok === "function" ? ok(r) : ok }); reset && reset(); load(); } catch (e) { setMsg({ text: e.message, err: true }); } };

  const k = useMemo(() => {
    if (!d) return null;
    const since = ist(days), before = ist(days * 2);
    const withF = d.daily.filter(x => x.followers != null);
    const lastF = withF[withF.length - 1];
    const atStart = [...withF].reverse().find(x => x.day <= since) || withF[0];
    const inP = d.posts.filter(p => p.posted_on && p.posted_on > since);
    const avg = (arr, f) => { const v = arr.map(p => p[f]).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const v = d.visits.filter(x => x.day > since).reduce((a, x) => a + x.visitors, 0);
    const vb = d.visits.filter(x => x.day > before && x.day <= since).reduce((a, x) => a + x.visitors, 0);
    return { followers: lastF ? lastF.followers : null, fDay: lastF && lastF.day, gain: lastF && atStart ? lastF.followers - atStart.followers : null, posts: inP.length,
      plays: avg(inP, "plays"), shares: avg(inP, "shares"), visits: v, visitsBefore: vb, signups: d.signups.now };
  }, [d, days]);

  const rows = useMemo(() => {
    if (!d) return [];
    const [f, dir] = sort;
    return [...d.posts].sort((a, b) => { const x = a[f], y = b[f]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
  }, [d, sort]);
  const ranked = useMemo(() => {
    if (!d) return { best: [], worst: [] };
    const w = d.posts.filter(p => p.plays >= 50 && (p.shares != null || p.saves != null)).map(p => ({ ...p, score: Math.round((((p.shares || 0) + (p.saves || 0)) / p.plays) * 1000) })).sort((a, b) => b.score - a.score);
    return { best: w.slice(0, 3), worst: w.slice(-3).reverse().filter(p => !w.slice(0, 3).includes(p)) };
  }, [d]);
  const setF = (s, set) => (name, v) => set(x => ({ ...x, [name]: v }));
  const kt = (lbl, value, sub) => <div className="stat"><small>{lbl}</small><b>{value}</b><span>{sub}</span></div>;
  const pick = p => { setPost({ ...p, url: p.url || "", key: p.key }); document.getElementById("so-post")?.scrollIntoView({ behavior: "smooth" }); };

  return (
    <AdminShell session={session} active="social" title="Social analytics" crumb="Instagram" next="/organizer/social"
      actions={<div className="seg-a" role="group" aria-label="Period">{RANGES.map(([v, l]) => <button key={v} className={"btn sm" + (days === v ? " red" : "")} aria-pressed={days === v} onClick={() => setDays(v)}>{l}</button>)}</div>}>
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        {err && <p className="flag">{err}</p>}
        <p className="tr-note">@santassecretspace on Instagram. Account numbers and reel numbers are written in by hand (or by the daily Instagram task) with the forms at the bottom; visits come from the site's own visit log. Nothing about players goes to Instagram.</p>
        <div className="a-stats tr-kpis">
          {kt("Followers", k ? n(k.followers) : "–", k && k.fDay ? `on ${label(k.fDay)}${k.gain != null ? ` · ${k.gain >= 0 ? "+" : ""}${k.gain} in ${days} days` : ""}` : "")}
          {kt("Reels posted", k ? n(k.posts) : "–", `in ${days} days`)}
          {kt("Plays per reel", k ? n(k.plays) : "–", "average, where counted")}
          {kt("Shares per reel", k ? n(k.shares) : "–", "average, where counted")}
          {kt("Site visitors from Instagram", k ? n(k.visits) : "–", k ? `${n(k.visitsBefore)} the ${days} days before` : "")}
          {kt("Signed-in people from Instagram", k ? n(k.signups) : "–", "first visit came from Instagram")}
        </div>
        <section className="panel">
          <div className="panel-head"><div><h2>Followers and visits</h2><p>India time.</p></div></div>
          {d ? <FollowerChart daily={d.daily} visits={d.visits} days={days} /> : <p className="empty">Loading…</p>}
        </section>
        <div className="tr-grid">
          <section className="panel tr-panel"><div className="panel-head"><div><h2>Best reels</h2><p>Shares + saves per 1,000 plays (50+ plays).</p></div></div>
            {!d ? <p className="empty">Loading…</p> : !ranked.best.length ? <p className="empty">Not enough numbers yet.</p> :
              <ol className="so-rank">{ranked.best.map(p => <li key={p.key}><b>{p.title}</b><span>{p.score} per 1,000 · {n(p.plays)} plays</span>{p.learned ? <em>{p.learned}</em> : null}</li>)}</ol>}
          </section>
          <section className="panel tr-panel"><div className="panel-head"><div><h2>Weakest reels</h2><p>Same measure, lowest first.</p></div></div>
            {!d ? <p className="empty">Loading…</p> : !ranked.worst.length ? <p className="empty">Not enough numbers yet.</p> :
              <ol className="so-rank">{ranked.worst.map(p => <li key={p.key}><b>{p.title}</b><span>{p.score} per 1,000 · {n(p.plays)} plays</span>{p.learned ? <em>{p.learned}</em> : null}</li>)}</ol>}
          </section>
        </div>
        <section className="panel">
          <div className="panel-head"><div><h2>Every reel</h2><p>Tap a column to sort. Tap a reel to update its numbers.</p></div></div>
          {!d ? <p className="empty">Loading…</p> :
            <div className="gv-scroll"><table className="tr-table so-table">
              <thead><tr><th>Reel</th>{COLS.map(([f, l]) => <th key={f} className={f === "posted_on" ? "" : "num"}><button className="so-sort" aria-sort={sort[0] === f ? (sort[1] > 0 ? "ascending" : "descending") : "none"} onClick={() => setSort([f, sort[0] === f ? -sort[1] : -1])}>{l}{sort[0] === f ? (sort[1] > 0 ? " ▲" : " ▼") : ""}</button></th>)}<th>Verdict</th><th>What we learned</th></tr></thead>
              <tbody>{rows.map(p => <tr key={p.key}>
                <td className="so-title"><button className="linkbtn" onClick={() => pick(p)}>{p.title}</button>{p.url && <a href={p.url} target="_blank" rel="noopener" className="so-open">Open</a>}<small>{p.pillar}</small></td>
                <td>{label(p.posted_on)}</td>
                {COLS.slice(1).map(([f]) => <td key={f} className="num">{n(p[f])}</td>)}
                <td><span className={"so-v " + p.verdict.replace(" ", "-")}>{VERDICT[p.verdict] || p.verdict}</span></td>
                <td className="so-learn">{p.learned}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
        <Msg m={msg} />
        <div className="so-forms">
          <section className="panel" id="so-day">
            <h2>Log a day's numbers</h2>
            <p className="tr-note">From Instagram's profile and Insights. Saving the same date again replaces it (the old numbers are kept in the log).</p>
            <form className="so-grid" onSubmit={e => { e.preventDefault(); send({ action: "day", ...day }, "Saved.", () => setDay({ day: ist() })); }}>
              <Field name="day" label="Date" type="date" value={day.day} set={setF(day, setDay)} />
              <Field name="followers" label="Followers" value={day.followers} set={setF(day, setDay)} />
              <Field name="following" label="Following" value={day.following} set={setF(day, setDay)} />
              <Field name="posts" label="Posts" value={day.posts} set={setF(day, setDay)} />
              <Field name="reach_7d" label="Reach (7 days)" value={day.reach_7d} set={setF(day, setDay)} />
              <Field name="profile_visits" label="Profile visits" value={day.profile_visits} set={setF(day, setDay)} />
              <Field name="link_taps" label="Link taps" value={day.link_taps} set={setF(day, setDay)} />
              <Field name="notes" label="Notes" type="textarea" value={day.notes} set={setF(day, setDay)} wide />
              <button className="btn red" type="submit">Save the day</button>
            </form>
          </section>
          <section className="panel" id="so-post">
            <h2>Add or update a reel</h2>
            <p className="tr-note">Paste the reel's link; if it's already listed, only the fields you fill change.</p>
            <form className="so-grid" onSubmit={e => { e.preventDefault(); send({ action: "post", ...post }, "Saved.", () => setPost({ verdict: "too early" })); }}>
              <Field name="url" label="Instagram link" type="url" value={post.url} set={setF(post, setPost)} wide />
              <Field name="title" label="Title" type="text" value={post.title} set={setF(post, setPost)} wide />
              <Field name="posted_on" label="Posted on" type="date" value={post.posted_on} set={setF(post, setPost)} />
              <Field name="pillar" label="Kind (gift list, office humour…)" type="text" value={post.pillar} set={setF(post, setPost)} />
              <Field name="hook" label="Hook (first line on screen)" type="text" value={post.hook} set={setF(post, setPost)} wide />
              {COLS.slice(1).map(([f, l]) => <Field key={f} name={f} label={l} value={post[f]} set={setF(post, setPost)} />)}
              <label className="so-f"><span>Verdict</span><select name="verdict" value={post.verdict} onChange={e => setPost(x => ({ ...x, verdict: e.target.value }))}>{Object.entries(VERDICT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <Field name="learned" label="What we learned" type="textarea" value={post.learned} set={setF(post, setPost)} wide />
              {post.key && !post.url && <input type="hidden" name="key" value={post.key} />}
              <button className="btn red" type="submit">Save the reel</button>
            </form>
          </section>
          <section className="panel">
            <h2>Paste rows</h2>
            <p className="tr-note">Copy rows from a spreadsheet (the header row too): a Daily table (Date, Followers, Following, Posts…) or a Posts table (Date, Post, Pillar, Hook, Plays…).</p>
            <textarea className="so-paste" value={paste} onChange={e => setPaste(e.target.value)} rows={5} aria-label="Rows to paste" />
            <button className="btn" disabled={!paste.trim()} onClick={() => send({ action: "paste", text: paste }, r => `Saved ${r.saved} rows.`, () => setPaste(""))}>Save the rows</button>
          </section>
        </div>
      </>}
    </AdminShell>
  );
}
