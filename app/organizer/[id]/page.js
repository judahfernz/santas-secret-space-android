"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AdminShell from "../AdminShell";
import AddRedraw, { UnlockDraw } from "../AddRedraw";
import GroupLinks from "../GroupLinks";
import "../panel.css";
import "../../components/view-edit.css";
import { api, Msg, useSession, WishItem, Confirm, Ico, fmtDate, toLocalInput } from "../../components/ui";
import { useBackClose } from "../../components/useBackClose";

// Draw settings: shown read-only first. Edit opens the fields; Cancel puts them back as saved.
function Settings({ c, act }) {
  const fromC = () => ({ name: c.name, budget: c.budget, date: c.date, exchangeOn: c.exchangeOn || "", place: c.place || "", rules: c.rules, closeAt: toLocalInput(c.closeAt) });
  const [f, setF] = useState(fromC);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!editing) setF(fromC()); }, [c, editing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!editing) {
    const none = <span className="ve-empty">Not set</span>;
    const rows = [
      ["Name", c.name],
      ["Budget", c.budget || none],
      ["Gift exchange day", c.exchangeOn ? fmtDate(c.exchangeOn + "T12:00:00", false) : c.date || none],
      ["Where", c.place || none],
      ["Draw names automatically on", c.closeAt ? fmtDate(c.closeAt) : <span className="ve-empty">Not set, you lock it yourself</span>],
      ["House rules", c.rules || none]
    ];
    return (
      <section className="panel">
        <div className="panel-head"><div><h2>Draw settings</h2><p>Shown on the invite page. Change them any time before the draw.</p></div>
          <button className="btn sm" onClick={() => setEditing(true)}>Edit settings</button></div>
        <dl className="ve-list">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
    );
  }
  async function save() {
    setSaving(true);
    const ok = await act({ action: "settings", ...f, closeAt: f.closeAt ? new Date(f.closeAt).toISOString() : "" }, "Settings saved.");
    setSaving(false);
    if (ok) setEditing(false);
  }
  return (
    <section className="panel ve-editing">
      <div className="panel-head"><div><h2>Edit draw settings</h2><p>Nothing changes until you save.</p></div></div>
      <label className="first" htmlFor="sn">Name</label>
      <input id="sn" maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
      <div className="grid2">
        <div><label htmlFor="sb">Budget</label><input id="sb" maxLength={40} value={f.budget} onChange={e => setF({ ...f, budget: e.target.value })} /></div>
        <div><label htmlFor="sd">Gift exchange day</label><input id="sd" type="date" value={f.exchangeOn} onChange={e => setF({ ...f, exchangeOn: e.target.value })} />
          {!f.exchangeOn && c.date && <p className="hint">Currently “{c.date}”. Pick a date to show a countdown and an “Add to calendar” button.</p>}</div>
      </div>
      <label htmlFor="sp">Where <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <input id="sp" maxLength={80} value={f.place} onChange={e => setF({ ...f, place: e.target.value })} placeholder="e.g. Grandma’s house, Bandra" />
      <label htmlFor="sc">Lock the roster automatically on</label>
      <input id="sc" type="datetime-local" value={f.closeAt} disabled={c.status === "locked"} onChange={e => setF({ ...f, closeAt: e.target.value })} />
      <p className="hint">When this time passes, names are drawn and everyone is emailed: as soon as anyone opens the site, or at the daily check (6 am IST) at the latest.</p>
      <label htmlFor="sr">House rules</label>
      <textarea id="sr" value={f.rules} onChange={e => setF({ ...f, rules: e.target.value })} />
      <div className="ve-actions">
        <button className="btn red" disabled={saving || !f.name.trim()} onClick={save}>{saving ? "Saving…" : "Save settings"}</button>
        <button className="btn" disabled={saving} onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </section>
  );
}

