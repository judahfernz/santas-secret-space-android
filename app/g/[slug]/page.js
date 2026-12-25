"use client";
import HomeCard from "../keepsakes/HomeCard";
import { useGameUnread } from "../games/useGameUnread";
import HuntBanner from "../hunt/HuntBanner";
import "../hunt/hunt.css";
import { Gamepad2, Users, Network } from "lucide-react";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../components/Scene";
import { api, Msg, TopBar, useSession, SignInForm, Footer, WishItem, WishlistEditor, Confirm, Ico } from "../../components/ui";
import { ProfileForm, Notifications, Fold, OrganizerLink } from "../../components/Profile";
import { ShareButton, InvitePanel } from "../../components/Share";
import { IconButton } from "../../components/icons";
import { YourSpaces } from "../../components/StartMenu";
import { KIND_LABEL, KIND_ICON, MONTHS, BirthdayPicker } from "../shared";
import { usePush } from "../../components/Push";
import "../groups.css";
import "../dashboard.css";
import "../app-tabs.css";
import "../../components/view-edit.css";
import Today, { GiftNotes, QotdSetting } from "../daily/Today";
import { DateHelp, DateAsks, HiddenIdeas } from "./Suggest";
import ClaimWishBase from "../../components/ClaimWish";
// Status switched off 22 Dec 2026 (Judah): no dedicated status feed; reels and videos stay inside games. Bring back by undoing these comments.
// import { StatusBar, StatusRing } from "../Status";
import { AskToJoin, JoinRequests } from "../JoinRequests";
import dynamic from "next/dynamic";
// 22 Dec 2026 (speed): the parts most people don't open on every visit load only when they're needed, so the group
// page itself opens faster. Each shows a small "Loading…" for a moment the first time.
const Wait = () => <p className="muted center" style={{ padding: "1.5rem 0" }}><span className="ld-xmas">Loading…</span></p>;
const GamesTab = dynamic(() => import("../games/GamesTab"), { ssr: false, loading: Wait });
const Thread = dynamic(() => import("../../components/Thread"), { ssr: false, loading: Wait });
const WishBuilder = dynamic(() => import("../../components/WishBuilder"), { ssr: false, loading: () => null });
const SkinPicker = dynamic(() => import("../../components/SkinPicker"), { ssr: false, loading: () => null });

const COLORS = ["#C0283C", "#1F5A44", "#B8892B", "#2E8A64", "#7A3B8F"];
const first = n => String(n || "").trim().split(/\s+/)[0] || "";
const bdText = b => b ? `${b.day} ${MONTHS[b.month - 1].slice(0, 3)}` : "";
const STATUS = { open: "Sign-ups open", locked: "Names drawn", ended: "Ended" };
const untilText = iso => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
// For a datetime-local input: a Date as local "YYYY-MM-DDTHH:MM".
const localInput = d => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60e3); return x.toISOString().slice(0, 16); };

// Everyone the group knows about: members ("u:") and relatives who aren't on the app ("p:").
function nodesOf(d) {
  const color = {};
  return [
    ...d.members.map((m, i) => ({ key: "u:" + m.id, id: m.id, member: true, name: m.name || "Someone", initials: m.initials, birthday: m.birthday, isMe: m.isMe, color: COLORS[i % COLORS.length], m })),
    ...d.people.map(p => ({ key: "p:" + p.id, id: p.id, member: false, name: p.name, initials: p.initials, birthday: p.birthday, color: "#8A7F6A", p }))
  ].map(n => (color[n.key] = n, n));
}

function family(d) {
  const parents = {}, kids = {}, spouses = {};
  for (const r of d.relations) {
    if (r.kind === "parent") { (parents[r.b] = parents[r.b] || []).push(r.a); (kids[r.a] = kids[r.a] || []).push(r.b); }
    else { (spouses[r.a] = spouses[r.a] || []).push(r.b); (spouses[r.b] = spouses[r.b] || []).push(r.a); }
  }
  const P = k => parents[k] || [], K = k => kids[k] || [], S = k => spouses[k] || [];
  const uniq = (a, not) => [...new Set(a)].filter(x => !not.includes(x));
  return {
    parents: P, kids: K, spouses: S,
    grandparents: k => uniq(P(k).flatMap(P), []),
    grandkids: k => uniq(K(k).flatMap(K), []),
    siblings: k => uniq(P(k).flatMap(K), [k])
  };
}

// ---------- People ----------
function Avatar({ n, big }) {
  return <span className={"avatar" + (big ? " big" : "")} style={{ background: n.color }} aria-hidden="true">{n.initials}</span>;
}

// A couple's anniversary, for either partner.
const annOf = (d, key) => { const c = ((d.extra && d.extra.couples) || []).find(c => c.anniversary && (c.a === key || c.b === key)); return c ? c.anniversary : null; };

// A wish on someone else's list with Reserve / Bought; saved through the group, shown everywhere that list is seen.
const ClaimWish = ({ w, slug, reload }) => <ClaimWishBase w={w} endpoint={`/api/groups/${slug}`} extra={{ action: "claim" }} reload={reload} />;

function Profile({ d, nodeKey, onBack, onOpen, reload }) {
  const nodes = nodesOf(d); const by = Object.fromEntries(nodes.map(n => [n.key, n]));
  const n = by[nodeKey];
  if (!n) return null;
  const f = family(d);
  const names = list => list.map(k => by[k]).filter(Boolean);
  const rel = [["Parents", f.parents(n.key)], ["Married to", f.spouses(n.key)], ["Children", f.kids(n.key)], ["Brothers and sisters", f.siblings(n.key)],
    ["Grandparents", f.grandparents(n.key)], ["Grandchildren", f.grandkids(n.key)]].map(([l, ks]) => [l, names(ks)]).filter(([, ns]) => ns.length);
  const m = n.m;
  return (
    <section className="card wrapped">
      <button className="linkbtn" onClick={onBack}>← Everyone</button>
      <div className="row" style={{ gap: ".9rem", margin: ".6rem 0 1rem", flexWrap: "nowrap" }}>
        {/* status ring switched off 22 Dec 2026: n.member && m ? <StatusRing slug={d.group.slug} userId={m.id}><Avatar n={n} big /></StatusRing> : */}<Avatar n={n} big />
        <div><h2 style={{ margin: 0 }}>{n.name}{n.isMe ? " (you)" : ""}</h2>
          <span className="muted">{n.member ? (m.owner ? "Group owner" : m.role === "admin" ? "Group admin" : "Member") : "No account of their own"}{n.birthday ? `, birthday ${bdText(n.birthday)}${n.birthday.suggested ? ` (suggested by ${n.birthday.suggested})` : ""}` : ""}</span>
          {!n.member && n.p.carers.length > 0 && <span className="muted" style={{ display: "block" }}>Looked after by {n.p.carers.join(" and ")}</span>}
          {annOf(d, n.key) && <span className="muted" style={{ display: "block" }}>💍 Anniversary {bdText(annOf(d, n.key))}{annOf(d, n.key).suggested ? ` (suggested by ${annOf(d, n.key).suggested})` : ""}</span>}</div>
      </div>
      <DateHelp d={d} n={n} spouses={names(f.spouses(n.key))} reload={reload} />
      {rel.length > 0 && <><h3>Family</h3><ul className="g-rows">{rel.map(([l, ns]) => <li key={l}><div className="g-row" style={{ cursor: "default" }}>
        <span className="g-t"><small>{l}</small><span>{ns.map((x, i) => <span key={x.key}>{i > 0 && ", "}<button className="linkbtn" style={{ padding: 0 }} onClick={() => onOpen(x.key)}>{x.name}</button></span>)}</span></span>
      </div></li>)}</ul></>}
      {m && <>
        {m.about && <p style={{ marginTop: "1rem" }}>{m.about}</p>}
        {(m.interests || []).length > 0 && <><h3 className="g-sub">Into</h3><ul className="chips">{m.interests.map(t => <li key={t}>{t}</li>)}</ul></>}
        {m.likes && <><h3 className="g-sub">Favourite things</h3><p>{m.likes}</p></>}
        {m.dislikes && <><h3 className="g-sub">Please avoid</h3><p>{m.dislikes}</p></>}
        <h3 className="g-sub">Wishlist</h3>
        {!m.isMe && m.wishlist.length > 0 && <p className="hint gc-note">Reserve a gift so nobody else buys it too. It shows in every group and Secret Santa {first(m.name)} is in, and {first(m.name)} never sees it.</p>}
        {m.wishlist.length ? <ul className="wish">{m.wishlist.map(w => !m.isMe
          ? <ClaimWish key={w.id} w={w} slug={d.group.slug} reload={reload} />
          : <WishItem key={w.id} item={w} />)}</ul>
          : <p className="muted">{m.isMe ? <>Your wishlist is empty. <a href="/profile#wishlist">Add a few things</a>.</> : `${first(m.name)} hasn’t added any wishes yet.`}</p>}
      </>}
      {!n.member && <RelativeProfile d={d} p={n.p} reload={reload} onBack={onBack} />}
      {!n.isMe && <HiddenIdeas key={"hi" + n.key} d={d} n={n} wishes={(m ? m.wishlist : n.p.wishlist) || []} />}
      {!n.isMe && <GiftNotes key={n.key} subject={n.key} name={first(n.name)} />}
    </section>
  );
}

