"use client";
import { useEffect, useRef, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, fmtDate } from "../../components/ui";
import "./emails.css";

const LABELS = { subject: "Subject", heading: "Heading", body: "Text", button: "Button label", after: "Small print / sign-off" };

// Super organizer only: every email the site sends, with editable wording.
export default function EmailsPage() {
  const [session] = useSession();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(null);
  const load = () => api("/api/admin/emails").then(setData).catch(e => setErr(e.message));
  useEffect(() => { if (session && session.signedIn && session.isSuper) load(); }, [session]);
  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get("e");
    if (k && data) setOpen(data.emails.find(x => x.key === k) || null);
  }, [data]);

  const pick = e => { setOpen(e); window.history.replaceState(null, "", e ? `?e=${e.key}` : window.location.pathname); window.scrollTo({ top: 0 }); };
  const title = open ? open.name : "Emails";
  return (
    <AdminShell session={session} active="emails" title={title} next="/organizer/emails"
      crumb={open ? <a href="/organizer/emails" onClick={ev => { ev.preventDefault(); pick(null); }}>← All emails</a> : "Super organizer"}>
      {session && session.signedIn && !session.isSuper
        ? <section className="panel"><h2>Super organizer only</h2><p className="muted">This page is only for the super organizer.</p></section>
        : err ? <p className="flag">{err}</p>
        : !data ? <p className="empty">Loading…</p>
        : open ? <Editor e={open} onDone={async () => { const d = await api("/api/admin/emails"); setData(d); setOpen(d.emails.find(x => x.key === open.key)); }} />
        : <List data={data} onOpen={pick} />}
    </AdminShell>
  );
}

function List({ data, onOpen }) {
  return <>
    <section className="panel">
      <div className="panel-head"><div><h2>Every email the site sends</h2>
        <p>{data.emails.length} emails. Open one to see it and change its wording. Changes apply to the next email sent, and every version is kept.</p></div></div>
    </section>
    {data.groups.map(([g, label]) => {
      const list = data.emails.filter(e => e.group === g);
      return <section className="panel" key={g}>
        <h2>{label}</h2>
        <ul className="em-list">{list.map(e =>
          <li key={e.key}><button onClick={() => onOpen(e)}>
            <span className="em-main"><b>{e.name}</b><span className="em-subj">{String(e.fields.subject || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (e.vars && e.vars[k] != null ? String(e.vars[k]) : m))}</span><span className="em-when">{e.when}</span></span>
            <span className="em-tags">
              {!e.enabled && <span className="em-tag off">Turned off</span>}
              {e.custom ? <span className="em-tag edited">Edited</span> : <span className="em-tag">Default</span>}
            </span>
          </button></li>)}</ul>
      </section>;
    })}
  </>;
}