// Lock the draw now, whatever the scheduled date: a deliberate two-step confirmation.
function LockNow({ c, active, optedOut, busy, onLock }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const enough = active.length >= 3;
  return (
    <>
      <p className="muted">Locking the draw closes sign-ups and draws names at random: every person is given one other person to buy for, nobody gets themselves, and everyone is emailed their match. Nobody, not even you, can see who got whom.</p>
      <p><b>{active.length}</b> {active.length === 1 ? "person has" : "people have"} joined{optedOut ? `, ${optedOut} opted out` : ""}.{!enough && " You need at least 3."}
        {c.closeAt && <> The draw is scheduled for <b>{fmtDate(c.closeAt)}</b>, but you can lock it now if everyone’s in.</>}</p>
      {!open
        ? <button className="btn red wide" disabled={busy || !enough} onClick={() => { setOpen(true); setSure(false); }}>🔒 Lock the draw now</button>
        : <div className="notice lockbox">
            <h3 style={{ marginTop: 0 }}>Lock the draw for these {active.length} people?</h3>
            <ul className="chips" style={{ margin: ".4rem 0 .8rem" }}>{active.map(p => <li key={p.id}>{p.name || p.email}</li>)}</ul>
            <ul className="lock-facts">
              <li>Sign-ups close. Anyone not on this list won’t be in the draw.</li>
              <li>Names are drawn at random, so no one, including you, chooses who gets whom.</li>
              <li>Everyone gets an email right away with the name of their person.</li>
            </ul>
            <label className="check"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} /> Everyone who’s taking part is on this list</label>
            <div className="row" style={{ marginTop: ".9rem" }}>
              <button className="btn red" disabled={busy || !sure} onClick={async () => { await onLock(); setOpen(false); }}>{busy ? "Drawing names…" : "Yes, lock it and draw names"}</button>
              <button className="btn" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </div>}
    </>
  );
}

