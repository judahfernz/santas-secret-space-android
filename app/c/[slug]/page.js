"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import SkinPicker from "../../components/SkinPicker";
import { useParams } from "next/navigation";
import Scene from "../../components/Scene";
import AddToHome from "../../components/AddToHome";
import { ProfileForm, Notifications, Fold, OrganizerLink } from "../../components/Profile";
import { JingleButton, chime } from "../../components/Jingle";
import { api, Msg, Logo, EmailVerify, WishItem, WishlistEditor, InterestPicker, Confetti, Confirm, Ico, fmtDate } from "../../components/ui";
import WishBuilder, { QuickWish } from "../../components/WishBuilder";
import PushToggle from "../../components/Push";
import { StartMenu, YourSpaces, InviteShare, RunYourOwn } from "../../components/StartMenu";
import Thread from "../../components/Thread";
import ClaimWishBase from "../../components/ClaimWish";
import { ShareButton } from "../../components/Share";
import "./contest.css";
import "./app.css";
import "./elf.css";
import "./nav.css";
import { Wayfinder, GroupTabLinks, groupHref } from "../../g/GroupNav";

const SP = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
const Ico2 = {
  people: <svg viewBox="0 0 24 24" {...SP}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M17 14c2.4.2 4 1.8 4.5 4.5" /></svg>,
  back: <svg viewBox="0 0 24 24" {...SP}><path d="M15 6l-6 6 6 6" /></svg>
};

const draftKey = slug => `ss-draft-${slug}`;
const readDraft = slug => { try { return JSON.parse(localStorage.getItem(draftKey(slug)) || "null"); } catch { return null; } };
const saveDraft = (slug, d) => { try { localStorage.setItem(draftKey(slug), JSON.stringify(d)); } catch {} };
const clearDraft = slug => { try { localStorage.removeItem(draftKey(slug)); } catch {} };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const first = n => String(n || "").trim().split(/\s+/)[0] || "";
const COLORS = ["#C0283C", "#1F5A44", "#B8892B", "#2E8A64", "#7A3B8F"];
// Someone else's wish with Reserve / Bought. Reservations are shared with every group and Secret Santa; here others only see "Reserved".
const ClaimWish = ({ w, slug, reload }) => <ClaimWishBase w={w} endpoint={`/api/contests/${slug}/claim`} reload={reload} />;
const ClaimNote = ({ name }) => <p className="hint gc-note">Reserve a gift so nobody else buys the same thing. Everyone sees it’s taken, never who took it, and {name} never sees it.</p>;
const TABS = [["home", "Home", "home"], ["wishlist", "Wishlist", "gift"], ["people", "People", "people"], ["chats", "Secret chat", "chat"], ["me", "Me", "me"]];
// 22 Dec 2026 (Judah: one menu). A Secret Santa that belongs to a group shows the group's own menu at the bottom, so a
// family sees one set of tabs everywhere; the Secret Santa's own parts sit in this row at the top of its page instead.
const SECTIONS = [["home", "Overview"], ["wishlist", "My wishlist"], ["people", "Who’s in"], ["chats", "Secret chat"], ["me", "My details"]];
function SantaSections({ tab, setTab, unread }) {
  return (
    <nav className="ss-sec" aria-label="This Secret Santa">
      {SECTIONS.map(([k, l]) => <button key={k} type="button" className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>
        {l}{k === "chats" && unread > 0 && <i className="tn">{unread}</i>}</button>)}
    </nav>
  );
}
const dayFmt = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

function Countdown({ to, label }) {
  const now = useNow();
  const left = new Date(to).getTime() - now;
  if (!(left > 0)) return null;
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60;
  return (
    <div className="cd" aria-label={`${label}: ${d} days, ${h} hours, ${m} minutes`}>
      <p className="cd-label">{label}</p>
      <div className="countdown"><span><b>{d}</b><small>{d === 1 ? "day" : "days"}</small></span><span><b>{h}</b><small>hrs</small></span><span><b>{m}</b><small>min</small></span></div>
    </div>
  );
}

function Faces({ faces, count, dark }) {
  if (!faces || faces.length < 2) return null;
  const names = faces.slice(0, 2).map(f => f.name);
  const rest = count - names.length;
  return (
    <div className={"faces" + (dark ? " dark" : "")}>
      <span className="av-stack">{faces.slice(0, 4).map((f, i) => <i key={i} style={{ background: COLORS[i % COLORS.length] }}>{f.initials}</i>)}</span>
      <span>{names.join(", ")}{rest > 0 ? ` and ${rest} other${rest === 1 ? "" : "s"}` : ""} {count === 1 ? "is" : "are"} in</span>
    </div>
  );
}