function Editor({ e, onDone }) {
  const [f, setF] = useState(e.fields);
  const [enabled, setEnabled] = useState(e.enabled);
  const [prev, setPrev] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState("");
  const [hist, setHist] = useState(null);
  const lastField = useRef("body");
  const refs = useRef({});

  useEffect(() => { setF(e.fields); setEnabled(e.enabled); }, [e]);
  useEffect(() => {
    const id = setTimeout(() => api("/api/admin/emails", { body: { action: "preview", key: e.key, fields: f } }).then(setPrev).catch(() => {}), 300);
    return () => clearTimeout(id);
  }, [f, e.key]);

  const dirty = JSON.stringify(f) !== JSON.stringify(e.fields) || enabled !== e.enabled;
  const isDefault = Object.keys(e.defaults).every(k => f[k] === e.defaults[k]);

  function insert(v) {
    const k = lastField.current, el = refs.current[k], tag = `{{${v}}}`;
    const s = f[k] || "", a = el ? el.selectionStart : s.length, z = el ? el.selectionEnd : s.length;
    setF({ ...f, [k]: s.slice(0, a) + tag + s.slice(z) });
    setTimeout(() => { if (el) { el.focus(); el.setSelectionRange(a + tag.length, a + tag.length); } }, 0);
  }
  async function act(action) {
    setBusy(action); setMsg(null);
    try {
      const r = await api("/api/admin/emails", { body: { action, key: e.key, fields: f, enabled } });
      if (action === "test") setMsg({ ok: true, t: `Test sent to ${r.to}. It uses sample names.` });
      else { setMsg({ ok: true, t: action === "reset" ? "Back to the default wording." : "Saved. The next email uses this wording." }); setHist(null); await onDone(); }
    } catch (x) { setMsg({ ok: false, t: x.message }); }
    setBusy("");
  }
  async function showHistory() { setHist((await api(`/api/admin/emails?history=${e.key}`)).history); }

  return (
    <div className="em-edit">
      <section className="panel em-form">
        <dl className="em-facts">
          <div><dt>Sent when</dt><dd>{e.when}</dd></div>
          <div><dt>Goes to</dt><dd>{e.who}</dd></div>
          <div><dt>How often</dt><dd>{e.often}</dd></div>
        </dl>
        {e.note && <p className="em-note">{e.note}</p>}
        {e.optional && <label className="em-switch"><input type="checkbox" checked={enabled} onChange={x => setEnabled(x.target.checked)} />
          <span><b>Send this email</b><small>Turn it off to stop it for everyone.</small></span></label>}
        <div className="em-vars"><span>Fill-ins (tap to add where your cursor is):</span>
          {Object.entries(e.vars).map(([k, v]) => <button key={k} type="button" onClick={() => insert(k)} title={`For example: ${v}`}>{`{{${k}}}`}</button>)}
        </div>
        {Object.keys(LABELS).map(k => <div className="em-field" key={k}>
          <label htmlFor={`f-${k}`}>{LABELS[k]}{f[k] !== e.defaults[k] && <span className="em-changed">changed</span>}</label>
          {k === "body" || k === "after"
            ? <textarea id={`f-${k}`} rows={k === "body" ? 6 : 3} value={f[k]} ref={el => (refs.current[k] = el)} onFocus={() => (lastField.current = k)} onChange={x => setF({ ...f, [k]: x.target.value })} />
            : <input id={`f-${k}`} value={f[k]} ref={el => (refs.current[k] = el)} onFocus={() => (lastField.current = k)} onChange={x => setF({ ...f, [k]: x.target.value })} />}
        </div>)}
        <p className="em-help">Leave an empty line between paragraphs. Wrap words in **double stars** for bold. A paragraph is skipped when its fill-in is empty.</p>
        {prev && prev.error && <p className="flag">{prev.error}</p>}
        {msg && <p className={msg.ok ? "em-ok" : "flag"} role="status">{msg.t}</p>}
        <div className="em-actions">
          <button className="btn red" disabled={!dirty || !!busy} onClick={() => act("save")}>{busy === "save" ? "Saving…" : "Save"}</button>
          <button className="btn" disabled={!!busy} onClick={() => act("test")}>{busy === "test" ? "Sending…" : "Send a test to me"}</button>
          <button className="btn" disabled={!!busy || (!e.custom && isDefault)} onClick={() => isDefault && !e.custom ? null : act("reset")}>{busy === "reset" ? "Resetting…" : "Reset to default"}</button>
          {dirty && <button className="linkbtn" onClick={() => { setF(e.fields); setEnabled(e.enabled); }}>Undo changes</button>}
        </div>
        <div className="em-history">
          {e.updatedAt && <p className="muted">Last changed {fmtDate(e.updatedAt)}{e.updatedBy ? ` by ${e.updatedBy}` : ""}.</p>}
          {!hist ? <button className="linkbtn" onClick={showHistory}>See earlier versions</button>
            : !hist.length ? <p className="muted">No changes yet.</p>
            : <ul>{hist.map(h => <li key={h.id}>
                <span><b>{h.action === "reset" ? "Reset to default" : "Saved"}</b> · {fmtDate(h.at)}{h.enabled === false ? " · turned off" : ""}</span>
                <span className="muted">{h.subject}</span>
                <button className="linkbtn" onClick={() => setF({ subject: h.subject || "", heading: h.heading || "", body: h.body || "", button: h.button || "", after: h.after || "" })}>Use this version</button>
              </li>)}</ul>}
        </div>
      </section>
      <section className="panel em-preview">
        <h2>Preview</h2>
        <p className="em-psubj"><small>Subject</small>{prev ? prev.subject : "…"}</p>
        {prev ? <iframe title="Email preview" sandbox="" srcDoc={`<!doctype html><meta charset="utf-8"><body style="margin:0">${prev.html}</body>`} /> : <p className="empty">Loading…</p>}
        <p className="muted em-sample">Shown with sample names. Real emails use real ones.</p>
      </section>
    </div>
  );
}
