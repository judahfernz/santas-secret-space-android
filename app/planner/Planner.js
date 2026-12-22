"use client";
// Christmas planner (21 Dec 2026, Judah). One personal planner across all your groups: a month calendar with each day's
// plans, a gift tracker with a budget, and dated ideas for the run-up. Things from your groups (Secret Santa draws and
// exchanges, birthdays, occasions, the time capsule and wishes jar) appear by themselves. Built to the design system:
// night page, snow cards, one red button per screen, Lucide icons, glass bar on top.
import { useEffect, useMemo, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { api } from "../components/ui";
import { Icon } from "../components/icons";
import "./planner.css";
import { useBackClose } from "../components/useBackClose";

const KINDS = {
  gift: { label: "Gift", icon: "gift", tone: "holly" },
  event: { label: "Plan", icon: "calendar", tone: "pine" },
  task: { label: "To-do", icon: "list", tone: "ink" },
  food: { label: "Food", icon: "food", tone: "gold" },
  card: { label: "Card", icon: "mail", tone: "sky" },
  travel: { label: "Travel", icon: "travel", tone: "sky" },
  note: { label: "Note", icon: "note", tone: "muted" }
};
const AUTO = {
  exchange: { icon: "gift", tone: "gold", label: "Secret Santa" },
  gift: { icon: "gift", tone: "gold", label: "Secret Santa" },
  birthday: { icon: "cake", tone: "holly", label: "Birthday" },
  occasion: { icon: "party", tone: "pine", label: "Occasion" },
  keepsake: { icon: "hourglass", tone: "gold", label: "Keepsake" },
  day: { icon: "star", tone: "gold", label: "" }
};
const STATUS = [["idea", "Idea"], ["bought", "Bought"], ["wrapped", "Wrapped"], ["given", "Given"]];
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = n => String(n).padStart(2, "0");
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ds(d); };
const longDay = s => parse(s).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const shortDay = s => parse(s).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const fmtMoney = (n, cur) => n == null ? "" : `${cur ? cur + " " : ""}${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

// Dated ideas for the run-up, counted back from Christmas Day. Plain, worldwide, no shop or brand names.
const IDEAS = [
  [-56, "task", "Set your gift budget", "One number for everything, then a little per person."],
  [-49, "task", "Write down everyone you’re giving to", "Family, friends, teachers, neighbours."],
  [-42, "travel", "Book travel for the holidays", "Prices climb the closer it gets."],
  [-35, "event", "Pick the day for the family get-together", "Ask in the group chat which day works."],
  [-28, "food", "Plan the Christmas menu", "Who cooks what, and what needs ordering."],
  [-24, "card", "Send cards and parcels abroad", "Post across borders takes weeks in December."],
  [-21, "gift", "Order gifts that ship from far away", ""],
  [-17, "task", "Check your shops’ last delivery dates", "Most stop promising Christmas delivery around now."],
  [-14, "event", "Decorate the tree", "Put on music and make an evening of it."],
  [-12, "task", "Agree who brings what to the get-together", ""],
  [-10, "food", "Order anything special for the meal", "Meat, cakes, anything that sells out."],
  [-7, "task", "Wrapping night", "Paper, tape, tags, a film on."],
  [-5, "food", "Buy long-life food and drinks", ""],
  [-3, "card", "Send Christmas messages to anyone far away", "A short video from the whole family works well."],
  [-2, "food", "Buy fresh food", ""],
  [-1, "task", "Charge phones and cameras for tomorrow", ""],
  [-1, "event", "Christmas Eve together", "Pick the film, the game, the cosy plan."],
  [0, "note", "Record a video for the time capsule", "Everyone says one thing they want to remember."],
  [1, "card", "Send thank-you messages", ""],
  [6, "note", "Drop your wishes for next year in the jar", ""],
  [7, "task", "Note gift ideas for next year", "What did people mention they’d love?"]
];

function useSeason(today) {
  const t = parse(today);
  // From January to October the run-up is to this December; Christmas Day already past in late Dec points at it anyway.
  const y = t.getMonth() === 0 && t.getDate() <= 10 ? t.getFullYear() - 1 : t.getFullYear();
  return `${y}-12-25`;
}

export default function Planner() {
  const today = useMemo(() => ds(new Date()), []);
  const xmas = useSeason(today);
  const [month, setMonth] = useState(() => { const t = parse(today); return { y: t.getFullYear(), m: t.getMonth() }; });
  const [sel, setSel] = useState(today);
  const [view, setView] = useState("calendar");
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(null); // item being added or edited
  const [sync, setSync] = useState(false);
  const [toast, setToast] = useState("");
  // Calendar, Gifts and Ideas are steps in the history, so the phone's Back button goes to the previous view.
  useEffect(() => { const apply = () => { const h = window.location.hash.slice(1); setView(["gifts", "ideas"].includes(h) ? h : "calendar"); }; apply(); window.addEventListener("popstate", apply); return () => window.removeEventListener("popstate", apply); }, []);

  const range = useMemo(() => {
    const f = new Date(month.y, month.m, 1), l = new Date(month.y, month.m + 1, 0);
    const from = ds(new Date(f.getFullYear(), f.getMonth(), f.getDate() - 7)), to = ds(new Date(l.getFullYear(), l.getMonth(), l.getDate() + 7));
    return { from: from < addDays(today, -1) ? from : addDays(today, -1), to: to > addDays(xmas, 14) ? to : addDays(xmas, 14) };
  }, [month, today, xmas]);
  const load = useCallback(async () => {
    try { setD(await api(`/api/planner?from=${range.from}&to=${range.to}`)); setErr(""); }
    catch (e) { setErr(e.message); }
  }, [range]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); }, [toast]);

  async function act(body, done) {
    try { await api("/api/planner", { body }); if (done) setToast(done); await load(); return true; }
    catch (e) { setToast(e.message); return false; }
  }

  const byDay = useMemo(() => {
    const m = {};
    if (!d) return m;
    for (const i of d.items) if (i.day) (m[i.day] = m[i.day] || []).push(i);
    for (const a of d.auto) (m[a.day] = m[a.day] || []).push(a);
    return m;
  }, [d]);
  const sleeps = Math.round((parse(xmas) - parse(today)) / 864e5);
  const gifts = d ? d.items.filter(i => i.kind === "gift" && i.mine) : [];
  const spent = gifts.reduce((s, g) => s + (g.status !== "idea" && g.price ? g.price : 0), 0);
  const planned = gifts.reduce((s, g) => s + (g.price || 0), 0);
  const cur = d ? d.settings.currency : "";

  return (
    <div className="pl">
      <section className="pl-hero">
        <div className="pl-count" aria-live="polite">
          {sleeps > 1 ? <><b>{sleeps}</b><span>sleeps to Christmas</span></> : sleeps === 1 ? <><b>1</b><span>sleep to Christmas</span></> : sleeps === 0 ? <><b>🎄</b><span>It’s Christmas Day</span></> : <><b>{Math.max(0, Math.round((parse(`${+xmas.slice(0, 4) + 1}-12-25`) - parse(today)) / 864e5))}</b><span>days to next Christmas</span></>}
        </div>
        <div className="pl-budget">
          <div className="pl-bt"><span>Gift budget</span><b>{fmtMoney(spent, cur) || "0"}</b><small>{d && d.settings.budget ? `spent of ${fmtMoney(d.settings.budget, cur)}` : "spent so far"}</small></div>
          {d && d.settings.budget ? <div className="pl-bar" role="img" aria-label={`Spent ${Math.round(spent / d.settings.budget * 100)}% of your budget`}><i className={spent > d.settings.budget ? "over" : ""} style={{ width: Math.min(100, spent / d.settings.budget * 100) + "%" }} /></div>
            : <button className="linkbtn" onClick={() => setView("gifts")}>Set a budget</button>}
          <small>{gifts.length ? `${gifts.filter(g => g.status === "given").length} of ${gifts.length} ${gifts.length === 1 ? "gift" : "gifts"} given` : "No gifts added yet"}</small>
        </div>
      </section>

      <div className="pl-bar-wrap">
        <nav className="glass pl-tabs" aria-label="Planner views">
          {[["calendar", "Calendar", "calendar"], ["gifts", "Gifts", "gift"], ["ideas", "Ideas", "sparkles"]].map(([k, l, ic]) =>
            <button key={k} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined} onClick={() => { setView(k); history.pushState(null, "", k === "calendar" ? "/planner" : "/planner#" + k); }}><Icon name={ic} size={18} />{l}</button>)}
          <span className="pl-sp" />
          <button className="bar-ico" onClick={() => setSync(true)} aria-label="Put it in your calendar app" title="Put it in your calendar app"><Icon name="calendar-add" size={22} /></button>
          <button className="bar-ico plus" onClick={() => setEdit({ kind: view === "gifts" ? "gift" : "task", day: view === "calendar" ? sel : "" })} aria-label="Add to your planner" title="Add"><Icon name="plus" size={24} /></button>
        </nav>
      </div>

      {err && <p className="pl-err" role="alert">{err}</p>}
      {!d && !err && <section className="card center"><p className="muted"><span className="ld-xmas">Unrolling the list…</span></p></section>}

      {d && view === "calendar" && <CalendarView d={d} month={month} setMonth={setMonth} sel={sel} setSel={setSel} today={today} xmas={xmas} byDay={byDay}
        onAdd={day => setEdit({ kind: "task", day })} onEdit={setEdit} onDone={i => act({ action: "done", id: i.id }, i.done ? "" : "Ticked off")} />}
      {d && view === "gifts" && <GiftsView d={d} gifts={gifts} cur={cur} spent={spent} planned={planned} act={act} onEdit={setEdit} />}
      {d && view === "ideas" && <IdeasView d={d} today={today} xmas={xmas} act={act} />}

      {edit && <EditSheet item={edit} d={d} onClose={() => setEdit(null)} act={act} />}
      {sync && <SyncSheet onClose={() => setSync(false)} />}
      {toast && <div className="pl-toast-wrap"><span className="toast" role="status"><Icon name="check" size={18} />{toast}</span></div>}
    </div>
  );
}

function CalendarView({ d, month, setMonth, sel, setSel, today, xmas, byDay, onAdd, onEdit, onDone }) {
  const first = new Date(month.y, month.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let n = 1; n <= days; n++) cells.push(ds(new Date(month.y, month.m, n)));
  while (cells.length % 7) cells.push(null);
  const go = k => { const m = new Date(month.y, month.m + k, 1); setMonth({ y: m.getFullYear(), m: m.getMonth() }); };
  const list = (byDay[sel] || []).slice().sort((a, b) => (a.auto ? 0 : 1) - (b.auto ? 0 : 1) || String(a.time || "").localeCompare(String(b.time || "")));
  const undated = d.items.filter(i => !i.day && i.kind !== "gift");
  const next = [];
  for (let k = 1; k <= 7 && next.length < 6; k++) { const day = addDays(sel, k); for (const i of byDay[day] || []) if (i.kind !== "day" && next.length < 6) next.push({ ...i, _day: day }); }

  return (
    <div className="pl-cal-wrap">
      <section className="card pl-cal">
        <div className="pl-mh">
          <button className="ic-btn on-light" onClick={() => go(-1)} aria-label="Previous month" title="Previous month"><Icon name="back" /></button>
          <h2>{MONTHS[month.m]} {month.y}</h2>
          <button className="ic-btn on-light" onClick={() => go(1)} aria-label="Next month" title="Next month"><Icon name="chevron" /></button>
        </div>
        {(month.m !== parse(today).getMonth() || month.y !== parse(today).getFullYear()) && <button className="linkbtn pl-today" onClick={() => { const t = parse(today); setMonth({ y: t.getFullYear(), m: t.getMonth() }); setSel(today); }}>Back to today</button>}
        <div className="pl-grid" role="grid" aria-label={`${MONTHS[month.m]} ${month.y}`}>
          {WD.map(w => <span key={w} className="pl-wd" role="columnheader">{w}</span>)}
          {cells.map((c, i) => {
            if (!c) return <span key={"e" + i} className="pl-cell empty" />;
            const its = byDay[c] || [];
            const tones = [...new Set(its.filter(x => x.kind !== "day").map(x => (x.auto ? AUTO[x.kind] : KINDS[x.kind] || {}).tone))].slice(0, 3);
            const special = its.some(x => x.kind === "day");
            const open = its.filter(x => !x.auto && !x.done && x.kind !== "note").length;
            return <button key={c} role="gridcell" className={"pl-cell" + (c === today ? " today" : "") + (c === sel ? " sel" : "") + (special ? " special" : "") + (c < today ? " past" : "")}
              aria-selected={c === sel} aria-label={`${longDay(c)}${its.length ? `, ${its.length} ${its.length === 1 ? "thing" : "things"}` : ""}`} onClick={() => setSel(c)}>
              <span className="n">{+c.slice(8)}</span>
              {special && <span className="pl-star" aria-hidden="true">★</span>}
              <span className="pl-dots" aria-hidden="true">{tones.map(t => <i key={t} className={"t-" + t} />)}</span>
              {open > 0 && <span className="pl-num" aria-hidden="true">{open}</span>}
            </button>;
          })}
        </div>
      </section>

      <section className="card pl-day">
        <div className="pl-dh">
          <div><h2>{sel === today ? "Today" : sel === addDays(today, 1) ? "Tomorrow" : longDay(sel)}</h2>{sel !== today && sel !== addDays(today, 1) ? null : <small>{longDay(sel)}</small>}</div>
          <button className="btn sm" onClick={() => onAdd(sel)}><Icon name="plus" size={16} />Add</button>
        </div>
        {list.length === 0 ? <p className="muted pl-empty">Nothing planned. {sel >= today ? "Tap Add, or look in Ideas for what usually happens around now." : ""}</p>
          : <ul className="pl-list">{list.map(i => <Row key={i.id} i={i} onEdit={onEdit} onDone={onDone} />)}</ul>}
        {next.length > 0 && <>
          <h3 className="pl-sub">The week after</h3>
          <ul className="pl-list compact">{next.map(i => <Row key={i.id + i._day} i={i} day={i._day} onEdit={onEdit} onDone={onDone} onPick={() => setSel(i._day)} />)}</ul>
        </>}
      </section>

      {undated.length > 0 && <section className="card pl-day">
        <h2>Anytime</h2>
        <ul className="pl-list">{undated.map(i => <Row key={i.id} i={i} onEdit={onEdit} onDone={onDone} />)}</ul>
      </section>}
    </div>
  );
}

// 22 Dec 2026: your Secret Santa gift's progress, the same one as on the Secret Santa page (POST /api/contests/<slug>/gift).
// Your person sees "Your Santa has bought your gift", never who.
const SANTA_STEPS = [["picked", "Picked"], ["bought", "Bought"], ["given", "Given"]];
function SantaGift({ s }) {
  const [st, setSt] = useState(s.status);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function set(v) {
    const next = st === v ? null : v;
    setBusy(true); setErr("");
    try { const r = await api(`/api/contests/${s.slug}/gift`, { body: { status: next } }); setSt(r.status || null); }
    catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  }
  return <div className="pl-santa" role="group" aria-label="Your Secret Santa gift">
    {SANTA_STEPS.map(([k, l]) => <button key={k} type="button" disabled={busy} aria-pressed={st === k}
      className={st === k ? "on" : SANTA_STEPS.findIndex(x => x[0] === st) > SANTA_STEPS.findIndex(x => x[0] === k) ? "past" : ""}
      onClick={() => set(k)}>{(st === k || SANTA_STEPS.findIndex(x => x[0] === st) > SANTA_STEPS.findIndex(x => x[0] === k)) && <Icon name="check" size={14} />}{l}</button>)}
    {err && <small className="pl-santa-err" role="alert">{err}</small>}
  </div>;
}

function Row({ i, day, onEdit, onDone, onPick }) {
  if (i.auto) {
    const a = AUTO[i.kind] || AUTO.day;
    const inner = <><span className={"pl-ic t-" + a.tone}><Icon name={a.icon} size={18} /></span>
      <span className="pl-t"><b>{i.title}</b><small>{[day && shortDay(day), i.where, i.note].filter(Boolean).join(" · ")}</small></span>
      {i.href && <Icon name="chevron" size={18} className="pl-go" />}</>;
    return <li className={"pl-row auto" + (i.santa ? " has-santa" : "")}>{onPick ? <button className="pl-hit" onClick={onPick}>{inner}</button> : i.href ? <a className="pl-hit" href={i.href}>{inner}</a> : <div className="pl-hit">{inner}</div>}
      {i.santa && !onPick && <SantaGift s={i.santa} />}</li>;
  }
  const k = KINDS[i.kind] || KINDS.task;
  const sub = [day && shortDay(day), i.time, i.kind === "gift" && i.person && `for ${i.person}`, i.kind === "gift" && i.status && STATUS.find(s => s[0] === i.status)[1],
    i.groupName && (i.mine ? `Shared with ${i.groupName}` : `${i.by} · ${i.groupName}`), i.notes].filter(Boolean).join(" · ");
  return <li className={"pl-row" + (i.done ? " done" : "")}>
    {i.mine && i.kind !== "note" && i.kind !== "gift"
      ? <button className={"pl-check" + (i.done ? " on" : "")} onClick={() => onDone(i)} aria-label={i.done ? `Mark “${i.title}” not done` : `Tick off “${i.title}”`} aria-pressed={i.done}>{i.done && <Icon name="check" size={16} />}</button>
      : <span className={"pl-ic t-" + k.tone}><Icon name={k.icon} size={18} /></span>}
    <button className="pl-hit" onClick={() => onPick ? onPick() : i.mine ? onEdit(i) : null} disabled={!i.mine && !onPick}>
      <span className="pl-t"><b>{i.title}</b>{sub && <small>{sub}</small>}</span>
      {i.groupName && <Icon name="users" size={16} className="pl-go" />}
      {i.mine && !onPick && <Icon name="edit" size={16} className="pl-go" />}
    </button>
  </li>;
}

function GiftsView({ d, gifts, cur, spent, planned, act, onEdit }) {
  const [budget, setBudget] = useState(d.settings.budget == null ? "" : String(d.settings.budget));
  const [currency, setCurrency] = useState(d.settings.currency || "");
  const [editing, setEditing] = useState(d.settings.budget == null);
  const people = useMemo(() => {
    const m = new Map();
    for (const p of d.giftPeople) m.set(p.name, { name: p.name, budget: p.budget, gifts: [] });
    for (const g of gifts) { const n = g.person || "Not decided"; if (!m.has(n)) m.set(n, { name: n, budget: null, gifts: [] }); m.get(n).gifts.push(g); }
    return [...m.values()].filter(p => p.gifts.length || p.budget != null);
  }, [d, gifts]);
  const link = name => d.people.find(p => p.name.toLowerCase() === String(name).toLowerCase());
  const nextStatus = s => STATUS[Math.min(STATUS.length - 1, STATUS.findIndex(x => x[0] === s) + 1)][0];

  return (
    <div className="pl-gifts">
      <section className="card">
        <div className="pl-dh"><h2>Budget</h2>{!editing && <button className="btn sm" onClick={() => setEditing(true)}><Icon name="edit" size={16} />Change</button>}</div>
        {editing ? <form className="pl-form row2" onSubmit={async e => { e.preventDefault(); if (await act({ action: "settings", budget, currency }, "Budget saved")) setEditing(false); }}>
          <div className="field-wrap"><label htmlFor="pl-cur">Currency</label><input id="pl-cur" className="field" value={currency} onChange={e => setCurrency(e.target.value)} placeholder="e.g. ₹, €, $" maxLength={8} /></div>
          <div className="field-wrap"><label htmlFor="pl-bud">Total for gifts</label><input id="pl-bud" className="field" inputMode="decimal" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 20000" /></div>
          <button className="btn red">Save budget</button>
        </form> : <div className="pl-sum">
          <div><small>Budget</small><b>{fmtMoney(d.settings.budget, cur)}</b></div>
          <div><small>Spent</small><b className={spent > d.settings.budget ? "over" : ""}>{fmtMoney(spent, cur) || "0"}</b></div>
          <div><small>Left</small><b>{fmtMoney(Math.max(0, d.settings.budget - spent), cur)}</b></div>
          {planned > spent && <p className="hint">Ideas you haven’t bought yet add up to {fmtMoney(planned - spent, cur)}.</p>}
        </div>}
      </section>

      {d.auto.some(a => a.santa) && <section className="card">
        <h2 style={{ margin: 0 }}>Secret Santa</h2>
        <p className="hint" style={{ margin: ".3rem 0 0" }}>Your person sees how far along their gift is, never who it’s from.</p>
        <ul className="pl-list">{d.auto.filter(a => a.santa).map(a => <Row key={a.id} i={a} />)}</ul>
      </section>}

      <div className="pl-steps" aria-label="Gifts by stage">{STATUS.map(([k, l]) => { const n = gifts.filter(g => g.status === k).length; const w = { idea: ["idea", "ideas"], bought: ["bought", "bought"], wrapped: ["wrapped", "wrapped"], given: ["given", "given"] }[k];
        return <span key={k} className={"chip " + (!n ? "quiet" : k === "given" ? "calm" : k === "idea" ? "quiet" : "")}>{n} {n === 1 ? w[0] : w[1]}</span>; })}</div>

      {people.length === 0 && <section className="card center"><p>Who are you giving to this year? Add a gift idea for each person and move it along as you buy, wrap and give it.</p>
        <button className="btn red" onClick={() => onEdit({ kind: "gift", day: "" })}><Icon name="gift" size={18} />Add a gift</button></section>}

      {people.map(p => {
        const tot = p.gifts.reduce((s, g) => s + (g.price || 0), 0), who = link(p.name);
        return <section key={p.name} className="card pl-person">
          <div className="pl-dh">
            <div><h2>{p.name}</h2><small>{p.gifts.length} {p.gifts.length === 1 ? "gift" : "gifts"}{tot ? ` · ${fmtMoney(tot, cur)}` : ""}{p.budget != null ? ` of ${fmtMoney(p.budget, cur)}` : ""}</small></div>
            <div className="row" style={{ gap: 8 }}>
              {who && who.wishes && <a className="btn sm" href={who.href}><Icon name="heart" size={16} />Wishlist</a>}
              <button className="ic-btn on-light" onClick={() => onEdit({ kind: "gift", person: p.name === "Not decided" ? "" : p.name, day: "" })} aria-label={`Add a gift for ${p.name}`} title="Add a gift"><Icon name="plus" /></button>
            </div>
          </div>
          <ul className="pl-list">{p.gifts.map(g => <li key={g.id} className={"pl-row" + (g.status === "given" ? " done" : "")}>
            <span className="pl-ic t-holly"><Icon name="gift" size={18} /></span>
            <button className="pl-hit" onClick={() => onEdit(g)}><span className="pl-t"><b>{g.title}</b><small>{[g.price != null && fmtMoney(g.price, cur), g.day && `by ${shortDay(g.day)}`, g.notes].filter(Boolean).join(" · ")}</small></span></button>
            <button className={"pl-stage s-" + g.status} disabled={g.status === "given"} onClick={() => act({ action: "update", id: g.id, status: nextStatus(g.status) }, `Marked ${STATUS.find(s => s[0] === nextStatus(g.status))[1].toLowerCase()}`)}
              aria-label={`${g.title}: ${STATUS.find(s => s[0] === g.status)[1]}. ${g.status === "given" ? "" : "Move to " + STATUS.find(s => s[0] === nextStatus(g.status))[1]}`}>
              {STATUS.find(s => s[0] === g.status)[1]}{g.status !== "given" && <Icon name="chevron" size={14} />}
            </button>
          </li>)}</ul>
        </section>;
      })}
      {people.length > 0 && <button className="btn red wide" onClick={() => onEdit({ kind: "gift", day: "" })}><Icon name="gift" size={18} />Add a gift</button>}
      <p className="hint pl-note"><Icon name="lock" size={14} /> Gifts are only ever visible to you, even when you share other plans with a group.</p>
    </div>
  );
}

function IdeasView({ d, today, xmas, act }) {
  const have = new Set(d.items.map(i => i.title.toLowerCase()));
  const all = IDEAS.map(([off, kind, title, note]) => ({ day: addDays(xmas, off), kind, title, note })).filter(i => !have.has(i.title.toLowerCase()));
  const soon = all.filter(i => i.day >= today), missed = all.filter(i => i.day < today && i.day >= addDays(today, -21));
  const noGift = d.people.filter(p => p.wishes).slice(0, 6);
  const Item = ({ i, late }) => {
    const k = KINDS[i.kind];
    return <li className="pl-row">
      <span className={"pl-ic t-" + k.tone}><Icon name={k.icon} size={18} /></span>
      <span className="pl-t"><b>{i.title}</b><small>{[late ? "Still worth doing" : shortDay(i.day), i.note].filter(Boolean).join(" · ")}</small></span>
      <button className="btn sm" onClick={() => act({ action: "add", kind: i.kind, title: i.title, notes: i.note, day: late ? today : i.day }, "Added to your planner")}><Icon name="plus" size={16} />Add</button>
    </li>;
  };
  return (
    <div className="pl-ideas">
      <section className="card">
        <h2>Coming up</h2>
        <p className="hint">What usually needs doing around now, timed to Christmas. Add the ones that fit your family.</p>
        {soon.length ? <ul className="pl-list">{soon.slice(0, 10).map(i => <Item key={i.title} i={i} />)}</ul> : <p className="muted">You’ve added them all. Nicely done.</p>}
      </section>
      {missed.length > 0 && <section className="card"><h2>Not too late</h2><ul className="pl-list">{missed.map(i => <Item key={i.title} i={i} late />)}</ul></section>}
      {noGift.length > 0 && <section className="card">
        <h2>Gift ideas from wishlists</h2>
        <p className="hint">These people have a wishlist. Open one, then add a gift for them here.</p>
        <ul className="pl-list">{noGift.map(p => <li key={p.id} className="pl-row"><a className="pl-hit" href={p.href}>
          <span className="pl-ic t-holly"><Icon name="heart" size={18} /></span><span className="pl-t"><b>{p.name}</b><small>See their wishlist</small></span><Icon name="chevron" size={18} className="pl-go" /></a></li>)}</ul>
      </section>}
    </div>
  );
}

function Sheet({ title, onClose, children }) {
  useBackClose(true, onClose);
  const [el, setEl] = useState(null);
  useEffect(() => {
    setEl(document.body);
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    document.documentElement.classList.add("pl-sheet-open");
    return () => { window.removeEventListener("keydown", k); document.documentElement.classList.remove("pl-sheet-open"); };
  }, [onClose]);
  if (!el) return null;
  return createPortal(<div className="pl-back" onClick={onClose}>
    <section className="sheet pl-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
      <div className="grab" aria-hidden="true" />
      <div className="sheet-head"><h3>{title}</h3><button className="ic-btn on-light" onClick={onClose} aria-label="Close" title="Close" autoFocus><Icon name="close" /></button></div>
      {children}
    </section>
  </div>, el);
}

function EditSheet({ item, d, onClose, act }) {
  const isNew = !item.id;
  const [f, setF] = useState({ kind: item.kind || "task", title: item.title || "", day: item.day || "", time: item.time || "", notes: item.notes || "", link: item.link || "",
    person: item.person || "", price: item.price == null ? "" : String(item.price), status: item.status || "idea", group: item.group || "" });
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const gift = f.kind === "gift";
  async function save(e) {
    e.preventDefault(); setBusy(true);
    const ok = await act({ action: isNew ? "add" : "update", id: item.id, ...f, personId: (d.people.find(p => p.name === f.person) || {}).id || "" }, isNew ? "Added to your planner" : "Saved");
    setBusy(false); if (ok) onClose();
  }
  return <Sheet title={isNew ? (gift ? "Add a gift" : "Add to your planner") : "Change"} onClose={onClose}>
    <form className="pl-form" onSubmit={save}>
      {isNew && <div className="pl-kinds" role="radiogroup" aria-label="What is it?">{Object.entries(KINDS).map(([k, v]) =>
        <button type="button" key={k} role="radio" aria-checked={f.kind === k} className={"pl-kind" + (f.kind === k ? " on" : "")} onClick={() => setF({ ...f, kind: k })}><Icon name={v.icon} size={18} />{v.label}</button>)}</div>}
      <div className="field-wrap"><label htmlFor="pl-title">{gift ? "The gift" : "What"}</label>
        <input id="pl-title" className="field" value={f.title} onChange={set("title")} maxLength={140} required placeholder={gift ? "e.g. A warm scarf" : f.kind === "food" ? "e.g. Order the cake" : f.kind === "event" ? "e.g. Family lunch at Gran’s" : "e.g. Buy wrapping paper"} /></div>
      {gift && <div className="field-wrap"><label htmlFor="pl-person">For</label>
        <input id="pl-person" className="field" list="pl-people" value={f.person} onChange={set("person")} maxLength={60} placeholder="Their name" />
        <datalist id="pl-people">{[...new Set([...d.giftPeople.map(p => p.name), ...d.people.map(p => p.name)])].map(n => <option key={n} value={n} />)}</datalist></div>}
      <div className="row2">
        <div className="field-wrap"><label htmlFor="pl-day">{gift ? "Get it by" : "Day"}</label><input id="pl-day" type="date" className="field" value={f.day} onChange={set("day")} /></div>
        {gift || f.kind === "food" || f.kind === "travel"
          ? <div className="field-wrap"><label htmlFor="pl-price">{gift ? "Price" : "Cost"}{d.settings.currency ? ` (${d.settings.currency})` : ""}</label><input id="pl-price" className="field" inputMode="decimal" value={f.price} onChange={e => setF({ ...f, price: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Optional" /></div>
          : <div className="field-wrap"><label htmlFor="pl-time">Time</label><input id="pl-time" type="time" className="field" value={f.time} onChange={set("time")} /></div>}
      </div>
      {gift && <div className="field-wrap"><span className="pl-lbl">Where it’s at</span><div className="pl-kinds">{STATUS.map(([k, l]) =>
        <button type="button" key={k} aria-pressed={f.status === k} className={"pl-kind" + (f.status === k ? " on" : "")} onClick={() => setF({ ...f, status: k })}>{l}</button>)}</div></div>}
      <div className="field-wrap"><label htmlFor="pl-notes">Notes</label><textarea id="pl-notes" className="field" rows={2} value={f.notes} onChange={set("notes")} maxLength={1000} placeholder={gift ? "Size, colour, where to buy" : "Anything to remember"} /></div>
      {gift && <div className="field-wrap"><label htmlFor="pl-link">Link</label><input id="pl-link" type="url" className="field" value={f.link} onChange={set("link")} placeholder="https://…" /></div>}
      {!gift && d.groups.length > 0 && <div className="field-wrap"><label htmlFor="pl-group">Who sees this</label>
        <select id="pl-group" className="field" value={f.group} onChange={set("group")}>
          <option value="">Only me</option>
          {d.groups.map(g => <option key={g.id} value={g.id}>Everyone in {g.name}</option>)}
        </select>
        <span className="hint">{f.group ? "It shows in everyone’s planner in that group." : "Private to you."}</span></div>}
      {gift && <p className="hint pl-note"><Icon name="lock" size={14} /> Only you can see your gifts.</p>}
      <button className="btn red wide" disabled={busy}>{busy ? "Saving…" : isNew ? "Add" : "Save"}</button>
      {!isNew && <button type="button" className="btn wide pl-del" onClick={async () => { if (await act({ action: "remove", id: item.id }, "Removed")) onClose(); }}><Icon name="delete" size={18} />Remove</button>}
    </form>
  </Sheet>;
}

function SyncSheet({ onClose }) {
  const [f, setF] = useState(null), [err, setErr] = useState(""), [copied, setCopied] = useState(false);
  const get = async fresh => { try { setF(await api("/api/planner", { body: { action: "feed", fresh } })); setErr(""); } catch (e) { setErr(e.message); } };
  useEffect(() => { get(false); }, []);
  return <Sheet title="Put it in your calendar" onClose={onClose}>
    <p className="hint" style={{ marginTop: 0 }}>Your plans, Secret Santa days, birthdays and occasions show up in the calendar you already use, and stay up to date.</p>
    {err && <p className="hint bad" role="alert">{err}</p>}
    {!f ? <p className="muted">Making your link…</p> : <div className="pl-sync">
      <a className="btn red wide" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(f.webcal)}`} target="_blank" rel="noopener">Add to Google Calendar</a>
      <a className="btn wide" href={f.webcal}>Add to Apple Calendar</a>
      <a className="btn wide" href={`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(f.https)}&name=${encodeURIComponent("Christmas planner")}`} target="_blank" rel="noopener">Add to Outlook</a>
      <button className="btn wide" onClick={async () => { try { await navigator.clipboard.writeText(f.https); setCopied(true); } catch { setErr("Couldn’t copy. Long-press the link below instead."); } }}><Icon name="copy" size={18} />{copied ? "Link copied" : "Copy the link"}</button>
      <p className="pl-feed">{f.https}</p>
      <p className="hint">Changes appear in Apple and Outlook within a few hours. Google Calendar checks less often, sometimes only once a day.</p>
      <p className="hint"><Icon name="lock" size={14} /> Anyone with this link can see your plans, gifts included, so keep it to yourself.</p>
      <button className="linkbtn" onClick={() => { setCopied(false); get(true); }}>Make a new link (the old one stops working)</button>
    </div>}
  </Sheet>;
}