// A relative without an account: what they like and their wishlist. The people who look after them
// (whoever added them, their parents, children or partner in the tree) and admins can change both.
function RelativeProfile({ d, p, reload, onBack }) {
  const [mode, setMode] = useState(null);   // null, "wish" or "edit"
  const [items, setItems] = useState(p.wishlist);
  useEffect(() => { setItems(p.wishlist); }, [p.wishlist]);
  const call = body => api(`/api/groups/${d.group.slug}`, { body: { ...body, personId: p.id } });
  const ops = {
    add: w => call({ ...w, action: "personWish", id: undefined }),
    edit: w => call({ ...w, action: "personWish" }),
    remove: id => call({ action: "personWishRemove", id })
  };
  const nm = first(p.name);
  const family = d.group.kind === "family";
  return (
    <>
      {p.about && <><h3 className="g-sub">About {nm}</h3><p>{p.about}</p></>}
      <h3 className="g-sub">Wishlist</h3>
      {mode === "wish" ? <>
        <WishlistEditor items={items} who={nm} ops={ops} onChange={list => { setItems(list); reload(); }} />
        <WishBuilder forPerson={{ slug: d.group.slug, id: p.id, name: nm }} addItem={ops.add} empty={items.length < 2} onAdded={list => { setItems(list); reload(); }} />
        <button className="btn sm" style={{ marginTop: ".8rem" }} onClick={() => setMode(null)}>Done</button>
      </> : <>
        {family && p.wishlist.length > 0 && <p className="hint gc-note">Reserve a gift so nobody else in the family buys it too.</p>}
        {p.wishlist.length ? <ul className="wish">{p.wishlist.map(w => family
          ? <ClaimWish key={w.id} w={w} slug={d.group.slug} reload={reload} />
          : <WishItem key={w.id} item={w} />)}</ul>
          : <p className="muted">{p.canEdit ? `${nm}’s wishlist is empty. Add a few ideas so the family knows what to get.` : `No wishes for ${nm} yet. ${p.carers.length ? `Ask ${p.carers.join(" or ")}.` : ""}`}</p>}
      </>}
      {p.canEdit && !mode && <WishBuilder forPerson={{ slug: d.group.slug, id: p.id, name: nm }} addItem={ops.add} empty={p.wishlist.length < 2} onAdded={() => reload()} />}
      {p.canEdit && !mode && <div className="row rp-actions">
        <button className="btn red sm" onClick={() => setMode("wish")}>{p.wishlist.length ? `Edit ${nm}’s wishlist` : `Start ${nm}’s wishlist`}</button>
        <button className="btn sm" onClick={() => setMode("edit")}>Edit details</button>
      </div>}
      {mode === "edit" && <EditRelative d={d} p={p} reload={reload} onDone={() => setMode(null)} onRemoved={onBack} />}
    </>
  );
}

function EditRelative({ d, p, reload, onDone, onRemoved }) {
  const [name, setName] = useState(p.name);
  const [date, setDate] = useState(p.date || "");
  const [about, setAbout] = useState(p.about || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const call = async (body, after) => {
    setBusy(true); setMsg(null);
    try { await api(`/api/groups/${d.group.slug}`, { body }); await reload(); after(); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  };
  return (
    <div className="rp-edit">
      <label htmlFor="er-n">Name</label>
      <input id="er-n" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
      <label>Birthday (optional)</label>
      <BirthdayPicker id="er-b" value={date} onChange={setDate} />
      <label htmlFor="er-a">What they like (optional)</label>
      <textarea id="er-a" value={about} maxLength={300} onChange={e => setAbout(e.target.value)} placeholder="Dinosaurs and drawing, shoe size 11" style={{ minHeight: "4rem" }} />
      <div className="row" style={{ marginTop: ".9rem" }}>
        <button className="btn red sm" disabled={busy || !name.trim()} onClick={() => call({ action: "editPerson", id: p.id, name, date, about }, onDone)}>{busy ? "Saving…" : "Save"}</button>
        <button className="btn sm" onClick={onDone}>Cancel</button>
        <Confirm ask={`Remove ${first(p.name)} from the group?`} yes="Remove" onConfirm={() => call({ action: "removePerson", id: p.id }, onRemoved)}>Remove</Confirm>
      </div>
      <Msg m={msg} />
    </div>
  );
}

// Any member can add a child, parent or partner who has no account, then keep their wishlist and birthday.
const DEP_REL = [["son", "My son"], ["daughter", "My daughter"], ["child", "My child"], ["mother", "My mother"], ["father", "My father"], ["parent", "My parent"], ["spouse", "My partner"]];
function AddRelative({ d, reload, onAdded, onCancel }) {
  const meKey = "u:" + d.me.id;
  const f = family(d);
  const nodes = nodesOf(d).filter(n => n.key !== meKey);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [rel, setRel] = useState("son");
  const [other, setOther] = useState(f.spouses(meKey)[0] || "");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const kid = ["son", "daughter", "child"].includes(rel), parent = ["mother", "father", "parent"].includes(rel);
  const changeRel = r => { setRel(r); setOther(["son", "daughter", "child"].includes(r) ? (f.spouses(meKey)[0] || "") : ""); };
  async function add() {
    setBusy(true); setMsg(null);
    try {
      const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "addPerson", name, date, about, rel, other: kid || parent ? other : "" } });
      await reload(); onAdded && onAdded(r.id, r.note);
    } catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  return (
    <div className="add-rel">
      <label htmlFor="ar-n" className="first">Their name</label>
      <input id="ar-n" value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="e.g. Aarav, or Grandpa Joseph" />
      <label htmlFor="ar-r">They are</label>
      <select id="ar-r" value={rel} onChange={e => changeRel(e.target.value)}>{DEP_REL.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      {(kid || parent) && <>
        <label htmlFor="ar-o">{kid ? "Their other parent (optional)" : "Their partner (optional)"}</label>
        <select id="ar-o" value={other} onChange={e => setOther(e.target.value)}>
          <option value="">{kid ? "Not on here, or skip" : "Skip"}</option>
          {nodes.map(n => <option key={n.key} value={n.key}>{n.name}</option>)}
        </select>
        {kid && <p className="hint" style={{ marginTop: ".3rem" }}>They can look after {name.trim() ? first(name) : "them"} with you: edit the wishlist and birthday.</p>}
      </>}
      <label>Birthday (optional)</label>
      <BirthdayPicker id="ar-b" value={date} onChange={setDate} />
      <label htmlFor="ar-a">What they like (optional)</label>
      <textarea id="ar-a" value={about} maxLength={300} onChange={e => setAbout(e.target.value)} placeholder="Dinosaurs and drawing, shoe size 11" style={{ minHeight: "3.5rem" }} />
      <div className="row" style={{ marginTop: ".9rem" }}>
        <button className="btn red" disabled={busy || !name.trim()} onClick={add}>{busy ? "Adding…" : "Add to the family"}</button>
        {onCancel && <button className="btn" type="button" onClick={onCancel}>Cancel</button>}
      </div>
      <Msg m={msg} />
    </div>
  );
}

// Kids and relatives you look after in your other family groups who aren't here yet: add them in one tap.
// It's the same person, so their wishlist, birthday and reservations come along.
const LINK_WORD = { son: "Your son", daughter: "Your daughter", child: "Your child", mother: "Your mother", father: "Your father", parent: "Your parent" };
function LinkSuggestions({ d, reload, onAdded }) {
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const list = d.linkable || [];
  if (!list.length) return null;
  async function link(p) {
    setBusy(p.id); setMsg(null);
    try { const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "linkPerson", fromId: p.id } }); await reload(); onAdded && onAdded(r.id); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(null); }
  }
  return (
    <div className="link-sug">
      <h3 className="g-sub">From your other family groups</h3>
      <p className="hint" style={{ marginTop: 0 }}>Already added somewhere else. Add them here if they belong in {d.group.name} too; their wishlist and birthday come along.</p>
      <ul className="g-rows">{list.map(p => <li key={p.id}><div className="g-row" style={{ cursor: "default" }}>
        <span className="avatar" style={{ background: "#8A7F6A" }} aria-hidden="true">{p.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("")}</span>
        <span className="g-t"><b>{p.name}</b><small>{[LINK_WORD[p.rel], `in ${p.from}`, p.birthday ? `🎂 ${bdText(p.birthday)}` : null].filter(Boolean).join(", ")}</small></span>
        <button className="btn sm red" style={{ color: "#fff" }} disabled={busy === p.id} onClick={() => link(p)}>{busy === p.id ? "Adding…" : "Add here"}</button>
      </div></li>)}</ul>
      <Msg m={msg} />
    </div>
  );
}

// Me tab: the children and older relatives you look after, and a way to add one.
function LookAfter({ d, reload, onOpen }) {
  const [adding, setAdding] = useState(false);
  const mine = d.people.filter(p => p.mine);
  const nodes = Object.fromEntries(nodesOf(d).map(n => [n.key, n]));
  return (
    <section className="card la-card" id="look-after">
      <h2>People you look after</h2>
      <p className="hint" style={{ marginTop: ".3rem" }}>Kids, grandparents or anyone without an account. Add them so the family sees their birthday and wishlist.</p>
      {mine.length > 0 && <ul className="g-rows">{mine.map(p => <li key={p.id}><button className="g-row" onClick={() => onOpen("p:" + p.id)}>
        <Avatar n={nodes["p:" + p.id]} />
        <span className="g-t"><b>{p.name}</b><small>{[`${p.wishlist.length} ${p.wishlist.length === 1 ? "wish" : "wishes"}`, p.birthday ? `🎂 ${bdText(p.birthday)}` : null, p.carers.length > 1 ? `with ${p.carers.filter(c => c !== "you").join(", ")}` : null].filter(Boolean).join(", ")}</small></span>
      </button></li>)}</ul>}
      <LinkSuggestions d={d} reload={reload} onAdded={id => onOpen("p:" + id)} />
      {adding ? <AddRelative d={d} reload={reload} onCancel={() => setAdding(false)} onAdded={id => { setAdding(false); onOpen("p:" + id); }} />
        : <button className="btn sm" style={{ marginTop: ".7rem" }} onClick={() => setAdding(true)}>+ Add a new child or relative</button>}
    </section>
  );
}

