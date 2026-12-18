"use client";
import { useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, fmtDate, Msg } from "../../components/ui";
import "./ai.css";

// Organizer panel → AI usage (super organizer, 11 Dec 2026): what Claude has cost, by feature and by day.
const $ = v => { const x = Number(v || 0); return x === 0 ? "$0" : x < 0.01 ? "<$0.01" : `$${x.toFixed(x < 10 ? 2 : 0)}`; };
const k = v => { const x = Number(v || 0); return x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `${Math.round(x / 1e3)}k` : String(x); };
const short = m => String(m || "").replace("claude-", "").replace(/-(\d)-(\d)$/, " $1.$2");

export default function AiUsage() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [cap, setCap] = useState("");
  const [msg, setMsg] = useState(null);
  const load = () => api("/api/admin/ai").then(r => { setD(r); setCap(r.month.cap ? String(r.month.cap) : ""); }).catch(e => setErr(e.message));
  useEffect(() => { if (session && session.isSuper) load(); }, [session]); // eslint-disable-line react-hooks/exhaustive-deps
  async function saveCap(e) {
    e.preventDefault(); setMsg(null);
    try { const r = await api("/api/admin/ai", { body: { cap: Number(cap || 0) } }); setMsg({ text: r.cap ? `Saved. Gift ideas pause once this month passes $${r.cap}.` : "Saved. No monthly cap." }); load(); }
    catch (x) { setMsg({ text: x.message, err: true }); }
  }
  // Last 30 days, one bar per day (all features together); hover a bar for the breakdown.
  const days = [];
  if (d) {
    const by = {};
    d.days.forEach(r => { (by[r.d] = by[r.d] || { cost: 0, parts: [] }); by[r.d].cost += Number(r.cost); by[r.d].parts.push(`${d.labels[r.feature] || r.feature}: ${$(r.cost)} (${r.calls})`); });
    for (let i = 29; i >= 0; i--) { const t = new Date(Date.now() + 5.5 * 36e5 - i * 864e5).toISOString().slice(0, 10); days.push({ d: t, ...(by[t] || { cost: 0, parts: [] }) }); }
  }
  const max = Math.max(0.0001, ...days.map(x => x.cost));
  const beforeTotal = d ? d.before.reduce((s, b) => s + b.cost, 0) : 0;
  return (
    <AdminShell session={session} active="ai" title="AI usage" crumb="Settings" next="/organizer/ai">
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        {err && <p className="flag">{err}</p>}
        {!d ? <section className="panel"><p className="empty">Loading…</p></section> : <>
          <div className="ai-tiles">
            <div><small>Today</small><b>{$(d.today.cost)}</b><span>{d.today.calls} calls</span></div>
            <div><small>Last 7 days</small><b>{$(d.week.cost)}</b><span>{d.week.calls} calls</span></div>
            <div><small>This month</small><b>{$(d.month.spend)}</b><span>{d.month.cap ? `cap $${d.month.cap}` : "no cap set"}</span></div>
            <div><small>Since tracking began</small><b>{$(d.all.cost)}</b><span>{d.first ? fmtDate(d.first) : "starts with the next call"}</span></div>
          </div>

          <section className="panel">
            <div className="panel-head"><div><h2>By feature, last 30 days</h2><p>Every call to Claude is recorded with the tokens it used. Cost is worked out from Anthropic’s list prices (Sonnet 5.5 $2 / $10, Haiku 5.5 $0.10 / $0.50 per million tokens in / out).</p></div></div>
            {d.features.length ? <table className="org-table stack ai-table"><thead><tr><th>Feature</th><th>Model now</th><th>Calls</th><th>Tokens in / out</th><th>Cost</th></tr></thead>
              <tbody>{d.features.map(f => <tr key={f.feature}><td data-l="Feature"><b>{f.label}</b>{f.failed ? <small className="ai-bad"> · {f.failed} failed</small> : null}{f.cut ? <small className="ai-bad"> · {f.cut} cut off</small> : null}</td>
                <td data-l="Model now">{short(d.models[f.feature] || f.model)}</td><td data-l="Calls">{f.calls}</td><td data-l="Tokens">{k(f.tin)} / {k(f.tout)}</td><td data-l="Cost"><b>{$(f.cost)}</b></td></tr>)}</tbody></table>
              : <p className="empty">No calls recorded yet. The first one appears here as soon as anyone uses the elf, a guide is written or a translation runs.</p>}
          </section>

          <section className="panel">
            <div className="panel-head"><div><h2>Spend per day</h2><p>Last 30 days, India time. Hover or tap a bar for the breakdown.</p></div></div>
            <div className="ai-bars" role="img" aria-label="Claude spend per day for the last 30 days">
              {days.map(x => <div key={x.d} className="ai-bar" title={`${x.d}: ${$(x.cost)}${x.parts.length ? "\n" + x.parts.join("\n") : ""}`}>
                <i style={{ height: `${Math.max(x.cost ? 3 : 0, (x.cost / max) * 100)}%` }} /><span>{x.d.slice(8)}</span></div>)}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div><h2>Monthly cap</h2><p>When this month’s spend reaches the cap, the gift elf and “Help me build my list” pause until the 1st (saved ideas still show). Blog, translations and games carry on. Leave empty or 0 for no cap.</p></div></div>
            <form className="ai-cap" onSubmit={saveCap}><label htmlFor="ai-cap">Cap in US dollars</label><input id="ai-cap" inputMode="decimal" value={cap} onChange={e => setCap(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 5" /><button className="btn red">Save</button></form>
            <Msg m={msg} />
          </section>

          <section className="panel">
            <div className="panel-head"><div><h2>Before tracking (rough estimate)</h2><p>Worked out from each feature’s own logs × a typical call size on Sonnet 5.5, which everything used until 11 Dec 2026. A guide, not a bill: Anthropic’s console has the exact figure.</p></div></div>
            <table className="org-table stack ai-table"><thead><tr><th>Feature</th><th>Calls</th><th>About</th></tr></thead>
              <tbody>{d.before.map(b => <tr key={b.feature}><td data-l="Feature"><b>{b.label}</b></td><td data-l="Calls">{b.calls}</td><td data-l="About">{$(b.cost)}</td></tr>)}
                <tr><td data-l="Feature"><b>Total</b></td><td data-l="Calls" /><td data-l="About"><b>{$(beforeTotal)}</b></td></tr></tbody></table>
          </section>

          <div className="ov-grid">
            <section className="panel"><div className="panel-head"><div><h2>Most gift ideas asked for</h2><p>Last 30 days. Saved ideas shown again cost nothing; only new answers count.</p></div></div>
              {d.top.length ? <ul className="ov-plain">{d.top.map((u, i) => <li key={i}><b>{u.name || u.email}</b><small>{u.elf} elf · {u.lists} list help</small></li>)}</ul> : <p className="empty">None yet.</p>}
            </section>
            <section className="panel"><div className="panel-head"><div><h2>Latest calls</h2></div></div>
              {d.recent.length ? <ul className="ov-plain">{d.recent.map((r, i) => <li key={i}><b>{d.labels[r.feature] || r.feature} · {$(r.cost_usd)}</b>
                <small>{fmtDate(r.at)} · {short(r.model)} · {k(r.input_tokens)} in / {k(r.output_tokens)} out{!r.ok ? ` · failed (${r.status})` : ""}{r.stop_reason === "max_tokens" ? " · cut off" : ""}</small></li>)}</ul> : <p className="empty">None yet.</p>}
            </section>
          </div>
        </>}
      </>}
    </AdminShell>
  );
}