// ---------- Joining: name + email, a code, then an optional "help your Santa" step ----------
function JoinCard({ data, slug, onJoined }) {
  const signedIn = data.signedIn;
  const saved = !signedIn ? readDraft(slug) : null;
  const [name, setName] = useState((data.profile && data.profile.name) || (saved && saved.f && saved.f.name) || "");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function join() {
    if (!name.trim()) { setMsg({ text: "Add your name so your Santa knows who you are.", err: true }); return; }
    setBusy(true); setMsg(null);
    try {
      await api("/api/profile", { body: { name, nameOnly: true } });
      await api(`/api/contests/${slug}/join`, { body: {} });
      clearDraft(slug); onJoined();
    } catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  const nameField = <>
    <label className="first" htmlFor="nm">Your name</label>
    <input id="nm" autoComplete="name" maxLength={60} value={name} autoFocus onChange={e => { setName(e.target.value); saveDraft(slug, { f: { name: e.target.value } }); }} placeholder="What the family calls you" />
  </>;
  return (
    <section className="card wrapped join" id="join">
      {signedIn ? <>
        <h2>Join in one tap</h2>
        {nameField}
        <button className="btn red wide" disabled={busy} onClick={join}>{busy ? "Joining…" : "Join the Secret Santa"}</button>
        <Msg m={msg} />
        <p className="hint center">Next, you can tell your Santa what you like.</p>
      </> : <>
        <EmailVerify next={`/c/${slug}`} title="Join in 30 seconds" button="Send my code" onVerified={join}
          onBeforeSend={() => { if (!name.trim()) { setMsg({ text: "Add your name first.", err: true }); return false; } setMsg(null); saveDraft(slug, { f: { name } }); }}
          footer={<p className="hint center">No password. Next, you can tell your Santa what you like.</p>}>
          {nameField}
          <Msg m={msg} />
        </EmailVerify>
        <p className="hint center" style={{ marginTop: ".9rem" }}>Joined before? <a href={`/signin?next=/c/${slug}`}>Sign in</a></p>
      </>}
    </section>
  );
}

// Right after joining: optional likes and a first wish, with a progress meter.
function HelpSanta({ data, onDone, goWishlist }) {
  const p = data.profile || {};
  const [f, setF] = useState({ name: p.name || "", age: p.age ?? "", about: p.about || "", likes: p.likes || "", dislikes: p.dislikes || "", interests: p.interests || [] });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [wishes, setWishes] = useState(data.myWishCount || 0);
  const parts = [f.interests.length > 0, !!f.likes.trim(), !!f.dislikes.trim(), wishes > 0];
  const pct = Math.round((parts.filter(Boolean).length / parts.length) * 100);
  async function save(then) {
    setBusy(true); setMsg(null);
    try { await api("/api/profile", { body: f }); then(); }
    catch (e) { setMsg({ text: e.message, err: true }); setBusy(false); }
  }
  return (
    <section className="card wrapped help" id="help">
      <h2>You’re in, {first(f.name)}! 🎄</h2>
      <p className="muted">Help your Santa pick something you’ll love. All optional.</p>
      <div className="meter"><div className="row between"><b>Santa-ready</b><span>{pct}%</span></div><div className="prog"><i style={{ width: pct + "%" }} /></div></div>
      <QuickWish onAdded={items => setWishes(items.length)} />
      <WishBuilder empty={wishes === 0} onAdded={items => setWishes(items.length)} />
      <label>Pick a few things you’re into</label>
      <InterestPicker value={f.interests} onChange={v => setF({ ...f, interests: v })} />
      <label htmlFor="likes">Favourite things</label>
      <textarea id="likes" maxLength={400} value={f.likes} onChange={e => setF({ ...f, likes: e.target.value })} placeholder="e.g. Dark chocolate, anything blue, filter coffee" />
      <label htmlFor="dislikes">Please avoid</label>
      <textarea id="dislikes" maxLength={400} value={f.dislikes} onChange={e => setF({ ...f, dislikes: e.target.value })} style={{ minHeight: "4rem" }} placeholder="e.g. Scented candles, nuts (allergic)" />
      <PushToggle compact prompt="Get a ping when names are drawn?" />
      <div className="row" style={{ marginTop: "1.25rem" }}>
        <button className="btn red" disabled={busy} onClick={() => save(onDone)}>{busy ? "Saving…" : "Save and continue"}</button>
        <button className="btn" disabled={busy} onClick={() => save(goWishlist)}>Save, then add a wish</button>
      </div>
      <Msg m={msg} />
      <div className="center"><button className="linkbtn" onClick={onDone}>Skip for now</button></div>
    </section>
  );
}

// ---------- Home, before the draw ----------
function Waiting({ data, setTab, installed, slug, reload, openPerson }) {
  const c = data.contest;
  const p = data.profile || {};
  const likes = (p.interests && p.interests.length) || p.likes;
  const wishes = data.myWishCount || 0;
  const items = [
    { done: true, t: "Joined", s: "Done" },
    { done: !!likes, t: "Things you’re into", s: likes ? (p.interests || []).slice(0, 2).join(", ") || "Added" : "Add", go: () => setTab("me") },
    { done: wishes >= 3, t: "Add 3 wishes", s: `${Math.min(wishes, 3)} of 3${wishes < 3 && data.aiReady !== false ? " · the elf can suggest some" : ""}`, go: () => setTab("wishlist") },
    { done: installed, t: "Add to home screen", s: installed ? "Done" : null, node: !installed && <AddToHome compact /> }
  ];
  const n = items.filter(i => i.done).length;
  return (
    <>
      <section className="card wrapped center">
        <h2>You’re on the nice list, {first(p.name)}!</h2>
        {c.closeAt && new Date(c.closeAt) > new Date()
          ? <Countdown to={c.closeAt} label={`Names are drawn ${fmtDate(c.closeAt)}`} />
          : <p className="muted" style={{ margin: 0 }}>Names are drawn once everyone has joined. We’ll email you, and you can reveal your person right here.</p>}
      </section>
      <section className="card">
        <div className="row between"><h2 style={{ margin: 0 }}>Get Santa-ready</h2><span className="muted">{n} of {items.length}</span></div>
        <div className="prog" style={{ margin: ".7rem 0 1rem" }}><i style={{ width: (n / items.length) * 100 + "%" }} /></div>
        <ul className="checklist">{items.map(i => <li key={i.t} className={i.done ? "done" : ""}>
          <span className="dot" aria-hidden="true">{i.done && Ico.check}</span>
          {i.go && !i.done ? <button className="ck-main" onClick={i.go}><b>{i.t}</b><small>{i.s}</small>{Ico.chev}</button>
            : <span className="ck-main"><b>{i.t}</b>{i.s && <small>{i.s}</small>}{i.node}</span>}
        </li>)}</ul>
        <PushToggle compact prompt="Get a ping when names are drawn?" />
      </section>
      <Exchange c={c} slug={slug} />
      <People data={data} onOpen={openPerson} />
      {wishes >= 3 && <RunYourOwn moment="ready" />}
    </>
  );
}

function Exchange({ c, slug }) {
  if (!c.exchangeOn && !c.date) return null;
  return (
    <section className="card exchange">
      <span className="ex-icon" aria-hidden="true">{Ico.cal}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Gift exchange: {c.exchangeOn ? dayFmt(c.exchangeOn) : c.date}</b>
        {c.place && <span className="muted"> · {c.place}</span>}
        {c.exchangeOn && <DaysTo on={c.exchangeOn} />}
      </div>
      {c.exchangeOn && <a className="btn sm" href={`/api/contests/${slug}/calendar`}>Add to calendar</a>}
    </section>
  );
}
function DaysTo({ on }) {
  const now = useNow(60000);
  const d = Math.ceil((new Date(on + "T00:00:00").getTime() - now) / 864e5);
  return <small className="muted" style={{ display: "block" }}>{d > 1 ? `In ${d} days` : d === 1 ? "Tomorrow!" : d === 0 ? "Today! 🎉" : "Done"}</small>;
}

function PersonRows({ people, onOpen }) {
  return (
    <ul className="person-rows">{people.map((p, i) => <li key={p.id || i}>
      <button onClick={() => onOpen(p.id)}>
        <span className="avatar" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true">{p.initials}</span>
        <span className="cr-t"><b>{p.name}{p.isMe ? " (you)" : ""}</b>
          <small>{[p.wishCount ? `${p.wishCount} wish${p.wishCount === 1 ? "" : "es"}` : "No wishes yet", ...(p.interests || []).slice(0, 3)].join(" · ")}</small></span>
        {Ico.chev}
      </button>
    </li>)}</ul>
  );
}

function People({ data, onOpen }) {
  if (!data.people) return null;
  return (
    <section className="card">
      <h2>Who’s in ({data.people.length})</h2>
      {data.people.length ? <PersonRows people={data.people} onOpen={onOpen} /> : <p className="muted">Nobody yet. Share the invite link with the family.</p>}
    </section>
  );
}

// Everyone in this Secret Santa, and each person's likes and wishlist. Shows nothing about who drew whom.
function PeopleTab({ data, slug, personId, setPersonId, reload }) {
  const list = data.people || [];
  const i = list.findIndex(p => p.id === personId);
  const p = i >= 0 ? list[i] : null;
  if (!p) return (
    <>
      <section className="card">
        <h2>Everyone in {data.contest.name} ({list.length})</h2>
        <p className="hint" style={{ marginTop: 0 }}>Tap anyone to see what they like and what’s on their wishlist. Nobody can see who drew whom.</p>
        {list.length ? <PersonRows people={list} onOpen={setPersonId} /> : <p className="muted">Nobody yet.</p>}
      </section>
      {data.contest.status !== "ended" && <InviteShare name={data.contest.name} slug={slug} open={data.contest.status === "open"} organizer={data.contest.organizer} />}
    </>
  );
  const nothing = !p.about && !(p.interests || []).length && !p.likes && !p.dislikes && !(p.wishlist || []).length;
  return (
    <section className="card wrapped profile-view">
      <button className="back-btn" onClick={() => setPersonId(null)}>{Ico2.back} Everyone</button>
      <div className="pv-head">
        <span className="avatar big" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true">{p.initials}</span>
        <div><h2 style={{ margin: 0 }}>{p.name}{p.isMe ? " (you)" : ""}</h2>{(p.age || p.birthday) && <span className="muted">{[p.age ? `Age ${p.age}` : null, p.birthday ? `🎂 Birthday ${p.birthday}` : null].filter(Boolean).join(", ")}</span>}</div>
      </div>
      {p.about && <p>{p.about}</p>}
      {(p.interests || []).length > 0 && <><h3>Into</h3><ul className="chips">{p.interests.map(t => <li key={t}>{t}</li>)}</ul></>}
      {p.likes && <><h3>Favourite things</h3><p>{p.likes}</p></>}
      {p.dislikes && <><h3>Please avoid</h3><p>{p.dislikes}</p></>}
      <h3>Wishlist</h3>
      {!p.isMe && (p.wishlist || []).length > 0 && <ClaimNote name={first(p.name)} />}
      {(p.wishlist || []).length ? <ul className="wish">{p.wishlist.map(w => p.isMe ? <WishItem key={w.id} item={w} /> : <ClaimWish key={w.id} w={w} slug={slug} reload={reload} />)}</ul>
        : <p className="muted">{p.isMe ? "Your wishlist is empty. Add a few things from the Wishlist tab." : `${first(p.name)} hasn’t added any wishes yet.`}</p>}
      {nothing && !p.isMe && <p className="hint">Nothing shared yet. You could ask them in the family chat!</p>}
    </section>
  );
}

// Every Secret Santa you've been part of. Ended ones show who you bought for and who bought for you.
function History({ slug }) {
  const [list, setList] = useState(null);
  useEffect(() => { api("/api/history").then(r => setList(r.history)).catch(() => setList([])); }, []);
  if (!list || !list.length) return null;
  return (
    <section className="card">
      <h2>Your Secret Santa history</h2>
      <ul className="history">{list.map(h => <li key={h.slug}>
        <a href={`/c/${h.slug}`}>
          <span className="h-year">{h.year}</span>
          <span className="cr-t"><b>{h.name}{h.slug === slug ? " (this one)" : ""}</b>
            <small>{h.status === "ended"
              ? (h.gaveTo ? `You bought for ${h.gaveTo}${h.gotFrom ? ` · ${h.gotFrom} bought for you` : ""}` : "Ended")
              : h.status === "locked" ? "Names drawn · still a secret" : "Sign-ups open"} · {h.people} people</small></span>
          <span className={"badge" + (h.status === "locked" ? " locked" : "")}>{h.status === "ended" ? "Ended" : h.status === "locked" ? "Drawn" : "Open"}</span>
        </a>
      </li>)}</ul>
    </section>
  );
}

// ---------- Home, after the draw ----------
// The gift elf: budget and kind of gift first, then 5 ideas per kind. Every answer is saved, so repeats cost nothing.
function Elf({ slug, match }) {
  const [d, setD] = useState(null);
  const [view, setView] = useState("setup");
  const [range, setRange] = useState(null);
  const [cats, setCats] = useState([]);
  const [kws, setKws] = useState([]);
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const name = first(match.name);

  useEffect(() => {
    api(`/api/contests/${slug}/ai`).then(x => {
      setD(x);
      const last = x.searches[x.searches.length - 1];
      if (last) { setRange(last.range); setCats([...new Set(x.searches.filter(s => s.range === last.range).map(s => s.category))].slice(0, 3)); setView("results"); }
      else setRange(x.budgetRange);
    }).catch(e => setMsg({ text: e.message, err: true }));
  }, [slug]);

  async function search(body, label) {
    setBusy(label); setMsg(null);
    try {
      const x = await api(`/api/contests/${slug}/ai`, { body: { range, ...body } });
      setD(x); setView("results");
      if (x.error) setMsg({ text: "Some ideas didn’t come through: " + x.error, err: true });
      return true;
    } catch (e) { setMsg({ text: e.message, err: true }); return false; }
    finally { setBusy(null); }
  }
  const toggle = (list, set, v, max) => set(list.includes(v) ? list.filter(x => x !== v) : list.length >= max ? list : [...list, v]);
  function addOwn(e) {
    e.preventDefault();
    const w = own.trim().slice(0, 30);
    if (w && !kws.includes(w) && kws.length < 3) setKws([...kws, w]);
    setOwn("");
  }

  if (!d) return <div className="elf"><h3 style={{ margin: 0 }}>🧝 Santa’s elf</h3>{msg ? <Msg m={msg} /> : <p className="hint">Opening the workshop…</p>}</div>;
  const catLabel = id => (d.categories.find(c => c.id === id) || {}).label || id;
  const rangeLabel = id => (d.ranges.find(r => r.id === id) || {}).label || (d.labels || {})[id] || id;

  // Saved pages for this budget, grouped by kind of gift and keywords, in the order they were first asked.
  const groups = [];
  for (const s of d.searches.filter(s => s.range === range)) {
    const k = s.category + "|" + s.keywords.join(",");
    let g = groups.find(g => g.key === k);
    if (!g) groups.push(g = { key: k, category: s.category, keywords: s.keywords, ideas: [], pages: 0 });
    g.ideas.push(...s.ideas); g.pages++;
  }
  const otherRanges = [...new Set(d.searches.map(s => s.range))].filter(r => r !== range);
  const kwChoices = [...new Set([...d.suggestedKeywords, ...d.presetKeywords, ...kws])];

  return (
    <div className="elf">
      <div className="row between">
        <h3 style={{ margin: 0 }}>🧝 Santa’s elf</h3>
        {view === "results" && <button className="btn sm" onClick={() => setView("setup")}>Change budget or gift type</button>}
      </div>

      {view === "setup" && <>
        <p className="muted" style={{ marginTop: ".5rem" }}>Answer two quick questions and the elf will find gift ideas for {name} you can buy online in {d.market ? d.market.name : "India"}.</p>
        {d.market && <p className="hint">Prices in {d.market.currency}{d.market.whose === "theirs" ? `, because ${name} lives in ${d.market.name}.`
          : d.market.whose === "yours" ? `, from your country. ${name} hasn’t said where they live.`
          : <>. <a href="/profile#country">Live somewhere else? Add your country</a></>}</p>}
        <p className="elf-q">What’s your budget?</p>
        <div className="toggles">{d.ranges.map(r => <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)}>
          {r.label}{r.id === d.budgetRange ? " (group budget)" : ""}</button>)}</div>
        <p className="elf-q">What kind of gift? <span className="hint">Pick up to 3.</span></p>
        <div className="toggles">{d.categories.map(c => <button key={c.id} type="button" aria-pressed={cats.includes(c.id)} onClick={() => toggle(cats, setCats, c.id, 3)}>{c.label}</button>)}</div>
        <div className="row" style={{ marginTop: "1rem", gap: ".5rem" }}>
          <button className="btn gold" disabled={!range || !cats.length || !!busy} onClick={() => search({ categories: cats }, "find")}>
            {busy === "find" ? "The elf is searching…" : "Find gift ideas"}</button>
          {d.searches.length > 0 && <button className="btn sm ghost" onClick={() => setView("results")}>Back to ideas</button>}
        </div>
        {busy === "find" && <p className="hint">This can take up to half a minute the first time. Searches are saved, so next time it’s instant.</p>}
      </>}

      {view === "results" && <>
        <p className="hint" style={{ marginTop: ".4rem" }}>Budget: <b>{rangeLabel(range)}</b></p>
        {otherRanges.length > 0 && <div className="toggles elf-ranges"><span className="hint">Earlier searches:</span>
          {otherRanges.map(r => <button key={r} type="button" onClick={() => { setRange(r); setCats([...new Set(d.searches.filter(s => s.range === r).map(s => s.category))].slice(0, 3)); }}>{rangeLabel(r)}</button>)}</div>}
        {!groups.length && <p className="muted">No ideas saved for this budget yet. Tap “Change budget or gift type” to search.</p>}
        {groups.map(g => <section key={g.key} className="elf-group">
          <h4>{catLabel(g.category)}{g.keywords.length > 0 && <span className="elf-kw"> with a twist: {g.keywords.join(", ")}</span>}</h4>
          <ul className="ideas">{g.ideas.map((i, k) => <li key={k}>
            <div className="top"><b>{i.title}</b><span className="price">{i.price}</span></div>
            <div className="hint" style={{ marginTop: ".15rem" }}>{i.why}</div>
            <a href={i.link} target="_blank" rel="noopener noreferrer">Look on {i.store}</a>
          </li>)}</ul>
          {g.pages < 6 && <button className="btn sm" style={{ marginTop: ".6rem" }} disabled={!!busy}
            onClick={() => search({ categories: [g.category], keywords: g.keywords, more: true }, g.key)}>
            {busy === g.key ? "Finding more…" : `5 more ${catLabel(g.category).toLowerCase()} ideas`}</button>}
        </section>)}

        <div className="elf-twist">
          <p className="elf-q" style={{ marginTop: 0 }}>Add a twist</p>
          <p className="hint">Pick up to 3 words and the elf will search again{cats.length ? ` in ${cats.map(catLabel).join(", ")}` : ""}. The first few words come from {name}’s profile.</p>
          <div className="toggles">{kwChoices.map(w => <button key={w} type="button" aria-pressed={kws.includes(w)} onClick={() => toggle(kws, setKws, w, 3)}>{w}</button>)}</div>
          <form className="addrow" onSubmit={addOwn}>
            <input value={own} onChange={e => setOwn(e.target.value)} maxLength={30} placeholder="Your own word, e.g. Coffee" aria-label="Your own keyword" />
            <button className="btn sm" disabled={!own.trim() || kws.length >= 3}>Add</button>
          </form>
          <button className="btn gold" style={{ marginTop: ".7rem" }} disabled={!kws.length || !cats.length || !!busy}
            onClick={async () => { if (await search({ categories: cats, keywords: kws }, "twist")) setKws([]); }}>
            {busy === "twist" ? "The elf is searching…" : "Find ideas with these words"}</button>
        </div>
        <p className="hint">Ideas are AI suggestions; check prices and details before buying. Everything here is saved for you.</p>
      </>}
      <Msg m={msg} />
    </div>
  );
}