function PeopleTab({ d, reload, open, setOpen, view, setView }) {
  const [adding, setAdding] = useState(false);
  const [kidOpen, setKidOpen] = useState({});   // parent key → children shown or folded
  if (open) return <Profile d={d} nodeKey={open} onBack={() => setOpen(null)} onOpen={setOpen} reload={reload} />;
  const isFamily = d.group.kind === "family";
  const admin = d.me.role === "admin";
  const views = [["all", "Everyone"], ...(isFamily ? [["tree", "Family tree"]] : []), ["calendar", "Birthdays"]];
  const v = views.some(x => x[0] === view) ? view : "all";
  const nodes = nodesOf(d);
  // Relatives without an account who are a member's child are listed under that parent (both parents, if both are members).
  const fam = family(d);
  const memberKeys = new Set(nodes.filter(n => n.member).map(n => n.key));
  const kidsOf = key => nodes.filter(k => !k.member && fam.parents(k.key).includes(key));
  const loose = nodes.filter(k => !k.member && !fam.parents(k.key).some(pk => memberKeys.has(pk)));
  // A child shows open under the first parent in the list and folded under the other, so the list stays short.
  const firstParent = {};
  for (const n of nodes.filter(n => n.member)) for (const k of kidsOf(n.key)) if (!firstParent[k.key]) firstParent[k.key] = n.key;
  const isOpen = pk => kidOpen[pk] !== undefined ? kidOpen[pk] : kidsOf(pk).some(k => firstParent[k.key] === pk);
  const relWord = (pk, kk) => { const r = d.relations.find(r => r.kind === "parent" && r.a === pk && r.b === kk); return r && ["son", "daughter"].includes(r.label) ? (r.label === "son" ? "Son" : "Daughter") : "Child"; };
  return (
    <>
      {/* 22 Dec 2026 audit: a little space so "Status" doesn't sit on the scene's artwork on People. */}
      {/* <div style={{ paddingTop: ".6rem" }}><StatusBar d={d} /></div>  status switched off 22 Dec 2026 */}
      {d.me.role === "admin" && <JoinRequests slug={d.group.slug} onChange={reload} />}
      <div className="pseg" role="group" aria-label="Show">{views.map(([k, l]) =>
        <button key={k} type="button" aria-pressed={v === k} onClick={() => setView(k)}>{l}</button>)}</div>
      {v === "all" && <>
        <section className="card">
          <h2>Everyone ({d.members.length})</h2>
          <p className="hint" style={{ marginTop: ".3rem" }}>Tap anyone to see what they like, their wishlist and their birthday.</p>
          <ul className="g-rows">{nodes.filter(n => n.member).map(n => <Fragment key={n.key}><li><button className="g-row" onClick={() => setOpen(n.key)}>
            <Avatar n={n} />
            <span className="g-t"><b>{n.name}{n.isMe ? " (you)" : ""}</b>
              <small>{[n.m.owner ? "Owner" : n.m.role === "admin" ? "Admin" : null, `${n.m.wishlist.length} ${n.m.wishlist.length === 1 ? "wish" : "wishes"}`, n.birthday ? `🎂 ${bdText(n.birthday)}` : null].filter(Boolean).join(", ")}</small></span>
          </button></li>
            {/* Their children without an account, set in a little under them; each parent's list folds */}
            {kidsOf(n.key).length > 0 && <li className="g-kid g-kidbar"><button type="button" aria-expanded={isOpen(n.key)} onClick={() => setKidOpen({ ...kidOpen, [n.key]: !isOpen(n.key) })}>
              <span aria-hidden="true">{isOpen(n.key) ? "▾" : "▸"}</span> {isOpen(n.key) ? `Hide ${kidsOf(n.key).length === 1 ? "child" : "children"}` : `${kidsOf(n.key).length === 1 ? "Child" : `${kidsOf(n.key).length} children`}: ${kidsOf(n.key).map(k => first(k.name)).join(", ")}`}
            </button></li>}
            {isOpen(n.key) && kidsOf(n.key).map(k => <li key={n.key + k.key} className="g-kid"><button className="g-row" onClick={() => setOpen(k.key)}>
              <Avatar n={k} />
              <span className="g-t"><b>{k.name}</b>
                <small>{[relWord(n.key, k.key), `${k.p.wishlist.length} ${k.p.wishlist.length === 1 ? "wish" : "wishes"}`, k.birthday ? `🎂 ${bdText(k.birthday)}` : null].filter(Boolean).join(", ")}</small></span>
            </button></li>)}
          </Fragment>)}</ul>
          {loose.length > 0 && <><h3 className="g-sub">Without an account ({loose.length})</h3>
            <ul className="g-rows">{loose.map(n => <li key={n.key}><button className="g-row" onClick={() => setOpen(n.key)}>
              <Avatar n={n} />
              <span className="g-t"><b>{n.name}</b>
                <small>{[`${n.p.wishlist.length} ${n.p.wishlist.length === 1 ? "wish" : "wishes"}`, n.birthday ? `🎂 ${bdText(n.birthday)}` : null, n.p.carers.length ? `with ${n.p.carers.join(" and ")}` : null].filter(Boolean).join(", ")}</small></span>
            </button></li>)}</ul></>}
          {/* Children and relatives without an account belong to family groups only. */}
          {isFamily && (adding ? <><LinkSuggestions d={d} reload={reload} onAdded={id => { setAdding(false); setOpen("p:" + id); }} />
            <h3 className="g-sub">Add a new child or relative</h3><AddRelative d={d} reload={reload} onCancel={() => setAdding(false)} onAdded={id => { setAdding(false); setOpen("p:" + id); }} /></>
            : <button className="btn sm" style={{ marginTop: ".8rem" }} onClick={() => setAdding(true)}>+ Add a child or relative without an account</button>)}
        </section>
        {admin ? <InviteCard d={d} reload={reload} /> : <MemberInvite d={d} reload={reload} />}
      </>}
      {v === "tree" && <>
        <section className="card wrapped"><h2>Family tree</h2><Tree d={d} onOpen={setOpen} /></section>
        <Relate d={d} reload={reload} />
      </>}
      {v === "calendar" && <section className="card wrapped"><h2>{isFamily ? "Birthdays and anniversaries" : "Birthdays"}</h2><Calendar d={d} onOpen={setOpen} /></section>}
    </>
  );
}

// Admins only: invite by sharing the group link or by email, and see who hasn't accepted yet.
function inviteSummary(r) {
  return r.results.map(x => `${x.email}: ${x.status === "sent" ? "invited" : x.status === "member" ? "already a member" : "didn’t send"}`).join("; ");
}
const joinUrl = d => `${typeof window !== "undefined" ? window.location.origin : ""}/g/join/${d.joinCode}`;
// 18 Dec 2026 (Judah): every member can invite, by link or by email. Admins also get the extras (temporary invites,
// a new link, resend and cancel) in InviteCard below.
function MemberInvite({ d, reload }) {
  return (
    <section className="card wrapped" id="invite">
      <h2>Invite more people</h2>
      <p className="hint" style={{ marginTop: ".3rem" }}>Share the group link with people you trust, or we’ll email them a personal invite. They join as soon as they open it.</p>
      <InvitePanel url={joinUrl(d)} title={`Join ${d.group.name}`} text={`Join ${d.group.name} on Santa’s Secret Space 🎄`}
        emailInvite={async emails => { const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "invite", emails } }); reload(); return inviteSummary(r); }}
        emailNote="A personal invite only works for that email address." />
    </section>
  );
}
function InviteCard({ d, reload, id = "invite" }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const call = async (b, ok) => {
    setBusy(true); setMsg(null);
    try { const r = await api(`/api/groups/${d.group.slug}`, { body: b }); if (ok) setMsg({ text: ok }); await reload(); return r; }
    catch (e) { setMsg({ text: e.message, err: true }); return null; }
    finally { setBusy(false); }
  };
  return (
    <section className="card wrapped" id={id}>
      <h2>Invite more people</h2>
      <p className="hint" style={{ marginTop: ".3rem" }}>Groups are invite-only. Share the group link with people you trust, or we’ll email them a personal invite.</p>
      <InvitePanel url={joinUrl(d)} title={`Join ${d.group.name}`} text={`Join ${d.group.name} on Santa’s Secret Space 🎄`}
        emailInvite={async emails => { const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "invite", emails } }); reload(); return inviteSummary(r); }}
        emailNote="A personal invite only works for that email address." />
      <TempInvite d={d} reload={reload} />
      <div style={{ marginTop: ".8rem" }}>
        <Confirm ask="Make a new link? The old one stops working." yes="New link" danger={false} onConfirm={() => call({ action: "resetLink" }, "New link made. The old one no longer works.")}>Make a new link</Confirm>
      </div>
      {d.invites.length > 0 && <><h3 className="g-sub">Waiting to accept</h3><ul className="g-rows">{d.invites.map(i => <li key={i.id}><div className="g-row" style={{ cursor: "default" }}>
        <span className="g-t">{i.email}{d.inviteUntil && d.inviteUntil[i.id] && <small>⏳ Temporary, until {untilText(d.inviteUntil[i.id])}</small>}</span>
        <button className="btn sm" disabled={busy} onClick={() => call(d.inviteUntil && d.inviteUntil[i.id] ? { action: "inviteTemp", emails: i.email, until: d.inviteUntil[i.id] } : { action: "invite", emails: i.email }, "Invite sent again.")}>Resend</button>
        <button className="btn sm" disabled={busy} onClick={() => call({ action: "revokeInvite", id: i.id }, "Invite cancelled.")}>Cancel</button>
      </div></li>)}</ul></>}
      {d.guests.length > 0 && <><h3 className="g-sub">From your Secret Santas, not in the group</h3><ul className="g-rows">{d.guests.map(gu => <li key={gu.id}><div className="g-row" style={{ cursor: "default" }}>
        <span className="g-t">{gu.name}</span>
        <button className="btn sm" disabled={busy} onClick={() => call({ action: "inviteGuest", userId: gu.id }, `Invite sent to ${gu.name}.`)}>Invite</button>
      </div></li>)}</ul></>}
      <Msg m={msg} />
    </section>
  );
}