// One row per person. Actions live in a ⋯ menu; details open below the row.
function PersonRow({ p, locked, lockedAt, busy, act, canChangeEmail, isLead }) {
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(null); // "remove" | "email" | "coorg"
  const [email, setEmail] = useState(p.email);
  const op = (o, extra, done) => { setMenu(false); setMode(null); return act({ action: "participant", userId: p.id, op: o, ...extra }, done); };
  const status = p.optOut ? <span className="flag">Opted out</span>
    : locked && p.inDraw ? (p.emailStatus === "failed" ? <span className="flag" title={p.emailError}>Email failed</span>
      : p.seenAt && lockedAt && new Date(p.seenAt) > new Date(lockedAt) ? <span className="ok">Opened</span>
      : p.emailStatus === "sent" ? <span>Emailed</span> : <span className="flag">Not emailed</span>)
      : locked ? <span className="flag">Joined after draw</span> : <span className="muted">Joined {fmtDate(p.joinedAt, false).replace(/ \d{4}$/, "")}</span>;
  const filled = !!(p.about || p.likes || p.dislikes || p.interests.length);
  useEffect(() => { if (!menu) return; const h = () => setMenu(false); setTimeout(() => document.addEventListener("click", h), 0); return () => document.removeEventListener("click", h); }, [menu]);
  return (
    <>
      <tr className={open ? "open" : ""}>
        <td><button className="p-name" onClick={() => setOpen(!open)} aria-expanded={open}>
          <b>{p.name || "(no name yet)"}</b>
          {p.isOwner && <span className="badge">Organizer</span>}{p.isCoOrganizer && <span className="badge gold">Co-organizer</span>}
          <small>{p.email}</small></button></td>
        <td className={p.wishlist.length ? "" : "warn"}>{p.wishlist.length ? `${p.wishlist.length} wish${p.wishlist.length === 1 ? "" : "es"}` : "Empty"}{!filled && <small className="muted">no likes yet</small>}</td>
        <td>{status}</td>
        <td className="t-menu">
          <button className="dots" aria-label={`Actions for ${p.name}`} aria-expanded={menu} onClick={e => { e.stopPropagation(); setMenu(!menu); }} disabled={busy}>{Ico.more}</button>
          {menu && <div className="menu" role="menu" onClick={e => e.stopPropagation()}>
            <button role="menuitem" onClick={() => { setOpen(true); setMenu(false); }}>See likes and wishlist</button>
            {locked && p.inDraw && !p.optOut && <button role="menuitem" onClick={() => op("resend", {}, `Email sent to ${p.name}.`)}>{p.emailStatus === "sent" ? "Resend draw email" : "Send draw email"}</button>}
            {isLead && !p.isOwner && <button role="menuitem" onClick={() => p.isCoOrganizer ? op("coorg", { value: false }, `${p.name} is no longer a co-organizer.`) : (setMode("coorg"), setMenu(false), setOpen(true))}>{p.isCoOrganizer ? "Remove co-organizer" : "Make co-organizer"}</button>}
            {canChangeEmail && <button role="menuitem" onClick={() => { setMode("email"); setMenu(false); setOpen(true); }}>Change email</button>}
            <button role="menuitem" onClick={() => op("optout", { value: !p.optOut }, p.optOut ? `${p.name} is back in.` : `${p.name} is opted out.`)}>{p.optOut ? "Opt back in" : "Opt out"}</button>
            <button role="menuitem" className="danger" onClick={() => { setMode("remove"); setMenu(false); setOpen(true); }}>Remove…</button>
          </div>}
        </td>
      </tr>
      {open && <tr className="p-detail"><td colSpan={4}>
        {mode === "remove" && <div className="notice warn inline-confirm"><p><b>Remove {p.name}?</b> {locked && p.inDraw ? "You’ll need to draw names again so nobody is left without a gift." : "They can join again with the invite link."}</p>
          <div className="row"><button className="btn sm red" disabled={busy} onClick={() => op("remove", {}, `${p.name} was removed.`)}>Yes, remove</button><button className="btn sm" onClick={() => setMode(null)}>Cancel</button></div></div>}
        {mode === "coorg" && <div className="notice inline-confirm"><p><b>Make {p.name} a co-organizer?</b> They can manage people, settings and the draw. They still won’t see who drew whom.</p>
          <div className="row"><button className="btn sm red" disabled={busy} onClick={() => op("coorg", { value: true }, `${p.name} is now a co-organizer. They’ll find it in the organizer panel.`)}>Yes, make co-organizer</button><button className="btn sm" onClick={() => setMode(null)}>Cancel</button></div></div>}
        {mode === "email" && <div className="notice inline-confirm"><label className="first" htmlFor={`em-${p.id}`}>New email for {p.name}</label>
          <div className="addrow"><input id={`em-${p.id}`} type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <button className="btn sm red" disabled={busy} onClick={() => op("email", { value: email }, `Email updated for ${p.name}.${locked && p.inDraw ? " Send the draw email from the ⋯ menu." : ""}`)}>Save</button>
            <button className="btn sm" onClick={() => setMode(null)}>Cancel</button></div></div>}
        <div className="p-more">
          {p.age && <p className="muted">Age {p.age}</p>}
          {p.about && <p>{p.about}</p>}
          {p.interests.length > 0 && <ul className="chips" style={{ margin: ".5rem 0" }}>{p.interests.map(t => <li key={t}>{t}</li>)}</ul>}
          {p.likes && <p><b>Likes:</b> {p.likes}</p>}
          {p.dislikes && <p><b>Avoid:</b> {p.dislikes}</p>}
          {p.wishlist.length > 0 && <ul className="wish">{p.wishlist.map((w, i) => <WishItem key={i} item={w} />)}</ul>}
          {!filled && !p.wishlist.length && <p className="muted" style={{ margin: 0 }}>Nothing filled in yet. A wishlist reminder from Overview can help.</p>}
          {p.emailStatus === "failed" && <p className="flag">Email error: {p.emailError}</p>}
        </div>
      </td></tr>}
    </>
  );
}

