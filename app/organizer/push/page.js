"use client";
import { useEffect, useRef, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, fmtDate, Confirm } from "../../components/ui";
import "../emails/emails.css";
import "./push.css";

// Super organizer only: every phone notification the site sends, with editable wording and picture.
// Each one goes out with the email of the same name, so that email's on/off switch covers it too.
export default function PushPage() {
  const [session] = useSession();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const load = () => api("/api/admin/push").then(d => { setData(d); return d; }).catch(e => setErr(e.message));
  useEffect(() => { if (session && session.signedIn && session.isSuper) load(); }, [session]);
  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get("p");
    if (k && data && !open) setOpen(data.pushes.find(x => x.kind === k) || null);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = p => { setOpen(p); window.history.replaceState(null, "", p ? `?p=${p.kind}` : window.location.pathname); window.scrollTo({ top: 0 }); };
  return (
    <AdminShell session={session} active="push" title={open ? open.name : "Push notifications"} next="/organizer/push"
      crumb={open ? <a href="/organizer/push" onClick={ev => { ev.preventDefault(); pick(null); }}>← All notifications</a> : "Super organizer"}>
      {session && session.signedIn && !session.isSuper
        ? <section className="panel"><h2>Super organizer only</h2><p className="muted">This page is only for the super organizer.</p></section>
        : err ? <p className="flag">{err}</p>
        : !data ? <p className="empty">Loading…</p>
        : open ? <Editor p={open} icons={data.icons} limits={data.limits} onDone={async () => { const d = await load(); if (d) setOpen(d.pushes.find(x => x.kind === open.kind)); }} />
        : <List data={data} onOpen={pick} />}
    </AdminShell>
  );
}

const iconOf = (icons, id) => (icons.find(i => i.id === id) || icons[0]).url;
const fill = (s, v) => String(s || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (v[k] == null ? "" : String(v[k])));

function List({ data, onOpen }) {
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>Every phone notification</h2>
        <p>These pop up on phones and computers where people turned notifications on. Each one goes out with the email of the same name, at the same moments, so turning that email off stops this too.</p></div></div>
      <ul className="em-list">{data.pushes.map(p => <li key={p.kind}><button onClick={() => onOpen(p)}>
        <img className="pu-ico" src={iconOf(data.icons, p.icon)} alt="" width="40" height="40" />
        <span className="em-main"><b>{p.name}</b><span className="em-subj">{fill(p.title, p.vars)}</span><span className="em-when">{fill(p.body, p.vars)}</span></span>
        <span className="em-tags">{p.custom && <span className="em-tag edited">Edited</span>}{!p.enabled && <span className="em-tag off">Off</span>}{p.sent30 > 0 && <span className="em-tag">{p.sent30} in 30 days</span>}</span>
      </button></li>)}</ul>
    </section>
  );
}

function Editor({ p, icons, limits, onDone }) {
  const [f, setF] = useState({ title: p.title, body: p.body, icon: p.icon });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState(null);
  const last = useRef("title");
  useEffect(() => { setF({ title: p.title, body: p.body, icon: p.icon }); }, [p.kind, p.title, p.body, p.icon]);
  useEffect(() => { api(`/api/admin/push?history=${p.kind}`).then(r => setHist(r.history)).catch(() => setHist([])); }, [p.kind, p.updatedAt]);
  const changed = f.title !== p.title || f.body !== p.body || f.icon !== p.icon;
  const post = async (action, ok) => {
    setBusy(true); setMsg(null);
    try { await api("/api/admin/push", { body: { action, kind: p.kind, ...f } }); setMsg({ text: ok }); if (action !== "test") await onDone(); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  };
  const insert = k => setF(x => ({ ...x, [last.current]: `${x[last.current]}{{${k}}}` }));
  return (
    <div className="em-edit">
      <section className="panel">
        <dl className="em-facts">
          <div><dt>Sent when</dt><dd>{p.when || "–"}</dd></div>
          <div><dt>Goes to</dt><dd>{p.who || "–"}</dd></div>
          <div><dt>How often</dt><dd>{p.often || "–"}</dd></div>
          <div><dt>On or off</dt><dd>{p.enabled ? "On" : "Off"}, following the email “{p.emailName}”. <a href={`/organizer/emails?e=${p.kind}`}>Change it there</a>.</dd></div>
        </dl>
        <p className="em-label">Picture</p>
        <div className="pu-icons" role="radiogroup" aria-label="Picture">{icons.map(i =>
          <button key={i.id} type="button" role="radio" aria-checked={f.icon === i.id} className={f.icon === i.id ? "on" : ""} onClick={() => setF({ ...f, icon: i.id })}>
            <img src={i.url} alt="" width="44" height="44" /><span>{i.label}</span></button>)}</div>
        <div className="em-vars"><span>Fill-ins (tap to add to the field you were last in):</span>{Object.keys(p.vars).map(k => <button key={k} type="button" onClick={() => insert(k)}>{`{{${k}}}`}</button>)}</div>
        <div className="em-field">
          <label htmlFor="pt">Title {f.title !== p.defaults.title && <span className="em-changed">Changed</span>}</label>
          <input id="pt" maxLength={limits.title} value={f.title} onFocus={() => { last.current = "title"; }} onChange={e => setF({ ...f, title: e.target.value })} />
        </div>
        <div className="em-field">
          <label htmlFor="pb">Text {f.body !== p.defaults.body && <span className="em-changed">Changed</span>}</label>
          <textarea id="pb" rows={3} maxLength={limits.body} value={f.body} onFocus={() => { last.current = "body"; }} onChange={e => setF({ ...f, body: e.target.value })} />
        </div>
        <p className="em-help">Keep it short: phones cut long titles off. Never name who someone is buying for here; it shows on the lock screen.</p>
        <div className="em-actions">
          <button className="btn red" disabled={busy || !changed} onClick={() => post("save", "Saved. New notifications use this from now on.")}>Save</button>
          <button className="btn" disabled={busy} onClick={() => post("test", "Sent to your phones and computers that have notifications on.")}>Send me a test</button>
          {changed && <button className="btn" disabled={busy} onClick={() => setF({ title: p.title, body: p.body, icon: p.icon })}>Cancel changes</button>}
          {p.custom && <Confirm ask="Go back to the original wording and picture?" yes="Reset" danger={false} onConfirm={() => post("reset", "Back to the original.")}>Reset to original</Confirm>}
        </div>
        {msg && <p className={"msg" + (msg.err ? " err" : "")} role="status">{msg.text}</p>}
        {hist && hist.length > 0 && <div className="em-history"><b>Changes</b><ul>{hist.map(h => <li key={h.id}>
          <span>{h.action === "reset" ? "Reset to original" : "Saved"} by {h.by_email}, {fmtDate(h.at)}</span>
          <span className="muted">{h.title}: {h.body}</span>
          {h.action !== "reset" && <button type="button" className="linkbtn" onClick={() => setF({ title: h.title || "", body: h.body || "", icon: h.icon || p.defaults.icon })}>Use this version</button>}
        </li>)}</ul></div>}
      </section>
      <div className="em-preview">
        <p className="em-label">Preview (with sample details)</p>
        <div className="pu-phone" aria-label="Lock screen preview">
          <div className="pu-time">9:41</div>
          <div className="pu-note">
            <img src={iconOf(icons, f.icon)} alt="" width="38" height="38" />
            <div className="pu-txt"><div className="pu-app">Santa’s Secret Space <span>now</span></div>
              <b>{fill(f.title, p.vars) || "(no title)"}</b><p>{fill(f.body, p.vars)}</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}