// ---------- Group chat ----------
function ChatTab({ d, onSeen }) {
  const slug = d.group.slug;
  const byId = Object.fromEntries(d.members.map((m, i) => [String(m.id), { color: COLORS[i % COLORS.length], initials: m.initials }]));
  const load = useCallback(async () => {
    const r = await api(`/api/groups/${slug}/chat`);
    return { messages: r.messages.map(m => { const k = byId[String(m.userId)] || {}; return { ...m, who: m.name, whoId: m.userId, color: k.color || "#8A7F6A",
      initials: k.initials || String(m.name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") }; }) };
  }, [slug, d.members.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = useCallback(body => api(`/api/groups/${slug}/chat`, { body: { body } }), [slug]);
  const del = useCallback(id => api(`/api/groups/${slug}/chat?id=${id}`, { method: "DELETE" }), [slug]);
  const video = useMemo(() => ({ slug, send: media => api(`/api/groups/${slug}/chat`, { body: { media } }) }), [slug]);
  return (
    <Thread group load={load} send={send} onDelete={del} onSeen={onSeen} poll={6000} video={video}
      placeholder={`Message everyone in ${d.group.name}…`}
      empty={`Say hello to everyone in ${d.group.name}! Plan the gift exchange, share photos of the tree, or ask who’s bringing dessert.`}
      chips={["Hi everyone! 👋", "When are we meeting? 🎄", "Who’s bringing dessert? 🍰"]}
      head={<>
        <span className="g-ico" aria-hidden="true">💬</span>
        <div style={{ flex: 1, minWidth: 0 }}><h2>{d.group.name}</h2><p className="hint">Group chat with all {d.members.length} members</p></div>
      </>} />
  );
}

// ---------- Family tree ----------
function layout(d) {
  const nodes = nodesOf(d); const by = Object.fromEntries(nodes.map(n => [n.key, n]));
  const f = family(d);
  const inTree = new Set(d.relations.flatMap(r => [r.a, r.b]).filter(k => by[k]));
  const lvl = {}; inTree.forEach(k => { lvl[k] = 0; });
  for (let i = 0; i < 40; i++) {
    let changed = false;
    for (const r of d.relations) {
      if (!by[r.a] || !by[r.b]) continue;
      if (r.kind === "parent" && lvl[r.b] < lvl[r.a] + 1) { lvl[r.b] = lvl[r.a] + 1; changed = true; }
      if (r.kind === "spouse" && lvl[r.a] !== lvl[r.b]) { const m = Math.max(lvl[r.a], lvl[r.b]); lvl[r.a] = lvl[r.b] = m; changed = true; }
    }
    if (!changed) break;
  }
  const depth = Math.max(-1, ...Object.values(lvl));
  const gens = [];
  let prevOrder = [];
  for (let g = 0; g <= depth; g++) {
    const here = [...inTree].filter(k => lvl[k] === g).sort((a, b) => by[a].name.localeCompare(by[b].name));
    const placed = new Set(), units = [];
    for (const k of here) {
      if (placed.has(k)) continue;
      const unit = [k, ...f.spouses(k).filter(s => lvl[s] === g && !placed.has(s))];
      unit.forEach(u => placed.add(u)); units.push(unit);
    }
    const key = unit => {
      const ps = unit.flatMap(f.parents).map(p => prevOrder.indexOf(p)).filter(i => i >= 0);
      return ps.length ? Math.min(...ps) : 1e6;
    };
    units.sort((a, b) => key(a) - key(b));
    gens.push(units);
    prevOrder = units.flat();
  }
  const loose = nodes.filter(n => !inTree.has(n.key));
  return { gens, by, f, loose };
}

function Tree({ d, onOpen }) {
  const { gens, by, f, loose } = layout(d);
  const box = useRef(null), refs = useRef({});
  const [lines, setLines] = useState([]);
  const sig = JSON.stringify(d.relations) + d.members.length + d.people.length;
  const measure = useCallback(() => {
    const el = box.current; if (!el) return;
    const o = el.getBoundingClientRect();
    const pos = k => { const r = refs.current[k] && refs.current[k].getBoundingClientRect(); return r && { cx: r.left - o.left + r.width / 2, top: r.top - o.top, bottom: r.bottom - o.top }; };
    const out = [];
    for (const units of gens) for (const unit of units) for (const k of unit) {
      const ps = f.parents(k).map(p => [p, pos(p)]).filter(([, p]) => p);
      const c = pos(k); if (!c || !ps.length) continue;
      const startX = ps.reduce((s, [, p]) => s + p.cx, 0) / ps.length, startY = Math.max(...ps.map(([, p]) => p.bottom));
      const mid = (startY + c.top) / 2;
      out.push(`M${startX},${startY} C${startX},${mid} ${c.cx},${mid} ${c.cx},${c.top}`);
    }
    setLines(out);
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { measure(); window.addEventListener("resize", measure); return () => window.removeEventListener("resize", measure); }, [measure]);

  const Node = ({ k }) => { const n = by[k]; return (
    <button ref={el => { refs.current[k] = el; }} className={"ft-node" + (n.isMe ? " me" : "") + (n.member ? "" : " off")} onClick={() => onOpen(k)}>
      <Avatar n={n} /><b>{n.name}{n.isMe ? " (you)" : ""}</b>{n.birthday && <small>🎂 {bdText(n.birthday)}</small>}
    </button>); };

  return (
    <>
      {gens.length ? <div className="ft-wrap"><div className="ft" ref={box}>
        <svg className="ft-lines" aria-hidden="true">{lines.map((p, i) => <path key={i} d={p} fill="none" stroke="#C9B48A" strokeWidth="2" />)}</svg>
        {gens.map((units, g) => <div className="ft-gen" key={g}>{units.map(u => <div className="ft-unit" key={u.join()}>
          {u.map((k, i) => <span key={k} style={{ display: "contents" }}>{i > 0 && <span className="ft-heart" aria-label="married to">♥</span>}<Node k={k} /></span>)}
        </div>)}</div>)}
      </div></div>
        : <p className="muted">The tree is empty so far. Add how you’re related below and it will grow as each person adds theirs.</p>}
      {loose.length > 0 && <p className="hint">Not in the tree yet: {loose.map(n => n.name).join(", ")}.</p>}
    </>
  );
}

const REL = [["son", "son of"], ["daughter", "daughter of"], ["child", "child of"], ["father", "father of"], ["mother", "mother of"], ["parent", "parent of"], ["spouse", "married to"]];
function linkText(r, by) {
  const a = by[r.a] ? by[r.a].name : "Someone", b = by[r.b] ? by[r.b].name : "someone";
  if (r.kind === "spouse") return `${a} and ${b} are married`;
  return ["son", "daughter", "child"].includes(r.label) ? `${b} is the ${r.label} of ${a}` : `${a} is the ${r.label || "parent"} of ${b}`;
}

function Relate({ d, reload }) {
  const nodes = nodesOf(d); const by = Object.fromEntries(nodes.map(n => [n.key, n]));
  const admin = d.me.role === "admin", meKey = "u:" + d.me.id;
  const [who, setWho] = useState(meKey);
  const [rel, setRel] = useState("son");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [showLinks, setShowLinks] = useState(false);
  const [find, setFind] = useState("");
  const call = async b => {
    setBusy(true); setMsg(null);
    try { await api(`/api/groups/${d.group.slug}`, { body: b }); await reload(); return true; }
    catch (e) { setMsg({ text: e.message, err: true }); return false; }
    finally { setBusy(false); }
  };
  async function add() {
    const b = rel === "spouse" ? { a: who, b: other, kind: "spouse" }
      : ["son", "daughter", "child"].includes(rel) ? { a: other, b: who, kind: "parent", label: rel } : { a: who, b: other, kind: "parent", label: rel };
    if (await call({ action: "relate", ...b })) { setOther(""); setMsg({ text: "Added to the tree." }); }
  }
  const mine = d.relations.filter(r => admin || r.a === meKey || r.b === meKey);
  return (
    <div className="g-split" style={{ marginTop: "1rem" }}>
      <section className="card">
        <h2>{admin ? "Add a link" : "Your place in the family"}</h2>
        <p className="hint" style={{ marginTop: ".3rem" }}>Say who your parents, children or partner are. Grandparents, cousins and the rest follow automatically.</p>
        <div className="g-field">
          {admin ? <select aria-label="Who" value={who} onChange={e => setWho(e.target.value)}>{nodes.map(n => <option key={n.key} value={n.key}>{n.isMe ? "I am" : n.name + " is"}</option>)}</select>
            : <b style={{ flex: "none" }}>I am the</b>}
          <select aria-label="Relationship" value={rel} onChange={e => setRel(e.target.value)}>{REL.map(([k, l]) => <option key={k} value={k}>{admin ? "the " + l : l}</option>)}</select>
          <select aria-label="Person" value={other} onChange={e => setOther(e.target.value)}>
            <option value="">Pick someone</option>{nodes.filter(n => n.key !== who).map(n => <option key={n.key} value={n.key}>{n.name}</option>)}
          </select>
        </div>
        <button className="btn red" style={{ marginTop: ".8rem" }} disabled={busy || !other} onClick={add}>{busy ? "Saving…" : "Add to the tree"}</button>
        <Msg m={msg} />
        {/* The list of links folds away (it can be very long), with a search once it's open. */}
        {mine.length > 0 && <>
          <button type="button" className="g-sub links-fold" aria-expanded={showLinks} onClick={() => setShowLinks(!showLinks)}
            style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", background: "none", border: 0, padding: "0", minHeight: 44, font: "inherit", fontWeight: 700, cursor: "pointer", color: "inherit", textAlign: "left" }}>
            <span>{admin ? "All links" : "Your links"} ({mine.length})</span><span style={{ fontSize: ".85rem", fontWeight: 600 }}>{showLinks ? "Hide ▾" : "Show ▸"}</span>
          </button>
          {showLinks && <>
            {mine.length > 6 && <input aria-label="Find a link" placeholder="Find a name" value={find} onChange={e => setFind(e.target.value)} style={{ margin: ".2rem 0 .5rem" }} />}
            <ul className="g-rows">{mine.filter(r => !find.trim() || linkText(r, by).toLowerCase().includes(find.trim().toLowerCase())).map(r => <li key={r.a + r.b + r.kind}><div className="g-row" style={{ cursor: "default" }}>
              <span className="g-t">{linkText(r, by)}</span>
              <button className="btn sm" disabled={busy} onClick={() => call({ action: "unrelate", a: r.a, b: r.b, kind: r.kind })}>Remove</button>
            </div></li>)}</ul>
          </>}
        </>}
      </section>
      {admin && <Relatives d={d} call={call} busy={busy} />}
    </div>
  );
}

function Relatives({ d, call, busy }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [showAll, setShowAll] = useState(false);
  return (
    <section className="card">
      <h2>Relatives not on the app</h2>
      <p className="hint" style={{ marginTop: ".3rem" }}>Add grandparents, little ones or anyone without email, so the tree and birthday calendar are complete.</p>
      <label htmlFor="rn">Name</label>
      <input id="rn" value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="e.g. Grandpa Joseph" />
      <label>Birthday (optional)</label>
      <BirthdayPicker id="rb" value={date} onChange={setDate} />
      <button className="btn sm" style={{ marginTop: ".8rem" }} disabled={busy || !name.trim()}
        onClick={async () => { if (await call({ action: "addPerson", name, date })) { setName(""); setDate(""); } }}>Add relative</button>
      {d.people.length > 0 && <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)} className="linkbtn" style={{ marginTop: ".8rem", padding: 0, minHeight: 44 }}>{showAll ? "Hide the list ▾" : `Show all ${d.people.length} ▸`}</button>}
      {showAll && d.people.length > 0 && <ul className="g-rows" style={{ marginTop: ".4rem" }}>{d.people.map(p => <li key={p.id}><div className="g-row" style={{ cursor: "default" }}>
        <span className="g-t"><b>{p.name}</b><small>{p.birthday ? `🎂 ${bdText(p.birthday)}` : "No birthday added"}</small></span>
        <Confirm ask={`Remove ${p.name}?`} yes="Remove" onConfirm={() => call({ action: "removePerson", id: p.id })}>Remove</Confirm>
      </div></li>)}</ul>}
    </section>
  );
}

// ---------- Birthday calendar ----------
function Calendar({ d, onOpen }) {
  const all = celebrations(d);
  const now = new Date(Date.now() + 5.5 * 3600e3).getUTCMonth();
  const order = Array.from({ length: 12 }, (_, i) => (now + i) % 12);
  return (
    <>
      {!all.length && <p className="muted">No birthdays yet. Add yours in My profile{d.me.role === "admin" ? ", and relatives’ birthdays under Tree" : ""}.</p>}
      <div className="cal">{order.map(mi => {
        const list = all.filter(c => c.date.month === mi + 1).sort((a, b) => a.date.day - b.date.day);
        // Only months with something in them, plus this month so the calendar never looks blank.
        if (!list.length && mi !== now) return null;
        return (
          <div key={mi} className={"cal-m" + (mi === now ? " now" : "")}>
            <h3>{MONTHS[mi]}{list.length > 0 && <small>{list.length} {list.length === 1 ? "celebration" : "celebrations"}</small>}</h3>
            {list.length ? <ul>{list.map(c => <li key={c.key} className={c.days <= 14 ? "soon" : ""}>
              <span className="cal-day">{c.date.day}</span>
              <button className="linkbtn" style={{ padding: 0, textAlign: "left" }} onClick={() => onOpen(c.open)}>{c.kind === "anniversary" ? `💍 ${celName(c)}` : celName(c)}</button>
              {c.days <= 30 && <small className="muted">{whenText(c.days, c.kind)}</small>}
            </li>)}</ul> : <p className="cal-empty">Nothing this month</p>}
          </div>
        );
      })}</div>
      {all.length > 0 && <p className="hint" style={{ marginTop: ".8rem" }}>Months with no birthdays are hidden. {d.members.find(m => m.isMe && !m.birthday) ? <a href="/profile">Add yours</a> : null}</p>}
    </>
  );
}

// ---------- Home ----------
function NewEvent({ d, reload, onClose }) {
  const last = d.lastSettings || {};
  const y = new Date().getFullYear();
  const [f, setF] = useState({ name: `${d.group.name} Secret Santa ${y}`, budget: last.budget || "", exchangeOn: "", closeAt: "", rules: last.rules || "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function go() {
    setBusy(true); setMsg(null);
    try {
      const c = await api("/api/admin/contests", { body: { ...f, closeAt: f.closeAt ? new Date(f.closeAt).toISOString() : null } });
      const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "addEvent", contestId: c.id } });
      setMsg({ text: `Started! ${r.sent} ${r.sent === 1 ? "person was" : "people were"} emailed to join.` });
      await reload(); onClose();
    } catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <div className="notice" style={{ background: "#FFF6E0" }}>
      <h3>New Secret Santa</h3>
      {d.lastSettings && <p className="hint">Budget and house rules are copied from the last one. Change anything you like.</p>}
      <label htmlFor="en">Name</label><input id="en" value={f.name} maxLength={80} onChange={set("name")} />
      <label htmlFor="eb">Budget</label><input id="eb" value={f.budget} maxLength={40} onChange={set("budget")} placeholder="e.g. ₹1,500" />
      <label htmlFor="ee">Gift exchange day (optional)</label><input id="ee" type="date" value={f.exchangeOn} onChange={set("exchangeOn")} />
      <label htmlFor="ec">Draw names on (optional)</label><input id="ec" type="datetime-local" value={f.closeAt} onChange={set("closeAt")} />
      <label htmlFor="er">House rules (optional)</label><textarea id="er" value={f.rules} maxLength={2000} onChange={set("rules")} />
      <div className="row" style={{ marginTop: "1rem" }}>
        <button className="btn red" disabled={busy || !f.name.trim()} onClick={go}>{busy ? "Starting…" : "Start it and tell the group"}</button>
        <button className="btn sm" onClick={onClose}>Cancel</button>
      </div>
      <Msg m={msg} />
    </div>
  );
}

function AddExisting({ d, reload, light }) {
  const [list, setList] = useState(null);
  const [pick, setPick] = useState("");
  const [msg, setMsg] = useState(null);
  const [show, setShow] = useState(!light);
  useEffect(() => { api("/api/admin/contests").then(r => setList(r.contests || [])).catch(() => setList([])); }, []);
  const linked = new Set(d.events.map(e => e.id));
  const options = (list || []).filter(c => !linked.has(c.id));
  if (!options.length) return null;
  if (!show) return <button type="button" className="linkbtn ae-open" onClick={() => setShow(true)}>Or link a Secret Santa you already run</button>;
  return (
    <div className={"g-field ae" + (light ? " light" : "")} style={{ marginTop: ".8rem" }}>
      {light && <label htmlFor="ae-pick">Link a Secret Santa you already run</label>}
      <select id="ae-pick" aria-label="A Secret Santa you run" value={pick} onChange={e => setPick(e.target.value)}>
        <option value="">Pick one…</option>{options.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className="btn sm" disabled={!pick} onClick={async () => {
        try { const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "addEvent", contestId: pick } }); setMsg({ text: `Added.${r.sent ? ` ${r.sent} emailed to join.` : ""}` }); setPick(""); reload(); }
        catch (e) { setMsg({ text: e.message, err: true }); }
      }}>Add</button>
      <Msg m={msg} />
    </div>
  );
}

// Birthdays and couples' anniversaries, soonest first, across the whole year.
function celebrations(d) {
  const nodes = nodesOf(d);
  const byKey = Object.fromEntries(nodes.map(n => [n.key, n]));
  const list = nodes.filter(n => n.birthday).map(n => ({ key: "b" + n.key, kind: "birthday", days: n.birthday.days, date: n.birthday, who: [n], open: n.key }));
  for (const c of (d.extra && d.extra.couples) || []) {
    if (c.anniversary && byKey[c.a] && byKey[c.b]) list.push({ key: "a" + c.a + c.b, kind: "anniversary", days: c.anniversary.days, date: c.anniversary, who: [byKey[c.a], byKey[c.b]], open: c.a });
  }
  return list.sort((x, y) => x.days - y.days);
}
const whenText = (days, kind) => days === 0 ? `today ${kind === "anniversary" ? "💍" : "🎂"}` : days === 1 ? "tomorrow" : days < 60 ? `in ${days} days` : `in ${Math.round(days / 30)} months`;
const celName = c => c.kind === "anniversary" ? c.who.map(n => first(n.name)).join(" & ") : `${c.who[0].name}${c.who[0].isMe ? " (you)" : ""}`;
const daysTo = iso => Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5);

// ---------- Home: the group dashboard ----------
// One card for what's happening now, the key numbers, everyone's faces, your to-dos and what's coming up.
// Chip-ins that are open in the group (never ones for me). Tapping one opens the person's profile.
function ChipInStrip({ d, onOpen }) {
  const by = Object.fromEntries(nodesOf(d).map(n => [n.key, n]));
  const list = d.extra.chipins.filter(c => by[c.subject]);
  if (!list.length) return null;
  return <section className="card sg-strip" aria-label="Chip-ins">
    <h3>🤝 Chip in together</h3>
    <ul>{list.slice(0, 4).map(c => <li key={c.id}><button className="sg-stripbtn" onClick={() => onOpen(c.subject)}>
      <span><b>{c.title}</b> for {first(by[c.subject].name)}</span><small>{c.n} {c.n === 1 ? "person" : "people"} in{c.joined ? ", including you" : ""}</small>
    </button></li>)}</ul>
  </section>;
}

function HomeTab({ d, reload, setTab, onOpen, openCalendar, openTree, birthday }) {
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);
  const [making, setMaking] = useState(false);
  const push = usePush();
  const admin = d.me.role === "admin";
  const isFamily = d.group.kind === "family";
  const meNode = d.members.find(m => m.isMe);
  const myWishes = meNode ? meNode.wishlist.length : 0;
  const current = d.events.find(e => e.status === "open") || d.events.find(e => e.status === "locked");
  const others = d.events.filter(e => e !== current);
  const cel = celebrations(d);
  async function joinEvent(e) {
    setBusy(e.slug); setMsg(null);
    try { await api(`/api/contests/${e.slug}/join`, { body: {} }); await reload(); setMsg({ text: `You’re in ${e.name}! 🎄` }); }
    catch (x) { setMsg({ text: x.message, err: true }); }
    finally { setBusy(null); }
  }
  const inTree = d.relations.some(r => r.a === `u:${d.me.id}` || r.b === `u:${d.me.id}`);
  const todos = [
    !birthday && { t: "Add your birthday", s: "So the group can celebrate you", act: () => setTab("me", "bday") },
    myWishes < 3 && { t: myWishes ? `Add ${3 - myWishes} more ${3 - myWishes === 1 ? "wish" : "wishes"}` : "Start your wishlist", s: "The group sees it all year", href: "/profile#wishlist" },
    d.extra && d.extra.myAnniversaryMissing && { t: "Add your anniversary", s: "Shared with the person you’re married to", act: () => setTab("me", "ann") },
    current && current.status === "open" && !current.joined && { t: `Join ${current.name}`, s: "One tap", act: () => joinEvent(current) },
    isFamily && !inTree && { t: "Add yourself to the family tree", s: "Link your parents, children or partner", act: openTree },
    push.state === "off" && { t: "Turn on notifications", s: "Birthdays and draws, straight to this phone", act: () => push.turnOn().catch(e => setMsg({ text: e.message, err: true })) }
  ].filter(Boolean);

  return (
    <>
      {/* 24 Dec 2026 (Judah): a treasure hunt that's on, or open for sign-up, sits right at the top of Home. */}
      <HuntBanner slug={d.group.slug} share />
      {/* 25 Dec 2026: dates someone suggested for me to confirm, and chip-ins I could join. */}
      <DateAsks d={d} reload={reload} />
      {d.extra && (d.extra.chipins || []).length > 0 && <ChipInStrip d={d} onOpen={onOpen} />}
      <section className="dash-now">
        {current ? <>
          <span className="dn-tag">{current.status === "open" ? "Happening now" : "Names are drawn 🎁"}</span>
          <h2><a className="dn-name" href={`/c/${current.slug}`} style={{ color: "inherit", textDecoration: "none" }}>{current.name} <span aria-hidden="true">›</span></a></h2>
          <p>{current.status === "open"
            ? `${current.people} of ${d.members.length} ${d.members.length === 1 ? "member" : "members"} in${current.close_at && daysTo(current.close_at) > 0 ? `. Names are drawn in ${daysTo(current.close_at)} ${daysTo(current.close_at) === 1 ? "day" : "days"}` : ""}${current.budget ? `. Budget ${current.budget}` : ""}.`
            : `${current.people} people are buying gifts${current.exchange_date ? `. Gift exchange ${current.exchange_date}` : ""}.`}</p>
          {current.status === "open" && <div className="dn-prog" aria-hidden="true"><i style={{ width: Math.min(100, Math.round(current.people / Math.max(1, d.members.length) * 100)) + "%" }} /></div>}
          <div className="row" style={{ marginTop: ".9rem" }}>
            {current.status === "open" && !current.joined && <button className="btn gold" disabled={busy === current.slug} onClick={() => joinEvent(current)}>{busy === current.slug ? "Joining…" : "I’m in 🎄"}</button>}
            {(current.joined || current.status !== "open") && <a className="btn gold" href={`/c/${current.slug}`}>{current.joined ? (current.status === "locked" ? "See my person" : "Open") : "View"}</a>}
            {current.manage && <a className="btn ghost-light" href={`/organizer/${current.id}`}>Organize</a>}
          </div>
        </> : <>
          <span className="dn-tag">{d.events.length ? "Between Secret Santas" : "Get started"}</span>
          <h2>{admin ? (d.events.length ? "Start this year’s Secret Santa" : "Start your first Secret Santa") : "No Secret Santa running"}</h2>
          <p>{admin ? `Everyone here gets an “Are you in?” email and joins in one tap.${d.lastSettings ? " Budget and rules are copied from last time." : ""}` : others[0] ? `The last one was ${others[0].name}. A group admin can start the next.` : "A group admin can start one. Meanwhile, keep your wishlist fresh."}</p>
          {admin && !making && <div className="row" style={{ marginTop: ".9rem" }}><button className="btn gold" onClick={() => setMaking(true)}>Start a Secret Santa</button></div>}
        </>}
        {making && <NewEvent d={d} reload={reload} onClose={() => setMaking(false)} />}
        {admin && !making && !current && others.length === 0 && <AddExisting d={d} reload={reload} light />}
        <Msg m={msg} />
      </section>

      {/* 22 Dec 2026 (Judah): what needs you comes first: anyone asking to join (admins), then your to-dos. */}
      {d.me.role === "admin" && <JoinRequests slug={d.group.slug} onChange={reload} />}
      {todos.length > 0 && <section className="card">
        <h2 style={{ margin: 0 }}>Your to-dos</h2>
        <ul className="todo">{todos.map(t => <li key={t.t}>
          {t.href ? <a href={t.href}><span className="td-dot" aria-hidden="true" /><span className="g-t"><b>{t.t}</b><small>{t.s}</small></span><span aria-hidden="true">›</span></a>
            : <button onClick={t.act}><span className="td-dot" aria-hidden="true" /><span className="g-t"><b>{t.t}</b><small>{t.s}</small></span><span aria-hidden="true">›</span></button>}
        </li>)}</ul>
      </section>}
      {/* <StatusBar d={d} />  status switched off 22 Dec 2026 */}
      <Today d={d} onOpen={onOpen} cel={cel} />
      <HomeCard slug={d.group.slug} />

      <div className="dash-grid">
        <div>
          <section className="card">
            <div className="row between"><h2 style={{ margin: 0 }}>Everyone</h2><button className="linkbtn" onClick={() => setTab("people")}>See all</button></div>
            <ul className="faces-wall">{d.members.map((m, i) => <li key={m.id}>
              <button className={m.wishlist.length ? "has" : ""} onClick={() => onOpen("u:" + m.id)} aria-label={`${m.name || "Someone"}${m.wishlist.length ? ", has a wishlist" : ", no wishlist yet"}`}>
                <span className="fw-av" style={{ background: COLORS[i % COLORS.length] }}>{m.initials}</span>
                <span className="fw-n">{m.isMe ? "You" : first(m.name) || "Someone"}</span>
              </button></li>)}</ul>
            <p className="hint" style={{ margin: ".6rem 0 0" }}><span className="fw-key" aria-hidden="true" /> Gold ring: has a wishlist. Tap anyone to see what they’d love.</p>
          </section>
          {others.length > 0 && <section className="card">
            <h2 style={{ margin: 0 }}>{current ? "Other Secret Santas" : "Secret Santas"}</h2>
            {others.length ? <ul className="g-rows" style={{ marginTop: ".4rem" }}>{others.map(e => <li key={e.id}><div className="g-row" style={{ cursor: "default" }}>
              <span className="g-ico" aria-hidden="true">🎁</span>
              <span className="g-t"><a href={`/c/${e.slug}`} style={{ color: "inherit", fontWeight: 700, textDecoration: "none" }}>{e.name} <span aria-hidden="true">›</span></a><small>{STATUS[e.status] || e.status}, {e.people} in{e.budget ? `, ${e.budget}` : ""}</small></span>
              <span className="g-act">
                {e.status === "open" && !e.joined && <button className="btn red sm" style={{ color: "#fff" }} disabled={busy === e.slug} onClick={() => joinEvent(e)}>{busy === e.slug ? "Joining…" : "I’m in"}</button>}
                {(e.joined || e.status !== "open") && <a className="btn sm" href={`/c/${e.slug}`}>{e.joined ? "Open" : "View"}</a>}
                {e.manage && <a className="btn sm" href={`/organizer/${e.id}`}>Organize</a>}
              </span>
            </div></li>)}</ul> : null}
            {admin && <AddExisting d={d} reload={reload} />}
          </section>}
        </div>
        <div>
          <section className="card">
            <div className="row between"><h2 style={{ margin: 0 }}>Coming up</h2><button className="linkbtn" onClick={openCalendar}>Calendar</button></div>
            {cel.length ? <ul className="g-rows" style={{ marginTop: ".3rem" }}>{cel.slice(0, 3).map(c => <li key={c.key}><button className="g-row" onClick={() => onOpen(c.open)}>
              {c.kind === "anniversary" ? <span className="g-ico" aria-hidden="true">💍</span> : <Avatar n={c.who[0]} />}
              <span className="g-t"><b>{celName(c)}</b><small>{c.kind === "anniversary" ? "Anniversary" : "🎂 Birthday"}, {bdText(c.date)}, {whenText(c.days, c.kind)}</small></span>
            </button></li>)}</ul> : <p className="muted" style={{ marginTop: ".5rem" }}>No birthdays added yet.{admin && d.group.kind === "family" ? " Add relatives’ birthdays in the family tree." : ""}</p>}
          </section>
        </div>
      </div>
    </>
  );
}

