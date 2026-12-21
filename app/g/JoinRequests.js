"use client";
// Asking to join a group (22 Dec 2026). AskToJoin: for someone who opened a group they're not in. JoinRequests: the
// admins' card listing who's asking, with Let in and Not now. See lib/joinrequests.js.
import { useEffect, useState } from "react";
import { api } from "../components/ui";

export function AskToJoin({ slug }) {
  const [mine, setMine] = useState(undefined), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { api(`/api/groups/${slug}/requests`).then(r => setMine(r.mine || null)).catch(() => setMine(null)); }, [slug]);
  if (mine === undefined) return null;
  if (mine && mine.pending) return <p className="hint" role="status">You’ve asked to join. An admin will let you in; you’ll get a notification when they do.</p>;
  if (mine && mine.outcome === "declined") return <p className="hint">An admin said not now. If you think that’s a mistake, ask someone in the group to send you their invite link.</p>;
  return <>
    <p className="hint">Know someone in it? Ask to join and the group’s admins will get a notification. Or ask a member for their invite link.</p>
    <button className="btn red wide" disabled={busy} onClick={async () => { setBusy(true); setMsg(""); try { await api(`/api/groups/${slug}/requests`, { body: { action: "ask" } }); setMine({ pending: true }); } catch (e) { setMsg(e.message); } finally { setBusy(false); } }}>{busy ? "Asking…" : "Ask to join"}</button>
    {msg && <p className="hint bad" role="alert">{msg}</p>}
  </>;
}

export function JoinRequests({ slug, onChange }) {
  const [list, setList] = useState([]), [msg, setMsg] = useState("");
  const load = () => api(`/api/groups/${slug}/requests`).then(r => setList(r.requests || [])).catch(() => {});
  useEffect(() => { load(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null;
  const act = async (id, action) => { setMsg(""); try { await api(`/api/groups/${slug}/requests`, { body: { action, id } }); await load(); if (action === "approve" && onChange) onChange(); } catch (e) { setMsg(e.message); } };
  return <section className="card jr-ask" aria-label="People asking to join">
    <h2 style={{ margin: 0 }}>Asking to join</h2>
    <p className="hint" style={{ margin: ".2rem 0 .6rem" }}>Only let in people you know.</p>
    <ul className="g-rows">{list.map(r => <li key={r.id}><div className="g-row" style={{ cursor: "default", alignItems: "center" }}>
      <span className="g-t"><b>{r.name}</b><small>{r.email}</small></span>
      <span className="g-act" style={{ display: "flex", gap: 8 }}><button className="btn sm" onClick={() => act(r.id, "decline")}>Not now</button><button className="btn red sm" onClick={() => act(r.id, "approve")}>Let in</button></span>
    </div></li>)}</ul>
    {msg && <p className="hint bad" role="alert">{msg}</p>}
  </section>;
}
