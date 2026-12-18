"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { api, Msg, TopBar, useSession, EmailVerify, Footer } from "../../../components/ui";
import "../../groups.css";

// Joining a group: from the shareable link, or from a personal email invite.
export default function JoinGroup() {
  const { token } = useParams();
  const [session, reloadSession] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const load = useCallback(() => api(`/api/groups/join?t=${encodeURIComponent(token)}`).then(x => { setD(x); setName(x.myName || ""); }).catch(e => setErr(e.message)), [token]);
  useEffect(() => { load(); }, [load]);
  // 18 Dec 2026: a link shared from a game, Secret Santa or page of the group carries ?next=, and joining lands there.
  const dest = slug => { const n = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null; return n && (n.startsWith(`/g/${slug}/`) || n.startsWith(`/g/${slug}?`) || n.startsWith(`/g/${slug}#`)) ? n : `/g/${slug}`; };
  useEffect(() => { if (d && d.member) window.location.replace(dest(d.slug)); }, [d]);

  async function join() {
    setBusy(true); setMsg(null);
    try { const r = await api("/api/groups/join", { body: { t: token, name } }); window.location.href = dest(r.slug); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  const others = d ? d.faces.slice(0, 3).join(", ") + (d.members > 3 ? ` and ${d.members - 3} more` : "") : "";

  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact>
        <span className="invited">{d && d.inviter ? `${d.inviter} invited you to` : "You’re invited to"}</span>
        <h1>{d ? d.name : err ? "Group invite" : "…"}</h1>
        {d && d.members > 0 && <p className="lede">{others} {d.members === 1 ? "is" : "are"} already in.</p>}
        {d && d.until && <p className="lede">⏳ A temporary invite: you’re in until {new Date(d.until).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.</p>}
      </Scene>
      <main className="page">
        {err && <section className="card"><h2>This link doesn’t work</h2><p>{err}</p><a className="btn red" href="/groups">Go to my groups</a></section>}
        {d && d.used && <section className="card"><h2>This invite was already used</h2><p>Ask whoever sent it for a new one. If you already joined, find the group under <a href="/groups">My groups</a>.</p></section>}
        {d && !d.used && !d.signedIn && <section className="card wrapped">
          <EmailVerify next={`/g/join/${token}${typeof window !== "undefined" ? window.location.search : ""}`} title="Confirm your email to join" button="Send my code"
            intro={d.forEmail ? `This invite is for ${d.forEmail}. Use that email.` : "We’ll send you a 6-digit code. No password needed."}
            onVerified={() => { reloadSession && reloadSession(); load(); }} />
        </section>}
        {d && !d.used && d.signedIn && !d.member && <section className="card wrapped">
          <h2>Join {d.name}</h2>
          <p className="muted">You’ll see every Secret Santa the group runs, and everyone’s wishlists and birthdays. Signed in as {d.email}.</p>
          {!d.myName && <><label htmlFor="jn">Your name</label><input id="jn" value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="What the family calls you" autoFocus /></>}
          <button className="btn red wide" disabled={busy || !name.trim()} onClick={join}>{busy ? "Joining…" : "Join the group"}</button>
          <Msg m={msg} />
        </section>}
      </main>
      <Footer />
    </>
  );
}