// ---------- Temporary members (admins) ----------
// Invite someone for a limited time, new to the app or already on it. They leave by themselves when the time is up.
function TempInvite({ d, reload }) {
  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState("");
  const [until, setUntil] = useState(() => localInput(new Date(Date.now() + 7 * 864e5)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function send() {
    setBusy(true); setMsg(null);
    try {
      const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "inviteTemp", emails, until: new Date(until).toISOString() } });
      setMsg({ text: inviteSummary(r) + `. Their access ends ${untilText(r.until)}.` }); setEmails(""); reload();
    } catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  if (!open) return <button type="button" className="btn sm" style={{ marginTop: ".8rem" }} onClick={() => setOpen(true)}>⏳ Invite someone for a limited time</button>;
  return (
    <div className="temp-invite" style={{ marginTop: "1rem", padding: ".9rem", border: "1.5px dashed var(--line)", borderRadius: 14 }}>
      <h3 style={{ margin: 0 }}>⏳ Temporary invite</h3>
      <p className="hint" style={{ marginTop: ".3rem" }}>For guests who are only around for a while. They get a personal invite by email, whether or not they’re on the app yet, and leave the group by themselves when their time is up. You can change the end time or make them permanent under Group settings.</p>
      <label htmlFor="ti-e">Email addresses</label>
      <input id="ti-e" value={emails} onChange={e => setEmails(e.target.value)} placeholder="guest@example.com, another@example.com" />
      <label htmlFor="ti-u">Access ends</label>
      <input id="ti-u" type="datetime-local" value={until} min={localInput(new Date())} onChange={e => setUntil(e.target.value)} />
      <p className="hint" style={{ marginTop: ".3rem" }}>Your time zone. Up to a year from now.</p>
      <div className="row" style={{ marginTop: ".7rem" }}>
        <button className="btn red sm" disabled={busy || !emails.trim() || !until} onClick={send}>{busy ? "Sending…" : "Send temporary invite"}</button>
        <button className="btn sm" type="button" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      <Msg m={msg} />
    </div>
  );
}