const STEPS = [[null, "Thinking"], ["picked", "Picked"], ["bought", "Bought"], ["given", "Given"]];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function GiftStepper({ slug, status, name, onChange }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const at = STEPS.findIndex(([k]) => k === (status || null));
  async function set(s) {
    setBusy(true); setMsg(null);
    try {
      await api(`/api/contests/${slug}/gift`, { body: { status: s } });
      onChange(s);
      setMsg({ text: s === "bought" ? `Lovely! ${cap(name)} will hear a gift is on its way (not who it’s from).` : s === "picked" ? `Noted. ${cap(name)} will hear their Santa has an idea.` : s === "given" ? "Delivered! 🎉" : "Updated." });
    } catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  return (
    <div className="gift-steps">
      <b>Your gift for {name}</b>
      <ol role="group" aria-label="Gift progress">{STEPS.map(([k, label], i) =>
        <li key={label} className={i < at ? "d" : i === at ? "n" : ""}>
          <button disabled={busy} aria-pressed={i === at} onClick={() => set(k)}><i aria-hidden="true">{i < at && Ico.check}</i>{label}</button>
        </li>)}</ol>
      <Msg m={msg} />
    </div>
  );
}

// Their wishlist is empty: the Santa can ask for a hint. The email never says who asked.
function AskHint({ slug, name, aiReady }) {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  async function ask() {
    setBusy(true);
    try { const r = await api(`/api/contests/${slug}/hint`, { body: {} }); setState(r.ok ? { ok: true, text: `Done! ${name} got an email asking for a few wishes. It doesn’t say who asked. You’ll get a nudge when they add some.` } : { text: r.message }); }
    catch (e) { setState({ err: true, text: e.message }); }
    setBusy(false);
  }
  return (
    <div className="hint-ask">
      <p style={{ margin: 0 }}><b>{name} hasn’t added any wishes yet.</b> Ask for a hint and we’ll email them, without saying who asked.</p>
      {state && state.ok ? <p className="msg" role="status">{state.text}</p> : <>
        <div className="row" style={{ marginTop: ".7rem" }}>
          <button className="btn sm red" disabled={busy} onClick={ask}>{busy ? "Asking…" : "🎁 Ask for a hint"}</button>
          <span className="muted" style={{ fontSize: ".88rem" }}>or ask in the chat{aiReady ? ", or let the elf help below" : ""}</span>
        </div>
        {state && <p className={"msg" + (state.err ? " err" : "")} role="status">{state.text}</p>}
      </>}
    </div>
  );
}

// Whether the name of the person you're buying for is on screen. Shared by the Home card, the chat list and the chat,
// so revealing or hiding in one place does it everywhere. Starts hidden each time the page opens.
const ShownCtx = createContext([false, () => {}]);
const YOUR_PERSON = "your person";

// Who you're buying for. Always hidden when the page opens. The first time it's a big gift tag; after that, a compact card.
function Person({ data, slug, reload }) {
  const m = data.match;
  const key = `ss-rev-${slug}`;
  const [seen, setSeen] = useState(null);
  const [open, setOpen] = useContext(ShownCtx);
  const [more, setMore] = useState(false);
  const [gift, setGift] = useState(m && m.giftStatus);
  useEffect(() => { setSeen(store.get(key) === "1"); }, [key]);
  if (!m) return null;
  if (seen === null) return <section className="card person-card" style={{ minHeight: "8rem" }} />;
  if (m.error || m.gone) return <section className="card"><p style={{ margin: 0 }}>{m.error || "The person you drew has left. Ask your organizer to draw names again."}</p></section>;
  const reveal = () => { setOpen(true); if (!seen) { store.set(key, "1"); chime(); } };
  const top = m.wishlist[0];

  if (!seen && !open) return (
    <section className="card night stage">
      <h2 className="display" style={{ fontSize: "2rem" }}>Who are you buying for?</h2>
      <p className="muted">Make sure nobody’s peeking, then reveal your person.</p>
      <div className="tagwrap">
        <div className="tagcard" role="button" tabIndex={0} aria-label="Reveal your person" onClick={reveal}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); reveal(); } }}>
          <div className="face front"><span className="big">🎁</span><p>Tap to reveal</p></div>
          <div className="face back"><small>You’re the Secret Santa for</small><div className="who"></div></div>
        </div>
      </div>
      <button className="btn gold" onClick={reveal}>Reveal my person</button>
    </section>
  );

  return (
    <section className="card person-card">
      <div className={"pc-head" + (open ? " open" : "")}>
        <span className="avatar big" aria-hidden="true">{open ? m.initials : "?"}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <small>You’re buying for</small>
          <b className={open ? "" : "blurred"} aria-hidden={!open}>{open ? m.name : "Hidden name"}</b>
          {open && (m.age || m.birthday) && <span className="age">{[m.age ? `Age ${m.age}` : null, m.birthday ? `🎂 ${m.birthday}` : null].filter(Boolean).join(", ")}</span>}
        </div>
        {open ? <button className="btn sm ghost-light" onClick={() => { setOpen(false); setMore(false); }}>Hide</button>
          : <button className="btn sm gold" onClick={reveal}>Tap to show</button>}
      </div>
      {!open && <p className="hint">Hidden each time you open the app, so nobody spots it over your shoulder.</p>}
      {open && <>
        {top ? <><h3>{m.wishlist.length > 1 ? "Their top wish" : "Their wish"}</h3><ClaimNote name={first(m.name)} /><ul className="wish"><ClaimWish w={top} slug={slug} reload={reload} /></ul></>
          : <AskHint slug={slug} name={first(m.name)} aiReady={data.aiReady} />}
        <button className="more-btn" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Show less" : `Everything about ${first(m.name)}`} <span aria-hidden="true">{more ? "▴" : "▾"}</span></button>
        {more && <div className="more">
          {m.about && <p>{m.about}</p>}
          {m.interests.length > 0 && <><h3>Into</h3><ul className="chips">{m.interests.map(t => <li key={t}>{t}</li>)}</ul></>}
          {m.likes && <><h3>Favourite things</h3><p>{m.likes}</p></>}
          {m.dislikes && <><h3>Please avoid</h3><p>{m.dislikes}</p></>}
          {m.wishlist.length > 1 && <><h3>Full wishlist</h3><ul className="wish">{m.wishlist.map(w => <ClaimWish key={w.id} w={w} slug={slug} reload={reload} />)}</ul></>}
          {!m.about && !m.interests.length && !m.likes && !m.dislikes && m.wishlist.length < 2 && <p className="muted">That’s all they’ve shared so far.</p>}
        </div>}
        {data.aiReady && <Elf slug={slug} match={m} />}
      </>}
      <GiftStepper slug={slug} status={gift} name={open ? first(m.name) : YOUR_PERSON} onChange={setGift} />
    </section>
  );
}

