"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer, Confirm } from "../../../components/ui";
import TalkingSanta, { SantaFace } from "../../games/TalkingSanta";
import { Wayfinder, GroupTabLinks, groupHref } from "../../GroupNav";
import "../../groups.css";
import "../../games/games.css";
import "../../games/santa.css";

// Santa's Naughty List: grown-ups pick a child they look after, hand over the phone, and the child talks to Santa.
// Each child has Santa's book: their Nice list (from Santa and from grown-ups), a Naughty list (grown-ups only),
// every talk word for word, and anything Santa thought a grown-up should know.
export default function SantaPage() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Santa’s Naughty List</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/santa`} title="Sign in to open Santa’s Naughty List" autoFocus /></section>}
        </main>
      </> : <Santa slug={slug} />}
      <Footer />
    </>
  );
}

function Santa({ slug }) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState(null);
  const [book, setBook] = useState(null);
  const [talking, setTalking] = useState(null);
  const load = useCallback(async kid => {
    try { const r = await api(`/api/groups/${slug}/santa${kid ? `?kid=${encodeURIComponent(kid)}` : ""}`); setS(r); if (kid) setBook(r.kid || null); setErr(null); }
    catch (e) { setErr(e.message); }
  }, [slug]);
  useEffect(() => { const k = new URLSearchParams(location.search).get("kid"); load(k); }, [load]);
  const openBook = id => { history.replaceState(null, "", `?kid=${id}`); load(id); };
  const closeBook = () => { history.replaceState(null, "", location.pathname); setBook(null); load(); };

  if (talking) return <TalkingSanta slug={slug} kid={talking} onClose={() => { setTalking(null); book ? load(book.id) : load(); }} />;
  return (
    <div className="g-inner">
      <Wayfinder crumbs={[{ label: s ? s.group.name : "Group", back: "Home", href: groupHref(slug) }, { label: "Games", href: groupHref(slug, "games") }, book ? { label: "Santa’s Naughty List", back: "All children", onClick: closeBook } : { label: "Santa’s Naughty List" }, book && { label: book.name }]} />
      <Scene compact slim>
        <h1>{book ? `${book.name}’s page in Santa’s book` : "Santa’s Naughty List"}</h1>
        {!book && <p className="lede">Hand your phone to a child and they can talk to Santa, out loud. Santa keeps their Nice list; you keep the Naughty list.</p>}
      </Scene>
      <main className="page sn-page">
        {err && !s && <section className="card"><h2>Can’t open Santa’s Naughty List</h2><p>{err}</p><a className="btn red" href={`/g/${slug}`}>Back to the group</a></section>}
        {!s && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Waking Santa up…</span></p></section>}
        {s && !s.consent && <Consent slug={slug} onDone={() => load(book && book.id)} />}
        {s && s.consent && !book && <Kids s={s} slug={slug} onTalk={setTalking} onBook={openBook} />}
        {s && s.consent && book && <Book kid={book} slug={slug} ai={s.ai} onTalk={() => setTalking(book)} onBack={closeBook} setBook={setBook} />}
      </main>
      <GroupTabLinks slug={slug} />
    </div>
  );
}

function Consent({ slug, onDone }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="card sn-consent">
      <div className="sn-consent-face" aria-hidden="true"><SantaFace state="ready" /></div>
      <h2>Before you turn Santa on</h2>
      <ul>
        <li><b>Santa talks out loud.</b> Your phone listens to your child, and Claude (an AI) writes Santa’s replies, which your phone reads aloud. Allow the microphone when your phone asks.</li>
        <li><b>What’s sent and kept:</b> what your child says is sent to Claude to write Santa’s reply, and every talk is kept here, word for word, for the grown-ups who look after that child (and group admins).</li>
        <li><b>Santa is kind and careful.</b> He keeps things right for children, never asks for an address, school or other private details, and never promises a particular present.</li>
        <li><b>If something sounds worrying,</b> Santa tells your child to talk to a grown-up they trust, and we show you a note here.</li>
        <li><b>Stay nearby</b> while they talk. You can read every talk afterwards.</li>
      </ul>
      <button className="btn red" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/api/groups/${slug}/santa`, { body: { action: "consent" } }); onDone(); } catch { setBusy(false); } }}>I understand, turn Santa on</button>
    </section>
  );
}

function Kids({ s, slug, onTalk, onBook }) {
  const kids = s.kids;
  if (!kids.length) return (
    <section className="card">
      <h2>Add a child first</h2>
      <p>Santa talks to the children in this group that you look after. Add one under <b>People → Add a child or relative without an account</b> (with their birthday, so Santa knows their age).</p>
      <a className="btn red" href={`/g/${slug}?tab=people`}>Add a child</a>
    </section>
  );
  const list = [...kids].sort((a, b) => b.isChild - a.isChild);
  return (
    <>
      {!s.ai && <section className="card sn-warn"><p>Santa is resting right now (his helper isn’t answering). You can still keep their lists; try a talk again later.</p></section>}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Who’s talking to Santa?</h2>
        <ul className="sn-kids">{list.map(k => (
          <li key={k.id}>
            <span className="sn-kid-av" aria-hidden="true">{k.name.slice(0, 1)}</span>
            <span className="sn-kid-t"><b>{k.name}</b><small>{[k.label, k.age != null ? `${k.age} years old` : null].filter(Boolean).join(" · ") || "No birthday added"}</small>
              <small>⭐ {k.nice} nice · 📝 {k.naughty} to work on{k.worries ? <b className="sn-badge"> · {k.worries} to read</b> : null}</small></span>
            <span className="sn-kid-b"><button className="btn red sm" disabled={!s.ai} onClick={() => onTalk(k)}>🎅 Talk to Santa</button><button className="btn sm" onClick={() => onBook(k.id)}>Santa’s book</button></span>
          </li>
        ))}</ul>
        <p className="hint">Only the children you look after are listed{list.some(k => !k.isChild) ? " (grown-ups without an account show too, at the end)" : ""}. Tap <b>Talk to Santa</b>, then hand over the phone.</p>
      </section>
    </>
  );
}