// In Group settings: change when a member's access ends, make them temporary, or make them permanent.
function MemberUntil({ d, m, call, busy }) {
  const cur = d.tempUntil && d.tempUntil[m.id];
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(() => localInput(cur ? new Date(cur) : new Date(Date.now() + 7 * 864e5)));
  if (!edit) return <>
    <button type="button" className="btn sm" disabled={busy} onClick={() => setEdit(true)}>{cur ? "Change end" : "Set end date"}</button>
    {cur && <Confirm disabled={busy} danger={false} ask={`Keep ${first(m.name)} in the group for good?`} yes="Make permanent"
      onConfirm={() => call({ action: "memberUntil", userId: m.id, until: "" }, `${first(m.name)} is now a permanent member.`)}>Make permanent</Confirm>}
  </>;
  return <span className="mu-edit" style={{ display: "inline-flex", gap: ".3rem", flexWrap: "wrap", alignItems: "center" }}>
    <input type="datetime-local" aria-label={`When ${first(m.name)}’s access ends`} value={val} min={localInput(new Date())} onChange={e => setVal(e.target.value)} />
    <button type="button" className="btn red sm" disabled={busy || !val} onClick={async () => { if (await call({ action: "memberUntil", userId: m.id, until: new Date(val).toISOString() }, `${first(m.name)} stays until ${untilText(new Date(val).toISOString())}.`)) setEdit(false); }}>Save</button>
    <button type="button" className="btn sm" onClick={() => setEdit(false)}>Cancel</button>
  </span>;
}