// Couples, siblings or last year's pairs: two people who never draw each other.
function Exclusions({ d, active, busy, act }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const ex = d.exclusions || [];
  const locked = d.contest.status !== "open";
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>Exclusions</h2><p>People who should never draw each other, like couples or siblings. {locked ? "Changes apply if you redraw." : "Used when you lock the draw."}</p></div></div>
      {ex.length > 0 ? <ul className="excl">{ex.map(x => <li key={x.a + x.b}><span>{x.aName} <i aria-hidden="true">✕</i> {x.bName}</span>
        <button aria-label={`Remove exclusion ${x.aName} and ${x.bName}`} disabled={busy} onClick={() => act({ action: "exclude", a: x.a, b: x.b, on: false }, "Exclusion removed.")}>×</button></li>)}</ul>
        : <p className="muted">None yet. Anyone can draw anyone (except themselves).</p>}
      {active.length >= 2 && <div className="excl-add">
        <select aria-label="First person" value={a} onChange={e => setA(e.target.value)}><option value="">Choose someone</option>{active.map(p => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}</select>
        <span aria-hidden="true">and</span>
        <select aria-label="Second person" value={b} onChange={e => setB(e.target.value)}><option value="">Choose someone</option>{active.filter(p => p.id !== a).map(p => <option key={p.id} value={p.id}>{p.name || p.email}</option>)}</select>
        <button className="btn sm red" disabled={busy || !a || !b || a === b} onClick={async () => { await act({ action: "exclude", a, b, on: true }, "Exclusion added. They won’t draw each other."); setA(""); setB(""); }}>Add</button>
      </div>}
      {ex.length > 0 && active.length > 0 && ex.length * 2 >= active.length && <p className="hint">With this many exclusions, the draw may not find a fair way. If it can’t, it will tell you.</p>}
    </section>
  );
}

