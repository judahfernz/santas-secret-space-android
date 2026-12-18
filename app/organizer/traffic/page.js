"use client";
import { useEffect, useMemo, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession } from "../../components/ui";
import "./traffic.css";

const RANGES = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]];
const n = v => Number(v || 0).toLocaleString("en-GB");
const dur = ms => { const s = Math.round((ms || 0) / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`; };
const delta = (a, b) => { if (!b) return null; const d = Math.round(((a - b) / b) * 100); return { d, text: `${d >= 0 ? "▲" : "▼"} ${Math.abs(d)}%` }; };
const PAGE = { "/": "Landing page", "/how": "How it works", "/blog": "Blog", "/c/(invite)": "Secret Santa invite pages", "/g/(group)": "Group pages", "/g/join/(invite)": "Group invite links",
  "/g/(group)/game": "Game pages", "/signin": "Sign in", "/profile": "Profile", "/groups": "My groups", "/go": "Find my Secret Santa" };
let regionNames = null;
const country = c => { if (!/^[A-Z]{2}$/.test(c || "")) return c; try { regionNames ||= new Intl.DisplayNames(["en"], { type: "region" }); return regionNames.of(c) || c; } catch { return c; } };
const pageName = (p, title) => PAGE[p] || (p.startsWith("/blog/") ? (title || p).replace(/ · Santa’s Secret Space$/, "") : p);

// Daily visitors as a single line, with a crosshair and tooltip on hover.
function Line({ daily, days }) {
  const [hover, setHover] = useState(null);
  const pts = useMemo(() => {
    const map = Object.fromEntries((daily || []).map(x => [x.day, x]));
    const out = [];
    const span = Math.max(days, 1);
    for (let i = span - 1; i >= 0; i--) {
      const k = new Date(Date.now() + 5.5 * 36e5 - i * 864e5).toISOString().slice(0, 10);
      out.push({ day: k, visitors: (map[k] || {}).visitors || 0, views: (map[k] || {}).views || 0 });
    }
    return out;
  }, [daily, days]);
  const W = 720, H = 190, L = 36, R = 12, T = 14, B = 26;
  const max = Math.max(4, ...pts.map(p => p.visitors));
  const step = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 2 : 1);
  const top = Math.ceil(max / step) * step;
  const x = i => L + (pts.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (pts.length - 1));
  const y = v => T + (H - T - B) * (1 - v / top);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.visitors).toFixed(1)}`).join("");
  const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
  const label = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const every = Math.ceil(pts.length / 6);
  const move = e => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const i = Math.round(((px - L) / (W - L - R)) * (pts.length - 1)); setHover(Math.max(0, Math.min(pts.length - 1, i))); };
  const hp = hover != null ? pts[hover] : null;
  return (
    <div className="tr-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Visitors per day over ${days} days`} onMouseMove={move} onMouseLeave={() => setHover(null)}>
        {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 4} textAnchor="end" className="ax">{v}</text></g>)}
        {pts.map((p, i) => ((i % every === 0 && pts.length - 1 - i >= every / 2) || i === pts.length - 1) && <text key={p.day} x={x(i)} y={H - 6} textAnchor={i === pts.length - 1 && pts.length > 1 ? "end" : i === 0 && pts.length > 1 ? "start" : "middle"} className="ax">{label(p.day)}</text>)}
        <path d={path} className="ln" />
        {pts.length <= 31 && pts.map((p, i) => <circle key={p.day} cx={x(i)} cy={y(p.visitors)} r={hover === i ? 5 : 3} className="dot" />)}
        {hp && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cross" />}
      </svg>
      {hp && <div className="tr-tip" style={{ left: `${(x(hover) / W) * 100}%` }}><b>{label(hp.day)}</b><span>{n(hp.visitors)} visitors</span><span>{n(hp.views)} page views</span></div>}
    </div>
  );
}

// A ranked list with a thin bar for share of the top value.
function Ranked({ title, sub, rows, value, cols, empty = "No visits yet in this period.", labelOf = r => r.label }) {
  const max = Math.max(1, ...(rows || []).map(r => r[value] || 0));
  return (
    <section className="panel tr-panel">
      <div className="panel-head"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div></div>
      {!rows ? <p className="empty">Loading…</p> : !rows.length ? <p className="empty">{empty}</p> :
        <table className="tr-table"><thead><tr><th>{cols[0]}</th>{cols.slice(1).map(c => <th key={c[0]} className="num">{c[1]}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>
            <td><span className="tr-l">{labelOf(r)}</span><i className="tr-bar" style={{ width: `${Math.max(2, ((r[value] || 0) / max) * 100)}%` }} aria-hidden="true" /></td>
            {cols.slice(1).map(c => <td key={c[0]} className="num">{typeof c[2] === "function" ? c[2](r) : n(r[c[0]])}</td>)}
          </tr>)}</tbody></table>}
    </section>
  );
}