function Book({ kid, slug, ai, onTalk, onBack, setBook }) {
  const [tab, setTab] = useState(kid.worries.some(w => !w.seen) ? "worries" : "nice");
  const [text, setText] = useState("");
  const [mention, setMention] = useState(true);
  const [msg, setMsg] = useState(null);
  const act = async (b) => {
    setMsg(null);
    try { const r = await api(`/api/groups/${slug}/santa`, { body: { kid: kid.id, ...b } }); setBook({ ...kid, ...(r.list ? { list: r.list } : {}), ...(r.worries ? { worries: r.worries } : {}) }); return true; }
    catch (e) { setMsg({ text: e.message, err: true }); return false; }
  };
  const nice = kid.list.filter(x => x.kind === "nice"), naughty = kid.list.filter(x => x.kind === "naughty");
  const unseen = kid.worries.filter(w => !w.seen).length;
  const when = d => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <>
      <section className="card sn-bookhead">
        <button className="btn sm" onClick={onBack}>← All children</button>
        <button className="btn red" disabled={!ai} onClick={onTalk}>🎅 Talk to Santa</button>
      </section>
      <div className="tabs sn-tabs" role="tablist">{[["nice", `⭐ Nice list (${nice.length})`], ["naughty", `📝 Naughty list (${naughty.length})`], ["talks", `💬 Talks (${kid.talks.length})`], ["worries", `Notes for you${unseen ? ` (${unseen})` : ""}`]].map(([k, l]) =>
        <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      {(tab === "nice" || tab === "naughty") && <section className="card">
        <p className="hint" style={{ marginTop: 0 }}>{tab === "nice" ? "Good things Santa heard about (⭐ from Santa) and things you add yourself. Santa praises them in later talks." : `Only grown-ups see this list. ${kid.name.split(" ")[0]} never hears it read out. If you tick “Santa may bring it up”, Santa may gently ask about one of them, kindly, as something his elves mentioned.`}</p>
        <form className="sn-add" onSubmit={async e => { e.preventDefault(); if (await act({ action: "add", kind: tab, text, mention })) setText(""); }}>
          <input value={text} maxLength={160} onChange={e => setText(e.target.value)} placeholder={tab === "nice" ? "Helped clear the table without being asked" : "Not sharing toys with their sister"} aria-label={tab === "nice" ? "Add to the Nice list" : "Add to the Naughty list"} />
          {tab === "naughty" && <label className="check"><input type="checkbox" checked={mention} onChange={e => setMention(e.target.checked)} /> Santa may bring it up</label>}
          <button className="btn gold" disabled={!text.trim()}>Add</button>
        </form>
        <Msg m={msg} />
        <ul className="sn-list">{(tab === "nice" ? nice : naughty).map(x => <li key={x.id}>
          <span className="notranslate">{x.kind === "nice" ? (x.source === "santa" ? "⭐ " : "👍 ") : "📝 "}{x.text}</span>
          <small>{x.source === "santa" ? "Santa heard" : "Added by a grown-up"} · {when(x.at)}</small>
          <span className="sn-li-b">
            {x.kind === "naughty" && <label className="check sm"><input type="checkbox" checked={x.mention} onChange={e => act({ action: "mention", id: x.id, on: e.target.checked })} /> Santa may bring it up</label>}
            <Confirm ask="Take this off the list?" yes="Take it off" onConfirm={() => act({ action: "remove", id: x.id })}>Remove</Confirm>
          </span>
        </li>)}
        {!(tab === "nice" ? nice : naughty).length && <li className="muted">{tab === "nice" ? "Nothing yet. Talk to Santa, or add something." : "Nothing here. Lovely!"}</li>}</ul>
      </section>}
      {tab === "talks" && <section className="card">
        {kid.talks.length ? kid.talks.map(t => <details key={t.id} className="sn-talk">
          <summary>{when(t.at)} · {t.turns} {t.turns === 1 ? "thing" : "things"} said{t.by ? ` · started by ${t.by}` : ""}</summary>
          <ul>{t.lines.map((l, i) => <li key={i} className={l.role}><b>{l.role === "santa" ? "Santa" : kid.name.split(" ")[0]}:</b> <span className="notranslate">{l.text}</span></li>)}</ul>
        </details>) : <p className="muted">No talks yet.</p>}
      </section>}
      {tab === "worries" && <section className="card">
        <p className="hint" style={{ marginTop: 0 }}>If {kid.name.split(" ")[0]} says something a grown-up should know about, Santa tells them to talk to a grown-up they trust, and a note shows here. Read the whole talk under Talks.</p>
        {kid.worries.length ? <ul className="sn-list">{kid.worries.map(w => <li key={w.id} className={w.seen ? "" : "new"}><span className="notranslate">{w.text}</span><small>{when(w.at)}{w.seen ? " · read" : " · new"}</small></li>)}</ul> : <p className="muted">Nothing to worry about.</p>}
        {unseen > 0 && <button className="btn" onClick={() => act({ action: "seen" })}>Mark as read</button>}
      </section>}
    </>
  );
}