function QR({ link, name, onClose }) {
  useBackClose(true, onClose);
  const [svg, setSvg] = useState("");
  useEffect(() => { import("qrcode").then(Q => Q.toString(link, { type: "svg", margin: 1, color: { dark: "#0E2A22", light: "#FFFFFF" } })).then(setSvg).catch(() => setSvg("")); }, [link]);
  function download() {
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "secret-santa-invite-qr.svg"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  return (
    <div className="a2h-sheet" role="dialog" aria-modal="true" aria-label="Invite QR code" onClick={onClose}>
      <div className="a2h-card qr-card" onClick={e => e.stopPropagation()}>
        <h2>Scan to join</h2>
        <p className="muted" style={{ marginTop: 0 }}>{name}</p>
        <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
          <button className="btn red" disabled={!svg} onClick={download}>Download</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

// Where this Secret Santa is: invited → joining → drawn → gifts → exchange → reveal.
function Timeline({ c, d, active, inDraw }) {
  const locked = c.status !== "open", ended = c.status === "ended";
  const g = d.gifts || { bought: 0, given: 0, total: 0 };
  const bought = g.bought + g.given;
  const exPast = c.exchangeOn && new Date(c.exchangeOn + "T23:59:59") < new Date();
  const day = iso => fmtDate(iso, false).replace(/ \d{4}$/, "");
  const steps = [
    { t: "Invited", s: day(c.createdAt), done: true },
    { t: `${active.length} joined`, s: locked ? "sign-ups closed" : active.length < 3 ? "need 3+" : "sign-ups open", done: locked },
    { t: "Names drawn", s: locked ? day(c.lockedAt) : c.closeAt ? day(c.closeAt) : "when you lock it", done: locked },
    { t: `${bought} of ${inDraw.length || g.total} bought`, s: "gifts", done: locked && inDraw.length > 0 && bought >= inDraw.length },
    { t: "Exchange", s: c.exchangeOn ? new Date(c.exchangeOn + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : c.date || "not set", done: exPast || ended },
    { t: "Reveal", s: ended ? day(c.endedAt) : "when you end it", done: ended }
  ];
  const now = steps.findIndex(x => !x.done);
  return (
    <section className="panel">
      <ol className="timeline">{steps.map((x, i) => <li key={i} className={x.done ? "d" : i === now ? "n" : ""}><b>{x.t}</b><span>{x.s}</span></li>)}</ol>
    </section>
  );
}

// End the Secret Santa early: reveal every match to everyone and email the full list.
function EndNow({ inDraw, busy, onEnd }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>End the Secret Santa</h2><p>Finished exchanging gifts? End it to reveal who had whom.</p></div>
        {!open && <button className="btn sm" disabled={busy} onClick={() => { setOpen(true); setSure(false); }}>🎉 End and reveal</button>}</div>
      {open && <div className="notice lockbox">
        <h3 style={{ marginTop: 0 }}>End it and reveal everyone’s Secret Santa?</h3>
        <ul className="lock-facts">
          <li>Everyone sees the full list of who was buying for whom on their Secret Santa page.</li>
          <li>All {inDraw.length} people get an email with the full list.</li>
          <li>You’ll see the list here too. This can’t be undone, but chats stay open.</li>
        </ul>
        <label className="check"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} /> Gifts have been exchanged, reveal it to everyone</label>
        <div className="row" style={{ marginTop: ".9rem" }}>
          <button className="btn red" disabled={busy || !sure} onClick={async () => { await onEnd(); setOpen(false); }}>{busy ? "Ending…" : "Yes, end it and email everyone"}</button>
          <button className="btn" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </div>}
    </section>
  );
}

function Results({ d, busy, act }) {
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>🎉 Ended {fmtDate(d.contest.endedAt)}</h2><p>Everyone can see this list on their page, and it was emailed to them.</p></div>
        <button className="btn sm" disabled={busy} onClick={() => act({ action: "email-results" }, r => `Results emailed to ${r.sent} of ${r.tried} people.`)}>Email the list again</button></div>
      <ul className="plist">{d.results.map((r, i) => <li key={i}><b>{r.giver}</b> 🎁 {r.receiver}</li>)}</ul>
    </section>
  );
}

function Draw({ c, d, parts, active, inDraw, sent, gone, added, busy, act, setMsg }) {
  const ended = c.status === "ended";
  if (ended) return <>
    <Results d={d} busy={busy} act={act} />
    <section className="panel">
      <div className="panel-head"><div><h2>Start a new round</h2><p>Reopen sign-ups to clear this round and draw names again.</p></div>
        <Confirm ask="Clear this round?" yes="Yes, reopen" disabled={busy} onConfirm={() => act({ action: "reopen" }, "Sign-ups are open again.")}>Reopen sign-ups</Confirm></div>
    </section>
  </>;
  const locked = c.status === "locked";
  return (
    <>
      <section className="panel">
        <div className="panel-head"><div><h2>{locked ? "Names are drawn" : "Lock the draw"}</h2>
          <p>{locked ? `Drawn ${fmtDate(c.lockedAt)} for ${inDraw.length} people. ${sent} of ${inDraw.length} emailed.` : "Close sign-ups and draw names at random."}</p></div>
          {locked && <span className="pill red">Locked</span>}</div>
        {!locked ? <LockNow c={c} active={active} optedOut={parts.length - active.length} busy={busy}
          onLock={() => { setMsg({ text: "Drawing names and sending emails… this can take a minute." }); return act({ action: "lock", expect: active.length }, r => `Done! Names drawn for ${r.drawn} people. ${r.sent} of ${r.drawn} emails sent.` + (r.sent < r.drawn ? " See People for any that failed." : "")); }} />
        : <>
          {(gone > 0 || added > 0) && <div className="notice warn"><p>
            {gone > 0 && `${gone} ${gone === 1 ? "person has" : "people have"} opted out, so someone has no gift. `}
            {added > 0 && `${added} ${added === 1 ? "person isn’t" : "people aren’t"} in the draw. `}Redraw to fix it.</p></div>}
          <div className="row" style={{ marginTop: ".5rem" }}>
            <button className="btn red" disabled={busy || sent === inDraw.length} onClick={() => act({ action: "email-all" }, r => `${r.sent} of ${r.tried} emails sent.`)}>Email anyone not yet emailed</button>
            <Confirm className="btn" ask="Everyone gets a new match and chats are cleared. Redraw?" yes="Yes, redraw" disabled={busy || active.length < 3}
              onConfirm={() => act({ action: "lock" }, r => `Redrawn for ${r.drawn} people. ${r.sent} emails sent.`)}>Redraw and email everyone</Confirm>
            <AddRedraw active={active.length} waiting={added} busy={busy} act={act} />
            <UnlockDraw people={active.length} busy={busy} act={act} />
          </div>
        </>}
      </section>
      <Exclusions d={d} active={active} busy={busy} act={act} />
      {locked && <EndNow inDraw={inDraw} busy={busy} onEnd={() => { setMsg({ text: "Ending and emailing everyone the list… this can take a minute." }); return act({ action: "end" }, r => `Ended! The full list was emailed to ${r.sent} of ${r.tried} people.`); }} />}
      {locked && <section className="panel">
        <div className="panel-head"><div><h2>Ask before revealing</h2><p>Or let each person choose to share who they had, without ending it.</p></div>
          {c.revealRequested
            ? <button className="btn sm" disabled={busy} onClick={() => act({ action: "reveal", on: false }, "Reveal request cancelled.")}>Cancel the request</button>
            : <Confirm ask="Ask everyone to choose?" yes="Yes, ask" disabled={busy} danger={false} onConfirm={() => act({ action: "reveal", on: true }, "Reveal requested.")}>Ask for the reveal</Confirm>}</div>
        {c.revealRequested && <>
          <p className="hint" style={{ marginTop: 0 }}>{d.reveal.length} of {inDraw.length} have shared their match.</p>
          {d.reveal.length > 0 && <ul className="plist">{d.reveal.map((r, i) => <li key={i}>{r.giver} 🎁 {r.receiver}</li>)}</ul>}
        </>}
      </section>}
    </>
  );
}

// One-click reminders: an empty wishlist before or after the draw; an unopened match after it.
function Nudges({ c, active, inDraw, busy, act }) {
  const empty = active.filter(p => !p.wishlist.length).length;
  const locked = c.status === "locked";
  const unseen = locked ? inDraw.filter(p => !p.optOut && !(p.seenAt && new Date(p.seenAt) > new Date(c.lockedAt))).length : 0;
  if (!empty && !unseen) return null;
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>Reminders</h2><p>A friendly email, sent once every 12 hours at most.</p></div></div>
      <div className="nudges">
        {empty > 0 && <div><span><b>{empty}</b> {empty === 1 ? "person has" : "people have"} an empty wishlist</span>
          <button className="btn sm red" disabled={busy} onClick={() => act({ action: "nudge", kind: "wishlist" }, r => `Reminder sent to ${r.sent} of ${r.tried}.`)}>Remind {empty === 1 ? "them" : `all ${empty}`}</button></div>}
        {unseen > 0 && <div><span><b>{unseen}</b> {unseen === 1 ? "person hasn’t" : "people haven’t"} opened their match</span>
          <button className="btn sm red" disabled={busy} onClick={() => act({ action: "nudge", kind: "unseen" }, r => `Reminder sent to ${r.sent} of ${r.tried}.`)}>Remind {unseen === 1 ? "them" : `all ${unseen}`}</button></div>}
      </div>
    </section>
  );
}

