"use client";
import { useState } from "react";
import { api, Msg, WishItem } from "../../components/ui";

export const TYPES = {
  trivia: { name: "Daily trivia", icon: "🧠", blurb: "Five quick questions" },
  word: { name: "Daily word", icon: "🔤", blurb: "Guess the 5-letter word in 6 tries" },
  anagram: { name: "Anagram race", icon: "🔀", blurb: "Unscramble five festive words" },
  sudoku: { name: "Mini Sudoku", icon: "🔢", blurb: "Fill the 6×6 grid" },
  number: { name: "Make the number", icon: "➗", blurb: "Hit the target with all four numbers" },
  odd: { name: "Odd one out", icon: "🎯", blurb: "Spot what doesn’t belong, five times" }
};
export const TYPE_IDS = Object.keys(TYPES);
export const KINDS = { advent: "Advent calendar", weekly: "Weekly puzzle", once: "One-off challenge" };
export const myTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"; } catch { return "Asia/Kolkata"; } };
export const todayIn = tz => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const addDays = (iso, n) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);
export const dayLabel = iso => new Date(iso + "T12:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
// An advent calendar ends on Christmas Eve: starting 3 Dec gives 22 doors. Outside 1–24 Dec, 24 doors.
export const adventDays = start => { const m = /^\d{4}-12-(\d{2})$/.exec(String(start || "")); return m && +m[1] <= 24 ? 25 - +m[1] : 24; };
// "Asia/Kolkata" reads as "India time"; other zones show their city.
export const tzLabel = tz => (tz === "Asia/Kolkata" || tz === "Asia/Calcutta" ? "India time" : String(tz || "").split("/").pop().replace(/_/g, " ") + " time");
export const hourLabel = h => { const n = Number(h); return n === 0 ? "midnight" : n === 12 ? "noon" : n < 12 ? `${n} am` : `${n - 12} pm`; };
export const place = n => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
export const PLACE_ICON = { 1: "🥇", 2: "🥈", 3: "🥉" };

// Same as the wishlist: paste a shop link, we pull in the name, picture and price.
export function PrizeAdder({ onAdd, busyText = "Add prize" }) {
  const [link, setLink] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function fetchLink(e) {
    e.preventDefault();
    const url = link.trim(); if (!url) return;
    setBusy(true); setMsg(null);
    try { const p = await api("/api/wishlist/preview", { body: { url } }); setDraft({ title: p.title || "", url: p.url || url, image: p.image || "", price: p.price || "", place: 1 }); if (p.note) setMsg({ text: p.note }); }
    catch (x) { setDraft({ title: "", url, image: "", price: "", place: 1 }); setMsg({ text: x.message + " Fill in the name below.", err: true }); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!draft.title.trim()) { setMsg({ text: "Give the prize a name.", err: true }); return; }
    setBusy(true);
    try { await onAdd({ ...draft, place: Number(draft.place) || null, hidePrice: !!draft.hidePrice, hideLink: !!draft.hideLink }); setDraft(null); setLink(""); setMsg(null); }
    catch (x) { setMsg({ text: x.message, err: true }); }
    finally { setBusy(false); }
  }
  if (!draft) return (
    <form onSubmit={fetchLink} className="gm-prize-add">
      <div className="addrow">
        <input type="url" inputMode="url" aria-label="Link to the prize" placeholder="Paste a shop link, e.g. https://www.amazon.in/…" value={link} onChange={e => setLink(e.target.value)} />
        <button className="btn red" disabled={busy || !link.trim()}>{busy ? "Fetching…" : "Fetch"}</button>
      </div>
      <p className="hint">No link? <button type="button" className="linkbtn" onClick={() => setDraft({ title: "", url: "", image: "", price: "", place: 1 })}>Add it by hand</button>{", for example “Winner picks the Christmas movie”."}</p>
      <Msg m={msg} />
    </form>
  );
  return (
    <div className="notice gm-prize-draft">
      <ul className="wish"><WishItem item={{ ...draft, title: draft.title || "Your prize", priority: 0 }} /></ul>
      <div className="grid2">
        <div><label htmlFor="pz-t">Prize</label><input id="pz-t" maxLength={120} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></div>
        <div><label htmlFor="pz-p">For</label>
          <select id="pz-p" value={draft.place || ""} onChange={e => setDraft({ ...draft, place: e.target.value })}>
            <option value="1">🥇 The winner</option><option value="2">🥈 Second place</option><option value="3">🥉 Third place</option><option value="">🎁 Everyone who plays</option>
          </select></div>
      </div>
      <label htmlFor="pz-pr">Price <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <input id="pz-pr" maxLength={40} value={draft.price} onChange={e => setDraft({ ...draft, price: e.target.value })} placeholder="e.g. ₹900" />
      <div className="gm-hide" style={{ display: "grid", gap: ".35rem", marginTop: ".7rem" }}>
        <label className="check" style={{ display: "flex", gap: ".5rem", alignItems: "center", fontWeight: 500, margin: 0, justifyContent: "flex-start", textAlign: "left" }}><input type="checkbox" style={{ width: "1.15rem", height: "1.15rem", flex: "none", margin: 0 }} checked={!!draft.hidePrice} onChange={e => setDraft({ ...draft, hidePrice: e.target.checked })} /> Hide the price from players</label>
        <label className="check" style={{ display: "flex", gap: ".5rem", alignItems: "center", fontWeight: 500, margin: 0, justifyContent: "flex-start", textAlign: "left" }}><input type="checkbox" style={{ width: "1.15rem", height: "1.15rem", flex: "none", margin: 0 }} checked={!!draft.hideLink} onChange={e => setDraft({ ...draft, hideLink: e.target.checked })} /> Hide the shop link from players</label>
        <p className="hint" style={{ margin: 0 }}>Keeps the surprise: players see the prize but not what it cost or where it’s from. Organizers still see both.</p>
      </div>
      <div className="row" style={{ marginTop: ".8rem" }}>
        <button className="btn red" disabled={busy} onClick={save}>{busy ? "Saving…" : busyText}</button>
        <button className="btn" disabled={busy} onClick={() => { setDraft(null); setMsg(null); }}>Cancel</button>
      </div>
      <Msg m={msg} />
    </div>
  );
}

// "onHide(prize, { hidePrice, hideLink })" lets organizers change what players see.
const hiddenNote = p => p.hidePrice && p.hideLink ? "🙈 Price and link hidden from players" : p.hidePrice ? "🙈 Price hidden from players" : p.hideLink ? "🙈 Link hidden from players" : "";
export function PrizeList({ prizes, onRemove, onHide }) {
  if (!prizes.length) return null;
  return (
    <ul className="wish gm-prizes">
      {prizes.map((p, i) => <WishItem key={p.id || i} item={{ ...p, priority: 0, description: [p.place ? `For ${p.place === 1 ? "the winner" : place(p.place) + " place"}` : "For everyone who plays", (onRemove || onHide) && hiddenNote(p)].filter(Boolean).join(". ") }}>
        {onHide && <>
          {p.price && <button className="linkbtn" onClick={() => onHide(p, { hidePrice: !p.hidePrice, hideLink: !!p.hideLink })}>{p.hidePrice ? "Show price" : "Hide price"}</button>}
          {p.url && <button className="linkbtn" onClick={() => onHide(p, { hidePrice: !!p.hidePrice, hideLink: !p.hideLink })}>{p.hideLink ? "Show link" : "Hide link"}</button>}
        </>}
        {onRemove && <button className="linkbtn" onClick={() => onRemove(p, i)}>Remove</button>}
      </WishItem>)}
    </ul>
  );
}

// The line-up: which game each day. Days that have already opened can't change.
export function LineupEditor({ lineup, dates, fixed = [], onChange, onSuggest, busy }) {
  return (
    <div>
      <div className="row between" style={{ alignItems: "center" }}>
        <p className="hint" style={{ margin: 0 }}>Pick a game for each day, or let us mix it up.</p>
        <button type="button" className="btn sm" disabled={busy} onClick={onSuggest}>🎲 Suggest a mix</button>
      </div>
      <ol className="gm-lineup">
        {lineup.map((t, i) => <li key={i} className={fixed.includes(i + 1) ? "fixed" : ""}>
          <span className="gl-day"><b>Day {i + 1}</b>{dates && dates[i] ? <small>{dayLabel(dates[i])}</small> : null}</span>
          <select aria-label={`Game for day ${i + 1}`} value={t} disabled={fixed.includes(i + 1)} onChange={e => { const n = [...lineup]; n[i] = e.target.value; onChange(n); }}>
            {TYPE_IDS.map(k => <option key={k} value={k}>{TYPES[k].icon} {TYPES[k].name}</option>)}
          </select>
        </li>)}
      </ol>
    </div>
  );
}