function ChatRows({ data, onOpen }) {
  const m = data.match;
  const cc = data.chatCounts || {};
  const [shown] = useContext(ShownCtx);
  const rows = [];
  if (m && !m.gone && !m.error) rows.push(shown
    ? { side: "giftee", name: first(m.name), sub: "You’re their Secret Santa (they can’t see it’s you)", n: cc.giftee, av: m.initials, color: "var(--pine)" }
    : { side: "giftee", name: "Your person", sub: "Name hidden until you reveal it", n: cc.giftee, av: "🎁", color: "var(--pine)" });
  rows.push({ side: "santa", name: "Your Secret Santa", sub: "Anonymous until the big reveal", n: cc.santa, av: "🎅", color: "var(--holly)" });
  rows.push({ side: "everyone", name: "Everyone", sub: "The whole Secret Santa together, names shown", n: cc.everyone, av: "👥", color: "var(--gold)" });
  return (
    <ul className="chat-rows">{rows.map(r => <li key={r.side}>
      <button onClick={() => onOpen(r.side)}>
        <span className="avatar" style={{ background: r.color }} aria-hidden="true">{r.av}</span>
        <span className="cr-t"><b>{r.name}</b><small>{r.sub}</small></span>
        {r.n > 0 && <span className="nb">{r.n} new</span>}
        {Ico.chev}
      </button>
    </li>)}</ul>
  );
}

