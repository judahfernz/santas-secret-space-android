"use client";
// Santa's Little Helpers: the kids' corner of a family group (14 Dec 2026). "Who's helping today?" — the
// children in the group as big friendly faces, each with today's job and their Nice List card. Grown-ups add a
// helper here (first name, birth month, a picture friend). Children never get accounts.
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api, Msg, TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import Scene from "../../../components/Scene";
import { myTz } from "../../games/common";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import { FACES, BANDS, gameById, STARS } from "@/lib/kidgames";
import { StarCard, FacePicker } from "../../kids/KidsUI";
import "../../groups.css";
import "../../kids/kids.css";

export default function KidsCorner() {
  const { slug } = useParams();
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [adding, setAdding] = useState(false);
  const load = useCallback(() => api(`/api/groups/${slug}/kids?tz=${encodeURIComponent(myTz())}`).then(r => { setD(r); setErr(null); }).catch(e => setErr(e.message)), [slug]);
  useEffect(() => { if (session && session.signedIn) load(); }, [session, load]);
  return (
    <div className="g-inner kg">
      <TopBar session={session} minimal />
      {session && session.signedIn && <Wayfinder crumbs={[{ label: d ? d.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, { label: "Santa's Little Helpers" }]} />}
      <Scene compact slim>
        <h1>Santa's Little Helpers</h1>
        <p className="lede">One tiny Christmas job a day. Play it, do it for real, fill the Nice List card.</p>
      </Scene>
      <main className="page kg-main">
        {!session && <section className="card center"><p className="muted">Opening Santa's workshop…</p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/kids`} title="Sign in to open the kids' corner" autoFocus /></section>}
        {err && <section className="card"><h2>Can't open the kids' corner</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {d && <>
          <section className="card kg-who-card">
          <h2 className="kg-who">{d.kids.length ? "Who's helping today?" : "Add your first little helper"}</h2>
          <ul className="kg-kids">
            {d.kids.map(k => { const tg = gameById(k.today.game); return <li key={k.id}>
              <a className="kg-kid" href={`/g/${slug}/kids/${k.id}`} data-track="kids-open">
                <span className="kg-kid-face" aria-hidden="true">{FACES[k.face] || "🦌"}</span>
                <b>{k.name}</b>
                <span className="kg-kid-level">{k.level}</span>
                <span className={"kg-kid-today" + (k.today.played ? " done" : "")}>{k.today.played ? "✓ Today's job done" : <>Today: <span aria-hidden="true">{tg.icon}</span> {tg.name}</>}</span>
                <StarCard card={k.card} compact />
                {k.hidden && <small className="kg-kid-hidden">Only you can see {k.name}</small>}
              </a>
            </li>; })}
            <li><button type="button" className="kg-kid add" onClick={() => setAdding(true)}><span className="kg-kid-face" aria-hidden="true">＋</span><b>Add a helper</b><span className="kg-kid-level">For grown-ups</span></button></li>
          </ul>
          </section>
          {adding && <AddKid slug={slug} candidates={d.candidates || []} onCancel={() => setAdding(false)} onAdded={k => { window.location.href = `/g/${slug}/kids/${k.id}?new=1`; }} />}
          <section className="kg-how card">
            <img className="kg-art" src="/art/kid-door.webp" alt="" width="1344" height="752" />
            <h2>How it works</h2>
            <ol>
              <li><b>One job a day.</b> Each helper gets a short Christmas game that practises a real habit: tidying up, brushing teeth, eating fruit, a morning routine. It takes 1 to 2 minutes and there's nothing to get wrong.</li>
              <li><b>Stars.</b> Today's job earns {STARS.play} stars; 3 days in a row adds 1, a whole week adds 3 and a sticker. Replays are just for fun.</li>
              <li><b>Do it for real.</b> After each game there's a real-life mission to read out. When it's done, a grown-up taps <i>We did it</i> for {STARS.mission} more stars. Add your own everyday missions too.</li>
              <li><b>The Nice List card.</b> A full card unwraps a present you choose: an extra story, a park trip, a small toy. Plan them ahead, card by card.</li>
              <li><b>Two ages.</b> {BANDS.little}: tap or drag big pictures. {BANDS.big}: sorting, order and rules, with harder levels as they play.</li>
            </ol>
            <p className="muted">Children don't get accounts. We keep only a first name, birth month, the picture friend and the stars. No photos, voice or messages. The game locks the screen; to leave, a grown-up presses and holds the ✕.</p>
          </section>
        </>}
      </main>
      <Footer />
      {session && session.signedIn && <GroupTabLinks slug={slug} />}
    </div>
  );
}

// "4 years", "18 months": how old a child is from their birth month.
function ageOf(ym) {
  const [y, m] = ym.split("-").map(Number), n = new Date(), months = (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m);
  if (months < 0) return "";
  return months < 24 ? `${months} ${months === 1 ? "month" : "months"}` : `${Math.floor(months / 12)} years`;
}

function AddKid({ slug, candidates, onCancel, onAdded }) {
  const [name, setName] = useState("");
  const [birth, setBirth] = useState("");
  const [face, setFace] = useState("deer");
  const [from, setFrom] = useState(null);
  const pick = c => { if (from === c.ref) { setFrom(null); setName(""); setBirth(""); return; } setFrom(c.ref); setName(c.name); setBirth(c.birth || ""); };
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const now = new Date(), maxYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`, minYm = `${now.getFullYear() - 9}-01`;
  const go = async e => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { const r = await api(`/api/groups/${slug}/kids`, { body: { action: "add", name, birth, face, from, tz: myTz() } }); onAdded(r.kid); }
    catch (er) { setMsg({ text: er.message, err: true }); setBusy(false); }
  };
  return (
    <form className="card kg-add" onSubmit={go}>
      <h2>Add a little helper</h2>
      {candidates.length > 0 && <>
        <p className="kg-pick-h">Already in your family</p>
        <ul className="kg-pick">{candidates.map(c => <li key={c.ref}>
          <button type="button" className={from === c.ref ? "on" : ""} onClick={() => pick(c)} aria-pressed={from === c.ref}>
            <span className="kg-pick-i" aria-hidden="true">{from === c.ref ? "✓" : (c.name || "?").slice(0, 1).toUpperCase()}</span>
            <span><b>{c.name}</b><small>{[c.rel, c.birth ? ageOf(c.birth) : "", c.from ? `from ${c.from}` : ""].filter(Boolean).join(" · ") || "In this group"}</small></span>
          </button></li>)}</ul>
        <p className="kg-pick-or">{from ? "Check the details below, pick a friend and add them." : "Or add someone new:"}</p>
      </>}
      <label htmlFor="kg-n">First name or nickname</label>
      <input id="kg-n" value={name} maxLength={24} onChange={e => setName(e.target.value)} placeholder="Aanya" autoComplete="off" required />
      <label htmlFor="kg-b">Birth month</label>
      <input id="kg-b" type="month" value={birth} min={minYm} max={maxYm} onChange={e => setBirth(e.target.value)} />
      <p className="hint">Sets the games: under 3 get the gentle tap-and-drag ones, 3 and up get sorting and routines. You can change it later.</p>
      <label>Pick a friend</label>
      <FacePicker value={face} onChange={setFace} />
      <div className="kg-row"><button type="button" className="btn ghost" onClick={onCancel}>Cancel</button><button className="btn red" disabled={busy || !name.trim()}>{busy ? "Adding…" : "Add helper"}</button></div>
      <Msg m={msg} />
    </form>
  );
}