// ---------- Settings (admins) ----------
// 21 Dec 2026 (Judah): move someone who joined the wrong group straight into another group you're an admin of.
function MoveMember({ d, m, call, busy }) {
  const [open, setOpen] = useState(false), [groups, setGroups] = useState(null), [to, setTo] = useState("");
  useEffect(() => { if (open && !groups) api("/api/groups").then(r => setGroups(r.groups.filter(g => g.role === "admin" && g.slug !== d.group.slug))).catch(() => setGroups([])); }, [open, groups, d.group.slug]);
  if (!open) return <button className="btn sm" disabled={busy} onClick={() => setOpen(true)}>Move</button>;
  const pick = groups && groups.find(g => g.slug === to);
  return <span className="g-move">
    {!groups ? <small className="muted">Loading your groups…</small> : !groups.length ? <small className="muted">You’re not an admin of any other group.</small> : <>
      <select aria-label={`Move ${first(m.name)} to`} value={to} onChange={e => setTo(e.target.value)}><option value="">Move {first(m.name)} to…</option>{groups.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select>
      <Confirm disabled={busy || !to} ask={`Move ${first(m.name)} to ${pick ? pick.name : "that group"}? They’ll leave ${d.group.name} and get a notification.`} yes="Move"
        onConfirm={() => call({ action: "move", userId: m.id, to }, `${first(m.name)} is now in ${pick ? pick.name : "the other group"}.`)}>Move</Confirm></>}
    <button className="btn sm" onClick={() => { setOpen(false); setTo(""); }}>Cancel</button>
  </span>;
}

function SettingsTab({ d, reload }) {
  const [name, setName] = useState(d.group.name);
  const [kind, setKind] = useState(d.group.kind);
  const [editing, setEditing] = useState(false);
  const [ex, setEx] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const by = Object.fromEntries(nodesOf(d).map(n => [n.key, n]));
  const call = async (b, ok) => {
    setBusy(true); setMsg(null);
    try { const r = await api(`/api/groups/${d.group.slug}`, { body: b }); if (ok) setMsg({ text: typeof ok === "function" ? ok(r) : ok }); await reload(); return r; }
    catch (e) { setMsg({ text: e.message, err: true }); return null; }
    finally { setBusy(false); }
  };
  return (
    <>
      <Msg m={msg} />
        <section className="card">
          {/* Name and type: read-only until Edit; nothing changes until Save. */}
          {!editing ? <>
            <div className="ve-head"><h2>About the group</h2>
              <button className="btn sm" onClick={() => { setName(d.group.name); setKind(d.group.kind); setEditing(true); }}>Edit</button></div>
            <dl className="ve-list"><div><dt>Name</dt><dd>{d.group.name}</dd></div><div><dt>Type</dt><dd>{KIND_ICON[d.group.kind]} {KIND_LABEL[d.group.kind] || "Group"}</dd></div></dl>
          </> : <div className="ve-editing" style={{ padding: ".9rem", borderRadius: "12px", margin: "-.3rem -.3rem 0" }}>
            <h2>Edit the group</h2>
            <label htmlFor="gname">Name</label>
            <input id="gname" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
            <label>Type</label>
            <div className="seg">{Object.entries(KIND_LABEL).map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} disabled={busy} onClick={() => setKind(k)}>{KIND_ICON[k]} {l}</button>)}</div>
            {kind !== d.group.kind && kind !== "family" && d.group.kind === "family" && <p className="hint">The family tree is only shown for family groups. Links already added are kept.</p>}
            <div className="ve-actions">
              <button className="btn red" disabled={busy || !name.trim() || (name.trim() === d.group.name && kind === d.group.kind)} onClick={async () => {
                let ok = true;
                if (name.trim() !== d.group.name) ok = !!(await call({ action: "rename", name }));
                if (ok && kind !== d.group.kind) ok = !!(await call({ action: "kind", kind }));
                if (ok) { setEditing(false); setMsg({ text: "Saved." }); }
              }}>{busy ? "Saving…" : "Save"}</button>
              <button className="btn" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>}
          <QotdSetting slug={d.group.slug} />
          <h3 className="g-sub">Never draw each other</h3>
          <p className="hint" style={{ marginTop: 0 }}>Applies to every Secret Santa in this group, on top of each one’s own exclusions. The draw also avoids giving anyone the same person as last time.</p>
          <div className="g-field">
            {[0, 1].map(i => <select key={i} aria-label={`Person ${i + 1}`} value={ex[i]} onChange={e => setEx(i ? [ex[0], e.target.value] : [e.target.value, ex[1]])}>
              <option value="">Pick someone</option>{d.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>)}
            <button className="btn sm" disabled={busy || !ex[0] || !ex[1] || ex[0] === ex[1]} onClick={async () => { if (await call({ action: "exclude", a: ex[0], b: ex[1] }, "Saved.")) setEx(["", ""]); }}>Add</button>
          </div>
          {d.exclusions.length > 0 && <ul className="g-rows" style={{ marginTop: ".5rem" }}>{d.exclusions.map(([a, b]) => <li key={a + b}><div className="g-row" style={{ cursor: "default" }}>
            <span className="g-t">{(by["u:" + a] || {}).name} and {(by["u:" + b] || {}).name}</span>
            <button className="btn sm" disabled={busy} onClick={() => call({ action: "unexclude", a, b })}>Remove</button>
          </div></li>)}</ul>}
          <h3 className="g-sub">Members and admins</h3>
          <p className="hint" style={{ marginTop: 0 }}>The <b>owner</b> can do everything and can’t be removed; only they can hand the group over. <b>Admins</b> invite and remove people and change the group. Everyone can invite. Who runs a game is set in each game.</p>
          <ul className="g-rows g-members">{d.members.map(m => <li key={m.id}><div className="g-row" style={{ cursor: "default" }}>
            <span className="g-t"><b>{m.name}{m.isMe ? " (you)" : ""}</b><small>{m.owner ? "👑 Owner" : m.role === "admin" ? "Admin" : "Member"}{d.tempUntil && d.tempUntil[m.id] ? `, ⏳ temporary until ${untilText(d.tempUntil[m.id])}` : ""}</small></span>
            <span className="g-act">
              {!m.isMe && !m.owner && <MemberUntil d={d} m={m} call={call} busy={busy} />}
              {!m.owner && <Confirm disabled={busy} danger={m.role === "admin"}
                ask={m.role === "admin" ? (m.isMe ? "Stop being an admin? You’ll lose Group settings." : `Remove ${first(m.name)} as an admin?`) : `Make ${first(m.name)} an admin? They can invite, remove people and change the group.`}
                yes={m.role === "admin" ? "Remove admin" : "Make admin"}
                onConfirm={() => call({ action: "role", userId: m.id, role: m.role === "admin" ? "member" : "admin" }, m.role === "admin" ? `${first(m.name)} is no longer an admin.` : `${first(m.name)} is now an admin.`)}>{m.role === "admin" ? "Remove admin" : "Make admin"}</Confirm>}
              {d.me.owner && !m.isMe && <Confirm disabled={busy} danger ask={`Hand the group over to ${first(m.name)}? They become the owner and you stay an admin. Only they can give it back.`} yes="Hand it over"
                onConfirm={() => call({ action: "transferOwner", userId: m.id }, `${first(m.name)} now owns the group.`)}>Make owner</Confirm>}
              {!m.isMe && !m.owner && <MoveMember d={d} m={m} call={call} busy={busy} />}
              {!m.isMe && !m.owner && <Confirm ask={`Remove ${first(m.name)} from the group?`} yes="Remove" onConfirm={() => call({ action: "remove", userId: m.id }, "Removed. They stay in any Secret Santa they already joined.")}>Remove</Confirm>}
            </span>
          </div></li>)}</ul>
        </section>
    </>
  );
}