function Drawn({ data, slug, reload, setTab, openChat }) {
  const [msg, setMsg] = useState(null);
  const c = data.contest;
  const ended = c.status === "ended";
  const g = data.entry.santaGift;
  return (
    <>
      {ended && data.results && <section className="card wrapped results">
        <div className="center"><div style={{ fontSize: "2.6rem" }} aria-hidden="true">🎉</div><h2>The big reveal!</h2>
          <p className="muted">This Secret Santa has ended. Here’s who was buying for whom.</p></div>
        <ul className="plist">{data.results.map((r, i) => <li key={i}><b>{r.giver}</b> 🎁 {r.receiver}</li>)}</ul>
      </section>}
      {ended && <RunYourOwn moment="reveal" />}
      <div className="home-grid">
        <div><Person data={data} slug={slug} reload={reload} /></div>
        <div>
          <section className="card">
            <h2>Chats</h2>
            <ChatRows data={data} onOpen={openChat} />
            <PushToggle compact prompt="Get a ping when a message arrives?" />
          </section>
          <section className="card">
            <h2>From your Secret Santa</h2>
            {g ? <div className="giftnews" style={{ marginTop: 0 }}><span className="big" aria-hidden="true">{g === "given" ? "🎉" : g === "bought" ? "🎁" : "✨"}</span>
              <div><b>{g === "given" ? "Your gift has been given!" : g === "bought" ? "Your gift is bought!" : "Your Santa has picked your gift."}</b><br /><span className="muted">{g === "bought" ? "It’s wrapped and waiting. No peeking!" : g === "given" ? "Hope you love it." : "They know exactly what to get you."}</span></div></div>
              : <p className="muted" style={{ margin: 0 }}>Someone is shopping for you. Keep your <button className="linkbtn" style={{ padding: 0 }} onClick={() => setTab("wishlist")}>wishlist</button> up to date; they get a nudge when it changes.</p>}
          </section>
          <Exchange c={c} slug={slug} />
          {!ended && c.revealRequested && (data.entry.shared
            ? <section className="card"><p style={{ margin: 0 }}>You’ve shared your match for the big reveal. 🎉</p></section>
            : <section className="card"><p><b>Time for the big reveal!</b> Your organizer asked everyone to share who they had. Nothing is shown unless you agree.</p>
              <Confirm className="btn red" ask="Share it with everyone?" yes="Yes, share" onConfirm={async () => { try { await api(`/api/contests/${slug}/share`, { body: {} }); reload(); } catch (e) { setMsg({ text: e.message, err: true }); } }}>Share my match</Confirm></section>)}
          {!ended && data.reveal && data.reveal.length > 0 && <section className="card">
            <h2>The big reveal</h2>
            <ul className="plist">{data.reveal.map((r, i) => <li key={i}>{r.giver} 🎁 {r.receiver}</li>)}</ul>
          </section>}
        </div>
      </div>
      <Msg m={msg} />
    </>
  );
}