export default function Traffic() {
  const [session] = useSession();
  const [days, setDays] = useState(30);
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (session && session.isSuper) { setD(null); api(`/api/admin/traffic?days=${days}`).then(setD).catch(e => setErr(e.message)); } }, [session, days]);
  const t = d && d.totals, p = d && d.previous;
  const k = (label, value, sub, dl) => <div className="stat"><small>{label}</small><b>{value}</b><span>{dl && <em className={dl.d >= 0 ? "up" : "down"}>{dl.text}</em>} {sub}</span></div>;
  const hours = useMemo(() => { const m = Object.fromEntries(((d && d.hours) || []).map(h => [h.hour, h.views])); return Array.from({ length: 24 }, (_, h) => ({ h, v: m[h] || 0 })); }, [d]);
  const hmax = Math.max(1, ...hours.map(h => h.v));

  return (
    <AdminShell session={session} active="traffic" title="Traffic" crumb="Website" next="/organizer/traffic"
      actions={<div className="seg-a" role="group" aria-label="Period">{RANGES.map(([v, l]) => <button key={v} className={"btn sm" + (days === v ? " red" : "")} aria-pressed={days === v} onClick={() => setDays(v)}>{l}</button>)}</div>}>
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        {err && <p className="flag">{err}</p>}
        <p className="tr-note">Visits to the public site: the landing page, guides, how it works, and invite pages (counted by kind, never by name). No cookies; a random id in each browser. Bots are left out. Times are India time.{t ? ` ${n(t.live)} on the site in the last 30 minutes.` : ""}</p>
        <div className="a-stats tr-kpis">
          {k("Visitors", t ? n(t.visitors) : "–", t ? `${n(t.new_visitors)} new` : "", t && p && delta(t.visitors, p.visitors))}
          {k("Visits", t ? n(t.sessions) : "–", t ? `${t.viewsPerSession} pages each` : "", t && p && delta(t.sessions, p.sessions))}
          {k("Page views", t ? n(t.views) : "–", "", t && p && delta(t.views, p.views))}
          {k("Left after one page", t ? `${t.bounceRate}%` : "–", "of visits")}
          {k("Time on a page", t ? dur(t.avgTimeMs) : "–", t ? `average · median ${dur(t.medianTimeMs)}` : "")}
          {k("Signed up or in", t ? n(t.signedUp) : "–", t ? `${t.conversion}% of visitors · ${n(t.accounts)} new accounts` : "")}
        </div>
        <section className="panel">
          <div className="panel-head"><div><h2>Visitors per day</h2><p>People, counted once per day each.</p></div></div>
          {d ? <Line daily={d.daily} days={days} /> : <p className="empty">Loading…</p>}
        </section>
        <div className="tr-grid">
          <Ranked title="Channels" sub="How visits started." rows={d && d.channels} value="sessions" cols={["Channel", ["sessions", "Visits"], ["visitors", "Visitors"]]} />
          <Ranked title="Sources" sub="Google, WhatsApp, a website…" rows={d && d.sources} value="sessions" cols={["Source", ["channel", "Channel", r => r.channel], ["sessions", "Visits"]]} />
          <Ranked title="Landing pages" sub="Where visits began." rows={d && d.landing} value="sessions" labelOf={r => pageName(r.label)} cols={["Page", ["sessions", "Visits"], ["bounced", "Left at once", r => `${r.sessions ? Math.round((r.bounced / r.sessions) * 100) : 0}%`]]} />
          <Ranked title="Most viewed pages" rows={d && d.pages} value="views" labelOf={r => pageName(r.label, r.title)} cols={["Page", ["views", "Views"], ["visitors", "Visitors"]]} />
          <Ranked title="Referring websites" sub="The site a visitor clicked from." rows={d && d.referrers} value="sessions" cols={["Website", ["sessions", "Visits"]]} empty="No referring websites yet." />
          <Ranked title="Campaigns" sub="Links tagged with utm_campaign." rows={d && d.campaigns} value="sessions" cols={["Campaign", ["source", "Source / medium", r => [r.source, r.medium].filter(Boolean).join(" / ")], ["sessions", "Visits"]]}
            empty="No tagged links yet. Add ?utm_source=…&utm_campaign=… to links you share." />
          <Ranked title="Guides read" rows={d && d.blog} value="views" labelOf={r => pageName(r.label, r.title)} cols={["Guide", ["views", "Views"], ["visitors", "Readers"]]} empty="No guide visits yet." />
          <Ranked title="New accounts by first source" sub="Where people who signed up first came from." rows={d && d.signupSources} value="accounts" cols={["First source", ["accounts", "Accounts"]]} empty="No new accounts in this period." />
          <Ranked title="Button clicks" sub="Start buttons on the landing page and guides." rows={d && d.clicks} value="clicks" cols={["Button", ["clicks", "Clicks"], ["visitors", "Visitors"]]} empty="No clicks yet." />
          <Ranked title="Countries" rows={d && d.countries} value="visitors" labelOf={r => country(r.label)} cols={["Country", ["visitors", "Visitors"]]} />
          <Ranked title="Cities" rows={d && d.cities} value="visitors" labelOf={r => r.label.replace(/, ([A-Z]{2})$/, (m, c) => ", " + country(c))} cols={["City", ["visitors", "Visitors"]]} />
          <Ranked title="Devices" rows={d && d.devices} value="visitors" cols={["Device", ["visitors", "Visitors"]]} />
          <Ranked title="Operating systems" rows={d && d.oses} value="visitors" cols={["System", ["visitors", "Visitors"]]} />
          <Ranked title="Browsers" rows={d && d.browsers} value="visitors" cols={["Browser", ["visitors", "Visitors"]]} />
          <Ranked title="Languages" rows={d && d.langs} value="visitors" cols={["Language", ["visitors", "Visitors"]]} />
          <section className="panel tr-panel">
            <div className="panel-head"><div><h2>Time of day</h2><p>Page views by hour, India time.</p></div></div>
            {!d ? <p className="empty">Loading…</p> : <div className="tr-hours" role="img" aria-label="Page views by hour of day">{hours.map(h =>
              <div key={h.h} className="tr-hour" title={`${h.h}:00 – ${n(h.v)} views`}><i style={{ height: `${Math.max(2, (h.v / hmax) * 100)}%` }} /><small>{h.h % 6 === 0 ? `${h.h}h` : ""}</small></div>)}</div>}
          </section>
        </div>
      </>}
    </AdminShell>
  );
}