export default function ContestAdmin() {
  const { id } = useParams();
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [tab, setTabState] = useState("overview");
  const [q, setQ] = useState("");
  const [qr, setQr] = useState(false);

  useEffect(() => {
    setIsNew(new URLSearchParams(window.location.search).get("new") === "1");
    setCanShare(!!navigator.share);
    const h = window.location.hash.slice(1);
    if (["overview", "people", "draw", "settings"].includes(h)) setTabState(h);
  }, []);
  // The tab is remembered, so coming back from the Santa view lands where you left off.
  const setTab = t => { setTabState(t); setMsg(null); history.replaceState(null, "", `#${t}`); try { localStorage.setItem(`ss-orgtab-${id}`, t); } catch {} window.scrollTo({ top: 0 }); };

  const load = useCallback(async () => {
    try { setD(await api(`/api/admin/contests/${id}`)); } catch (e) { setErr(e.message); }
  }, [id]);
  useEffect(() => { if (session && session.signedIn) load(); }, [session, load]);

  async function act(body, ok) {
    setBusy(true); setMsg(null);
    try { const r = await api(`/api/admin/contests/${id}`, { body }); setMsg({ text: typeof ok === "function" ? ok(r) : ok }); return true; }
    catch (e) { setMsg({ text: e.message, err: true }); return false; }
    finally { setBusy(false); load(); }
  }
  async function copy() { try { await navigator.clipboard.writeText(d.link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} }

  const c = d && d.contest;
  const parts = d ? d.participants : [];
  const joined = !!(c && session && session.contests && session.contests.some(x => x.slug === c.slug));
  const active = parts.filter(p => !p.optOut);
  const inDraw = parts.filter(p => p.inDraw);
  const sent = inDraw.filter(p => p.emailStatus === "sent").length;
  const locked = c && (c.status === "locked" || c.status === "ended");
  const ended = c && c.status === "ended";
  const gone = inDraw.filter(p => p.optOut).length;
  const added = active.filter(p => !p.inDraw).length;
  const lead = c && (c.myRole === "owner" || c.myRole === "super");
  const withWishes = active.filter(p => p.wishlist.length).length;
  const cos = parts.filter(p => p.isCoOrganizer);
  const shown = q ? parts.filter(p => (p.name + " " + p.email).toLowerCase().includes(q.toLowerCase())) : parts;
  const tabTitle = { overview: "Overview", people: "People", draw: "Draw", settings: "Settings" }[tab];

  if (err) return (
    <AdminShell session={session} active="contest" title="Can’t open this one" crumb="Secret Santa" next={`/organizer/${id}`}>
      <section className="panel"><p>{err === "Contest not found." ? "Only the organizers of this Secret Santa can manage it." : err}</p><a className="btn" href="/organizer">Back to the dashboard</a></section>
    </AdminShell>
  );

  return (
    <AdminShell session={session} active="contest" next={`/organizer/${id}`}
      contest={c ? { id: c.id, name: c.name, slug: c.slug, joined } : null} tab={tab} onTab={setTab} counts={{ people: parts.length }}
      crumb={c ? <><a href="/organizer">My Santas</a> / {c.name}</> : "Loading…"} title={c ? tabTitle : "Loading…"}
      actions={c && <>
        <button className="btn sm" onClick={copy}>{copied ? "Copied!" : "Copy invite link"}</button>
        <button className="btn sm hide-s" onClick={() => setQr(true)}>QR code</button>
        <a className="btn sm" href={`/c/${c.slug}`}>{joined ? "🎅 My Santa view" : "See the invite page"}</a>
      </>}>
      {!c ? <p className="empty">Loading…</p> : <>
        <div className="a-toast"><Msg m={msg} /></div>
        {qr && <QR link={d.link} name={c.name} onClose={() => setQr(false)} />}

        {tab === "overview" && <>
          {isNew && <section className="panel dark"><h2>🎉 Your Secret Santa is ready!</h2><p style={{ margin: 0 }}>Copy the invite link and send it to everyone. Join it yourself too if you’re taking part.</p></section>}
          {c.myRole === "co" && <section className="panel"><p style={{ margin: 0 }}>You’re a <b>co-organizer</b>, helping {c.owner.name || c.owner.email}.</p></section>}
          <Timeline c={c} d={d} active={active} inDraw={inDraw} />
          <div className="a-stats">
            <div className="stat"><small>Joined</small><b>{active.length}</b><span>{parts.length - active.length ? `${parts.length - active.length} opted out` : "nobody opted out"}</span></div>
            <div className="stat"><small>Wishlists</small><b>{withWishes}/{active.length}</b><span>have added wishes</span></div>
            {locked ? <div className="stat"><small>Gifts</small><b>{d.gifts.bought + d.gifts.given}/{inDraw.length}</b><span>bought · {d.gifts.picked} picked</span></div>
              : <div className="stat"><small>Status</small><b>Open</b><span>taking sign-ups</span></div>}
            <div className="stat"><small>Draw</small><b>{locked ? fmtDate(c.lockedAt, false).replace(/ \d{4}$/, "") : c.closeAt ? fmtDate(c.closeAt, false).replace(/ \d{4}$/, "") : "Manual"}</b><span>{locked ? "names drawn" : c.closeAt ? "scheduled" : "when you lock it"}</span></div>
          </div>
          <div className="a-grid2">
            <div>
              <section className="panel">
                <div className="panel-head"><div><h2>Invite link</h2><p>Share it in your group chat. People join in a minute.</p></div></div>
                <div className="linkbox">
                  <input readOnly value={d.link} onFocus={e => e.target.select()} aria-label="Invite link" />
                  <button className="btn red" onClick={copy}>{copied ? "Copied!" : "Copy"}</button>
                </div>
                <div className="row" style={{ marginTop: ".7rem" }}>
                  {canShare && <button className="btn sm" onClick={() => navigator.share({ title: c.name, text: `Join our Secret Santa “${c.name}” 🎁`, url: d.link }).catch(() => {})}>Share…</button>}
                  <button className="btn sm" onClick={() => setQr(true)}>Show QR code</button>
                  <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(`Join our Secret Santa “${c.name}” 🎁 ${d.link}`)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
                </div>
              </section>
              <section className="panel">
                <div className="next-step">
                  <div><h2>Next step</h2><p className="muted" style={{ margin: 0 }}>{ended ? "It’s over! Everyone has the full list. Reopen sign-ups from Draw to run it again." : locked
                    ? (gone || added ? "The list changed after the draw. Redraw so everyone has a match." : sent < inDraw.length ? "Some draw emails haven’t gone out yet." : "All set. When gifts are exchanged, end it from Draw to reveal everyone.")
                    : active.length < 3 ? `Waiting for people to join. You need at least 3 (now ${active.length}).` : "When everyone’s in, lock the draw."}</p></div>
                  <button className="btn red" onClick={() => setTab("draw")}>{ended ? "See the results" : "Go to Draw"}</button>
                </div>
              </section>
            </div>
            <div>
              {!ended && <Nudges c={c} active={active} inDraw={inDraw} busy={busy} act={act} />}
              <section className="panel">
                <div className="panel-head"><div><h2>Organizers</h2><p>Who can manage this Secret Santa.</p></div></div>
                <ul className="chip-list">
                  <li><b>{c.owner.name || c.owner.email}</b> · organizer</li>
                  {cos.map(p => <li key={p.id}>{p.name || p.email} · co-organizer</li>)}
                </ul>
                {lead && <p className="hint">Make someone a co-organizer from the <button className="linkbtn" style={{ padding: 0 }} onClick={() => setTab("people")}>People</button> tab.</p>}
              </section>
              <section className="panel">
                <div className="panel-head"><div><h2>Details</h2></div></div>
                <p style={{ margin: ".2rem 0" }}><span className="muted">Budget:</span> {c.budget || "not set"}</p>
                <p style={{ margin: ".2rem 0" }}><span className="muted">Gift exchange:</span> {c.date || "not set"}{c.place ? `, ${c.place}` : ""}</p>
                <p style={{ margin: ".2rem 0" }}><span className="muted">House rules:</span> {c.rules ? "added" : "none"}</p>
                <button className="linkbtn" style={{ padding: 0, marginTop: ".4rem" }} onClick={() => setTab("settings")}>Edit settings</button>
              </section>
            </div>
          </div>
        </>}

        {tab === "people" && <section className="panel">
          <div className="panel-head"><div><h2>People ({parts.length})</h2><p>{lead ? "Make someone a co-organizer to share the work. They can’t delete this Secret Santa." : "Everyone who joined this Secret Santa."}</p></div>
            {parts.length > 8 && <input className="a-search" type="search" placeholder="Search names or emails" value={q} onChange={e => setQ(e.target.value)} aria-label="Search people" />}</div>
          {!parts.length && <div className="empty"><b>Nobody has joined yet</b><p>Share the invite link to get people in.</p><button className="btn red" onClick={copy}>{copied ? "Copied!" : "Copy invite link"}</button></div>}
          {parts.length > 0 && <div className="table-wrap"><table className="ptable">
            <thead><tr><th>Name</th><th>Wishlist</th><th>{locked ? "Draw email" : "Status"}</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>{shown.map(p => <PersonRow key={p.id} p={p} locked={locked} lockedAt={c.lockedAt} busy={busy} act={act} isLead={lead} canChangeEmail={!!(session && session.isSuper)} />)}</tbody>
          </table></div>}
        </section>}

        {tab === "draw" && <Draw c={c} d={d} parts={parts} active={active} inDraw={inDraw} sent={sent} gone={gone} added={added} busy={busy} act={act} setMsg={setMsg} />}

        {tab === "settings" && <>
          <Settings c={c} act={act} />
          <GroupLinks id={id} />
          {lead && <section className="panel danger">
            <div className="panel-head"><div><h2>Delete this Secret Santa</h2><p>Removes everyone, the draw and all chats. This can’t be undone.</p></div>
              <Confirm ask={`Delete “${c.name}” for good?`} yes="Yes, delete it" onConfirm={async () => {
                try { await api(`/api/admin/contests/${id}`, { body: { action: "delete" } }); window.location.href = "/organizer"; } catch (e) { setMsg({ text: e.message, err: true }); }
              }}>Delete</Confirm></div>
          </section>}
        </>}
      </>}
    </AdminShell>
  );
}