// ---------- Tabs ----------
const GIFTEE_CHIPS = ["What size are you?", "Favourite colour?", "Anything you already have plenty of?", "Any allergies?", "Books, gadgets or something to wear?"];
const SANTA_CHIPS = ["Thank you, Santa! 🎅", "Have a look at my wishlist 🎁", "Surprise me! ✨"];
const EVERYONE_CHIPS = ["Hi everyone! 👋", "When are we swapping gifts? 🎁", "Can’t wait for the big reveal! 🎄"];
const PEOPLE_COLORS = ["#C0283C", "#1F5A44", "#B8892B", "#2E8A64", "#7A3B8F", "#2F6690"];
const colorFor = id => PEOPLE_COLORS[[...String(id || "")].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % PEOPLE_COLORS.length];

// "Everyone": the whole Secret Santa in one conversation, names shown. Open before and after the draw.
function EveryoneChat({ c, slug }) {
  const load = useCallback(async () => {
    const r = await api(`/api/contests/${slug}/everyone`);
    return { messages: r.messages.map(x => ({ ...x, who: x.mine ? "You" : x.name, whoId: x.userId, color: colorFor(x.userId),
      initials: String(x.name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") })) };
  }, [slug]);
  const send = useCallback(body => api(`/api/contests/${slug}/everyone`, { body: { body } }), [slug]);
  const del = useCallback(id => api(`/api/contests/${slug}/everyone?id=${id}`, { method: "DELETE" }), [slug]);
  return (
    <Thread key="everyone" group load={load} send={send} onDelete={del} poll={6000} chips={EVERYONE_CHIPS}
      placeholder={`Message everyone in ${c.name}…`}
      empty={`Say hello to everyone in ${c.name}! Plan the gift exchange, share the excitement, or ask who’s bringing dessert. Everyone here sees your name.`}
      head={<>
        <span className="avatar" style={{ background: "var(--gold)", color: "var(--night)" }} aria-hidden="true">👥</span>
        <div style={{ flex: 1, minWidth: 0 }}><h2>Everyone in {c.name}</h2>
          <p className="hint">Everyone sees your name here. Your Santa chats stay secret.</p></div>
      </>} />
  );
}

function Chats({ data, slug, thread, setThread, onRead }) {
  const c = data.contest;
  const m = data.match;
  const cc = data.chatCounts || {};
  const [shown, setShown] = useContext(ShownCtx);
  const hasPerson = m && !m.gone && !m.error;
  const drawn = c.status !== "open";
  const side = !drawn ? "everyone" : thread || (cc.everyone > 0 && !(cc.santa > 0) && !(cc.giftee > 0) ? "everyone" : cc.santa > 0 && !(cc.giftee > 0) ? "santa" : hasPerson ? "giftee" : "santa");
  useEffect(() => { onRead(side); }, [side]); // eslint-disable-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    const r = await api(`/api/contests/${slug}/chat?side=${side}`);
    const them = side === "giftee" ? (shown ? first(m.name) : "Your person") : "Your Secret Santa";
    return { messages: r.messages.map(x => ({ ...x, who: x.mine ? "You" : them })) };
  }, [slug, side, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = useCallback(body => api(`/api/contests/${slug}/chat`, { body: { side, body } }), [slug, side]);
  // Before the draw only the Everyone chat is open; the two secret chats open once names are drawn.
  if (!drawn) return (
    <div className="chats-one">
      <p className="hint chat-soon">🎅 Your secret chats with your person and your Santa open when names are drawn.</p>
      <EveryoneChat c={c} slug={slug} />
    </div>
  );
  const pick = s => { setThread(s); onRead(s); };
  const giftee = side === "giftee" && hasPerson;
  const them = giftee ? (shown ? first(m.name) : "your person") : "your Secret Santa";
  return (
    <div className="chats-one">
      {hasPerson && <div className="chat-switch" role="group" aria-label="Which chat">
        <button type="button" aria-pressed={side === "giftee"} onClick={() => pick("giftee")}><span aria-hidden="true">🎁</span><span className="l">{shown ? first(m.name) : "Person"}</span>{cc.giftee > 0 && side !== "giftee" && <span className="nb">{cc.giftee}</span>}</button>
        <button type="button" aria-pressed={side === "santa"} onClick={() => pick("santa")}><span aria-hidden="true">🎅</span><span className="l">Santa</span>{cc.santa > 0 && side !== "santa" && <span className="nb">{cc.santa}</span>}</button>
        <button type="button" aria-pressed={side === "everyone"} onClick={() => pick("everyone")}><span aria-hidden="true">👥</span><span className="l">Everyone</span>{cc.everyone > 0 && side !== "everyone" && <span className="nb">{cc.everyone}</span>}</button>
      </div>}
      {!hasPerson && <div className="chat-switch" role="group" aria-label="Which chat">
        <button type="button" aria-pressed={side !== "everyone"} onClick={() => pick("santa")}><span aria-hidden="true">🎅</span><span className="l">Your Santa</span>{cc.santa > 0 && side === "everyone" && <span className="nb">{cc.santa}</span>}</button>
        <button type="button" aria-pressed={side === "everyone"} onClick={() => pick("everyone")}><span aria-hidden="true">👥</span><span className="l">Everyone</span>{cc.everyone > 0 && side !== "everyone" && <span className="nb">{cc.everyone}</span>}</button>
      </div>}
      {side === "everyone" ? <EveryoneChat c={c} slug={slug} /> : <Thread key={side + (shown ? 1 : 0)} load={load} send={send} chips={giftee ? GIFTEE_CHIPS : SANTA_CHIPS}
        placeholder={giftee ? `Message ${them}…` : "Reply to your Secret Santa…"}
        empty={giftee ? `Ask ${them} anything: sizes, favourite colours, what they already own. They won’t know it’s you.` : "Your Secret Santa can message you here with questions. You can reply, and you’ll never see who they are."}
        head={<>
          <span className="avatar" style={{ background: giftee ? "var(--pine)" : "var(--holly)" }} aria-hidden="true">{giftee ? (shown ? (m.name || "?")[0] : "🎁") : "🎅"}</span>
          <div style={{ flex: 1, minWidth: 0 }}><h2>{giftee ? (shown ? `Chat with ${first(m.name)}` : "Chat with your person") : "Chat with your Secret Santa"}</h2>
            <p className="hint">{giftee ? "You appear as “Your Secret Santa”" : "Anonymous until the big reveal"}</p></div>
          {giftee && (shown ? <button type="button" className="linkbtn" onClick={() => setShown(false)}>Hide name</button>
            : <button type="button" className="btn sm gold" onClick={() => setShown(true)}>Show name</button>)}
        </>} />}
    </div>
  );
}

function Wishlist({ build }) {
  const [items, setItems] = useState(null);
  useEffect(() => { api("/api/session").then(s => setItems(s.wishlist || [])).catch(() => setItems([])); }, []);
  return (
    <section className="card wrapped">
      <h2>My wishlist</h2>
      <p className="hint" style={{ marginTop: 0, marginBottom: "1rem" }}>Your Secret Santa sees this list and gets a nudge when you change it. Five stars marks your top wish.</p>
      {items !== null && <WishBuilder startOpen={build} empty={items.length < 2} onAdded={setItems} />}
      {items === null ? <p className="muted">Loading…</p> : <WishlistEditor items={items} onChange={setItems} />}
    </section>
  );
}

function Me({ data, slug, reload, installed }) {
  const [session, setSession] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { api("/api/session").then(setSession).catch(() => {}); }, []);
  const c = data.contest;
  async function signOut() { await api("/api/auth/logout", { body: {} }).catch(() => {}); window.location.href = `/c/${slug}`; }
  return (
    <>
      <ProfileForm profile={data.profile} onSaved={reload} brief />
      {session && <Notifications initial={session.notify} />}
      <SkinPicker compact />
      {data.canManage && <OrganizerLink href={`/organizer/${c.id}`} sub={`People, the draw and reminders for ${c.name}.`} />}
      {!installed && <AddToHome />}
      {c.rules && <Fold id="rules" title="House rules" sub={`For ${c.name}`}><p className="rules" style={{ margin: 0 }}>{c.rules}</p></Fold>}
      <Fold id="history" title="Your Secret Santa history" sub="Who you bought for, year by year"><History slug={slug} /></Fold>
      <Fold id="spaces" title="Your spaces" sub="Your other Secret Santas and groups"><YourSpaces current={slug} /></Fold>
      <p className="me-foot">
        {c.status === "open" && <Confirm className="mf" ask="Leave this Secret Santa?" yes="Leave" onConfirm={async () => { try { await api(`/api/contests/${slug}/join`, { method: "DELETE" }); window.location.href = `/c/${slug}`; } catch (e) { setMsg({ text: e.message, err: true }); } }}>Leave this Secret Santa</Confirm>}
        {c.status === "locked" && <Confirm className="mf" ask="Tell the organizer you can’t take part?" yes="Yes, tell them" disabled={data.entry.optOut}
          onConfirm={async () => { try { await api(`/api/contests/${slug}/optout`, { body: {} }); setMsg({ text: "Thanks for letting us know. Your organizer will sort it out." }); reload(); } catch (e) { setMsg({ text: e.message, err: true }); } }}>
          {data.entry.optOut ? "You’ve asked to opt out" : "I can’t take part anymore"}</Confirm>}
        <button onClick={signOut}>Sign out</button>
      </p>
      <Msg m={msg} />
    </>
  );
}

function TabBar({ tab, setTab, unread }) {
  return (
    <nav className="tabbar" aria-label="Sections">
      {TABS.map(([k, label, icon]) => <button key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>
        <span className="ti" aria-hidden="true">{Ico[icon] || Ico2[icon]}{k === "chats" && unread > 0 && <i className="tn">{unread}</i>}</span>{label}
      </button>)}
    </nav>
  );
}

// Simple top bar for participant pages: no organizer links, just the jingle, the home-screen button and sign in.
function ContestBar({ slug, signedIn, member }) {
  return (
    <nav className="topbar">
      <a className="brand" href={`/c/${slug}`} aria-label="Santa’s Secret Space"><Logo size={30} withName /></a>
      <div className="topnav">
        <JingleButton />
        {!member && <AddToHome compact />}
        <StartMenu signedIn={signedIn === true} />
        {signedIn === false && <a href={`/signin?next=/c/${slug}`}>Sign in</a>}
      </div>
    </nav>
  );
}

export default function ContestPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [party, setParty] = useState(false);
  const [help, setHelp] = useState(false);
  const [tab, setTabState] = useState("home");
  const [thread, setThread] = useState(null);
  const [personId, setPersonId] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [build, setBuild] = useState(false);
  const shown = useState(false);
  // Hide the name again whenever the app goes to the background, so it's never left on screen.
  useEffect(() => {
    const away = () => { if (document.visibilityState === "hidden") shown[1](false); };
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    store.set("ss-last", slug);
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || !!window.navigator.standalone);
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (h.startsWith("chat")) { if (h === "chat-everyone") setThread("everyone"); setTabState("chats"); return; }
      if (h === "build") { setTabState("wishlist"); setBuild(true); return; }
      if (TABS.some(([k]) => k === h)) setTabState(h);
    };
    fromHash();
    const fromPop = () => { if (!window.location.hash) { setPersonId(null); setTabState("home"); } else fromHash(); };
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", fromPop);
    return () => { window.removeEventListener("hashchange", fromHash); window.removeEventListener("popstate", fromPop); };
  }, [slug]);
  // Each section is a step in the history, so the phone's Back button returns to the one before (22 Dec 2026).
  const setTab = t => { if (t !== "people") setPersonId(null); setTabState(t); const url = t === "home" ? window.location.pathname : `${window.location.pathname}#${t}`; if (url !== window.location.pathname + window.location.hash) history.pushState(null, "", url); window.scrollTo({ top: 0 }); };

  const celebrate = () => { setParty(true); chime(); setTimeout(() => setParty(false), 3500); };
  const load = useCallback(async () => {
    try {
      const d = await api(`/api/contests/${slug}`);
      // Came back from the email link with a half-finished sign-up: finish joining automatically.
      const draft = readDraft(slug);
      if (d.signedIn && d.contest.status === "open" && !(d.entry && !d.entry.optOut) && draft && draft.f && draft.f.name) {
        try {
          await api("/api/profile", { body: { name: draft.f.name, nameOnly: true } });
          await api(`/api/contests/${slug}/join`, { body: {} });
          clearDraft(slug); celebrate(); setHelp(true);
          setData(await api(`/api/contests/${slug}`)); setErr(""); return;
        } catch {}
      }
      setData(d); setErr("");
    } catch (e) { setErr(e.message); }
  }, [slug]);
  useEffect(() => { load(); }, [load]);

  const c = data && data.contest;
  const open = c && c.status === "open";
  const joined = data && data.entry && !data.entry.optOut;
  const member = data && data.signedIn && ((open && joined) || (!open && data.entry && data.entry.inDraw));
  const unread = data && data.chatCounts ? (data.chatCounts.santa || 0) + (data.chatCounts.giftee || 0) + (data.chatCounts.everyone || 0) : 0;
  const openPerson = id => { setPersonId(id); setTab("people"); };
  const openChat = side => { setThread(side); setTab("chats"); markRead(side); };
  function markRead(side) { setData(d => d && d.chatCounts ? { ...d, chatCounts: { ...d.chatCounts, [side]: 0 } } : d); }

  const facts = c ? [c.budget, open && c.closeAt ? `Names drawn ${fmtDate(c.closeAt, false).replace(/ \d{4}$/, "")}` : null,
    c.exchangeOn ? `Exchange ${dayFmt(c.exchangeOn)}` : c.date ? `Exchange ${c.date}` : null].filter(Boolean) : [];

  return (
    <ShownCtx.Provider value={shown}>
    <div className={"contest-page" + (member ? " app" : "") + (member && tab === "chats" ? " chat-mode" : "")}>
      <ContestBar slug={slug} signedIn={data ? data.signedIn : null} member={member} />
      {member && data.group && <Wayfinder crumbs={[{ label: data.group.name, href: groupHref(data.group.slug), back: data.group.name }, { label: c ? c.name : "Secret Santa" }]} />}
      <Confetti show={party} />
      <Scene compact slim={member && tab !== "home"}>
        {c && <span className="invited">{member ? (c.status === "ended" ? "It’s a wrap 🎉" : open ? "Secret Santa" : "Names are drawn 🎁") : open ? (c.organizer ? `${c.organizer} invited you to` : "You’re invited to") : "Secret Santa"}</span>}
        <h1>{c ? c.name : err ? "Secret Santa" : "…"}</h1>
        {c && facts.length > 0 && <p className="factline">{facts.join(" · ")}</p>}
        {/* The group is reached from the bar at the top and the menu at the bottom (22 Dec 2026). */}
        {c && !member && <Faces faces={data.faces} count={data.count} />}
        {c && open && member && <ShareButton label="Invite people" heading={`Invite people to ${c.name}`}
          intro="Anyone with this link can join until names are drawn. Send it only to people you want in."
          title={c.name} text={`Join our Secret Santa, “${c.name}”! 🎄 Sign up here before names are drawn:`}
          url={`${typeof window !== "undefined" ? window.location.origin : ""}/c/${slug}`} />}
      </Scene>

      {member && (data.group ? <GroupTabLinks slug={data.group.slug} active="home" /> : <TabBar tab={tab} setTab={setTab} unread={unread} />)}
      <main className={"page" + (member ? " app-page" : "")}>
        {member && data.group && <SantaSections tab={tab} setTab={setTab} unread={unread} />}
        {err && <section className="card"><h2>Hmm, no sleigh here</h2><p>{err}</p><a className="btn red" href="/">Go to the home page</a></section>}
        {!data && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}

        {c && !member && open && <>
          <JoinCard data={data} slug={slug} onJoined={() => { celebrate(); setHelp(true); load(); }} />
          <details className="card how">
            <summary>How does this work?</summary>
            <ul className="mini-steps" style={{ marginTop: ".9rem" }}>
              <li><span className="n">1</span><span>Join with your name and email. Then, if you like, tell your Santa what you’re into.</span></li>
              <li><span className="n">2</span><span>{c.closeAt ? `On ${fmtDate(c.closeAt)}` : "When everyone’s in"}, names are drawn at random and you get an email with the person you’re buying for.</span></li>
              <li><span className="n">3</span><span>Come back here to reveal their name, see their wishlist and chat with them anonymously.</span></li>
            </ul>
            {c.rules && <><h3>House rules</h3><p className="rules" style={{ margin: 0 }}>{c.rules}</p></>}
          </details>
        </>}

        {c && !member && !open && !data.signedIn && <section className="card wrapped">
          <EmailVerify next={`/c/${slug}`} title="Names have been drawn!" intro="Sign in with the email you joined with to reveal who you’re buying for." button="Email me a code" />
        </section>}
        {c && !member && !open && data.signedIn && <section className="card"><h2>Names have been drawn</h2><p style={{ margin: 0 }}>You’re not part of this round. If that’s a mistake, ask your organizer.</p></section>}

        {member && tab === "home" && (help && open
          ? <HelpSanta data={data} onDone={() => { setHelp(false); load(); window.scrollTo({ top: 0 }); }} goWishlist={() => { setHelp(false); setTab("wishlist"); }} />
          : open ? <Waiting data={data} setTab={setTab} installed={installed} slug={slug} reload={load} openPerson={openPerson} />
            : <Drawn data={data} slug={slug} reload={load} setTab={setTab} openChat={openChat} />)}
        {member && tab === "wishlist" && <Wishlist build={build} />}
        {member && tab === "people" && <PeopleTab data={data} slug={slug} reload={load} personId={personId} setPersonId={id => { setPersonId(id); window.scrollTo({ top: 0 }); }} />}
        {member && tab === "chats" && <Chats data={data} slug={slug} thread={thread} setThread={setThread} onRead={markRead} />}
        {member && tab === "me" && <Me data={data} slug={slug} reload={load} installed={installed} />}
      </main>
      <footer className="footer"><p className="footer-logo"><Logo size={28} withName /></p><p>Made with tinsel and a little elf magic ✨</p></footer>
    </div>
    </ShownCtx.Provider>
  );
}