// Me: your own details (shared everywhere), your settings and spaces, and for admins, managing the group.
function MeTab({ d, reload, session, onOpen }) {
  const [msg, setMsg] = useState(null);
  const admin = d.me.role === "admin";
  const meNode = d.members.find(m => m.isMe);
  const wishes = meNode ? meNode.wishlist.length : 0;
  async function signOut() { await api("/api/auth/logout", { body: {} }).catch(() => {}); window.location.href = "/"; }
  return (
    <>
      <ProfileForm profile={session.profile} onSaved={reload} brief />
      <section className="card g-me-wish ve-compact">
        <div><h2 style={{ margin: 0 }}>Your wishlist</h2>
          <p className="hint" style={{ margin: ".15rem 0 0" }}>{wishes ? `${wishes} ${wishes === 1 ? "wish" : "wishes"}. Everyone here can see it.` : `Empty for now. Everyone here will see it.`}</p></div>
        <a className={"btn sm" + (wishes ? "" : " red")} style={wishes ? undefined : { color: "#fff" }} href="/profile#wishlist">{wishes ? "Edit" : "Start my wishlist"}</a>
      </section>
      {d.group.kind === "family" && <LookAfter d={d} reload={reload} onOpen={onOpen} />}
      <Notifications initial={session.notify} />
      <SkinPicker compact />
      {session.isOrganizer && <OrganizerLink />}
      {/* 18 Dec 2026 (Judah): inviting by link or email is the first thing in Group settings. */}
      {admin && <Fold id="manage" title="Group settings" sub="Invite people by link or email, change the name and type, question of the day, remove people, temporary members, admins, never-draw pairs. Only admins see this."><InviteCard d={d} reload={reload} id="invite-settings" /><SettingsTab d={d} reload={reload} /></Fold>}
      <Fold id="spaces" title="Your spaces" sub="Your Secret Santas and other groups"><YourSpaces /></Fold>
      <p className="me-foot">
        <Confirm className="mf" ask={`Leave ${d.group.name}?`} yes="Leave" onConfirm={async () => {
          try { await api(`/api/groups/${d.group.slug}`, { body: { action: "leave" } }); window.location.href = "/groups"; } catch (e) { setMsg({ text: e.message, err: true }); }
        }}>Leave this group</Confirm>
        <button onClick={signOut}>Sign out</button>
      </p>
      <Msg m={msg} />
    </>
  );
}

const TI = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
const TAB_ICON = {
  home: Ico.home,
  chat: Ico.chat,
  games: <Gamepad2 aria-hidden="true" />,
  people: <Users aria-hidden="true" />,
  family: <Network aria-hidden="true" />,
  birthdays: Ico.cal,
  me: Ico.me
};

// ---------- Page ----------
export default function GroupPage() {
  const { slug } = useParams();
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [birthday, setBirthday] = useState(undefined);
  const [err, setErr] = useState(null);
  const [tab, setTabState] = useState("home");
  const [open, setOpen] = useState(null);
  const [view, setView] = useState("all");
  const [unread, setUnread] = useState(0);
  const gUnread = useGameUnread(d && d.signedIn !== false && d.group ? d.group.slug : null);
  const reload = useCallback(async () => {
    try {
      const [g, mine, extra] = await Promise.all([api(`/api/groups/${slug}`), api("/api/groups"), api(`/api/groups/${slug}/dashboard`).catch(() => null)]);
      setD({ ...g, extra }); setBirthday(mine.birthday); setErr(null);
      // 21 Dec 2026: the app opens here next time (app/go).
      try { if (g.group && g.group.slug) localStorage.setItem("ss-last-group", g.group.slug); } catch {}
      // An old link (before readable links) shows the readable one in the address bar.
      if (g.group && g.group.slug && g.group.slug !== slug) history.replaceState(null, "", `/g/${g.group.slug}${window.location.search}${window.location.hash}`);
    } catch (e) { setErr(e.message); }
  }, [slug]);
  useEffect(() => { if (session && session.signedIn) reload(); }, [session, reload]);
  const [pubName, setPubName] = useState("");
  useEffect(() => { const el = document.getElementById("g-public"); if (el) setPubName(el.dataset.name || ""); }, []);
  // Unread group chat messages, for the badge on the Chat tab.
  useEffect(() => {
    if (!d || tab === "chat") return;
    const check = () => { if (document.visibilityState === "visible") api(`/api/groups/${d.group.slug}/chat?count=1`).then(r => setUnread(r.unread || 0)).catch(() => {}); };
    check(); const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [d && d.group.slug, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  // Switch tab, keep it in the link (#chat, #games, #me…) and optionally open your details on one field (Me tab).
  const setTab = (t, focus) => {
    setTabState(t); if (t !== "people") setOpen(null);
    if (t === "chat") setUnread(0);
    // 22 Dec 2026 (Judah: Back in the Android app left the group): each tab is a step in the history, so Back returns to
    // the tab you were on before instead of leaving the app.
    const url = window.location.pathname + window.location.search.replace(/[?&](tab|view|p|o)=[^&]*/g, "").replace(/^&/, "?") + (t === "home" ? "" : "#" + t);
    if (url !== window.location.pathname + window.location.search + window.location.hash) history.pushState(null, "", url);
    if (focus) setTimeout(() => window.dispatchEvent(new CustomEvent("ss-edit", { detail: focus })), 300);
    else window.scrollTo({ top: 0 });
  };
  const showPeople = v => { setView(v); setTab("people"); };
  useEffect(() => {
    // Runs on load, and again when a link on the page changes the #part (e.g. a link to #people).
    const apply = () => {
    const q = new URLSearchParams(window.location.search);
    const h = window.location.hash.slice(1);
    if (q.get("o")) { setOpen(q.get("o")); setTabState("people"); }
    else if (q.get("p")) { setOpen("u:" + q.get("p")); setTabState("people"); }
    else if (h === "people") setOpen(null);
    const want = q.get("tab") || h;
    if (q.get("view") === "calendar" || want === "calendar" || want === "birthdays") { setView("calendar"); setOpen(null); setTabState("people"); }
    else if (want === "family" || want === "tree") { setView("tree"); setOpen(null); setTabState("people"); }
    else if (want === "invite") { setView("all"); setTabState("people"); setTimeout(() => document.getElementById("invite")?.scrollIntoView({ block: "start" }), 700); }
    else if (want === "settings" || want === "manage") { setTabState("me"); setTimeout(() => { const el = document.getElementById("manage"); if (el) { el.open = true; el.scrollIntoView({ block: "start" }); } }, 700); }
    else if (["chat", "games", "people", "me"].includes(want)) setTabState(want);
    else if (want === "home" || (!want && !q.get("p") && !q.get("o"))) setTabState("home");
    };
    apply();
    window.addEventListener("hashchange", apply);
    window.addEventListener("popstate", apply);
    return () => { window.removeEventListener("hashchange", apply); window.removeEventListener("popstate", apply); };
  }, []);
  // Opening someone is a step too: Back closes their card and returns to the list (or the tab you came from).
  const openPerson = k => { setOpen(k); setTabState("people"); history.pushState(null, "", `${window.location.pathname}?o=${encodeURIComponent(k)}#people`); window.scrollTo({ top: 0 }); };
  const admin = d && d.me.role === "admin";
  const tabs = d ? [["home", "Home", "home"], ["chat", "Chat", "chat"], ["games", "Games", "games"], ["people", "People", "people"], ["me", "Me", "me"]] : [];

  return (
    <>
      <div className={d ? "g-app" + (tab === "chat" ? " chat-mode" : "") : ""}>
      <TopBar session={session} minimal />
      <Scene compact slim={!!d && tab !== "home"}>
        {d && <span className="g-kind">{KIND_ICON[d.group.kind]} {KIND_LABEL[d.group.kind] || "Group"}</span>}
        <h1>{d ? d.group.name : pubName || (err ? "Group" : session && !session.signedIn ? "A private group" : "…")}</h1>
        {!d && session && !session.signedIn && <p className="lede">Members only</p>}
        {/* 18 Dec 2026: members, invite and settings on one line; invite and settings are small round icons (admins only). */}
        {d && <div className="g-meta"><span>{d.members.length} {d.members.length === 1 ? "member" : "members"}{d.events.length ? ` · ${d.events.length} Secret Santa${d.events.length === 1 ? "" : "s"}` : ""}</span>
        {d.joinCode && <ShareButton iconOnly label="Invite people" heading={`Invite people to ${d.group.name}`}
          intro="Only admins can invite. Anyone with the group link can join, so share it with people you trust."
          url={joinUrl(d)} title={`Join ${d.group.name}`} text={`Join ${d.group.name} on Santa’s Secret Space 🎄`}
          emailInvite={async emails => { const r = await api(`/api/groups/${d.group.slug}`, { body: { action: "invite", emails } }); reload(); return inviteSummary(r); }}
          emailNote="A personal invite only works for that email address." />}
        {admin && <IconButton name="settings" label="Group settings" onClick={() => { history.replaceState(null, "", "#manage"); window.dispatchEvent(new HashChangeEvent("hashchange")); }} />}
        </div>}
      </Scene>
      {d && <nav className="apptabs" aria-label="Group sections">{tabs.map(([k, l, icon]) =>
        <button key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>
          <span className="ti" aria-hidden="true">{TAB_ICON[icon]}{k === "chat" && unread > 0 && tab !== "chat" && <i className="tn">{unread > 99 ? "99+" : unread}</i>}
            {k === "games" && gUnread.total > 0 && <i className="tn">{gUnread.total > 99 ? "99+" : gUnread.total}</i>}</span>{l}
          {k === "chat" && unread > 0 && tab !== "chat" && <span className="sr-only"> ({unread} new)</span>}
          {k === "games" && gUnread.total > 0 && <span className="sr-only"> ({gUnread.total} new in game chat)</span>}</button>)}</nav>}
      <main className={"page" + (d ? " g-app-page" : "") + (d && tab === "home" ? " g-wide" : "")}>
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}`} title="Sign in to see this group" autoFocus /></section>}
        {err && <section className="card"><h2>Can’t open this group</h2><p>{err}</p>
          {/invite-only/i.test(err) && session && session.signedIn ? <AskToJoin slug={slug} /> : null}
          <a className={"btn" + (/invite-only/i.test(err) && session && session.signedIn ? "" : " red")} href="/groups" style={{ marginTop: ".6rem" }}>My groups</a></section>}
        {d && tab === "home" && <HomeTab d={d} reload={reload} setTab={setTab} onOpen={openPerson} openCalendar={() => showPeople("calendar")} openTree={() => showPeople("tree")} birthday={birthday} />}
        {d && tab === "chat" && <ChatTab d={d} onSeen={() => setUnread(0)} />}
        {d && tab === "games" && <GamesTab d={d} />}
        {d && tab === "people" && <PeopleTab d={d} reload={reload} view={view} setView={v => { setView(v); setOpen(null); }} open={open} setOpen={k => { if (k) openPerson(k); else if (new URLSearchParams(window.location.search).get("o")) history.back(); else setOpen(null); window.scrollTo({ top: 0 }); }} />}
        {d && tab === "me" && session && session.signedIn && <MeTab d={d} reload={reload} session={session} onOpen={openPerson} />}
      </main>
      <Footer />
      </div>
    </>
  );
}
