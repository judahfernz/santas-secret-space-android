"use client";
import { useState } from "react";
import { Confirm } from "../components/ui";
import "./add-redraw.css";

const blank = () => ({ name: "", email: "" });

// "Add more and redraw": for latecomers after names are drawn. Add people by name and email,
// and names are drawn again for everyone. New people get the usual email with their person.
export default function AddRedraw({ active, waiting, busy, act }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([blank()]);
  const filled = rows.filter(r => r.name.trim() || r.email.trim());
  const set = (i, k, v) => setRows(rows.map((r, n) => n === i ? { ...r, [k]: v } : r));
  if (!open) return <button className="btn gold" disabled={busy} onClick={() => setOpen(true)}>➕ Add more and redraw</button>;
  const count = active + filled.length;
  return (
    <div className="addredraw">
      <div className="ar-head"><b>Add more and redraw</b><button className="linkbtn" onClick={() => { setOpen(false); setRows([blank()]); }}>Cancel</button></div>
      <p className="hint" style={{ marginTop: 0 }}>Add the people who are joining late. Names are then drawn again for everyone, and everyone gets an email with their new person. New people sign in with the email you enter here.</p>
      {waiting > 0 && <p className="ar-wait">{waiting} {waiting === 1 ? "person has" : "people have"} already joined since the draw and will be included.</p>}
      <ul className="ar-rows">{rows.map((r, i) => <li key={i}>
        <input aria-label={`Name ${i + 1}`} placeholder="Name" maxLength={60} value={r.name} onChange={e => set(i, "name", e.target.value)} />
        <input aria-label={`Email ${i + 1}`} type="email" inputMode="email" placeholder="Email" maxLength={120} value={r.email} onChange={e => set(i, "email", e.target.value)} />
        {rows.length > 1 && <button className="ar-x" aria-label={`Remove row ${i + 1}`} onClick={() => setRows(rows.filter((_, n) => n !== i))}>✕</button>}
      </li>)}</ul>
      {rows.length < 20 && <button className="linkbtn" onClick={() => setRows([...rows, blank()])}>+ Another person</button>}
      <div className="row" style={{ marginTop: ".8rem" }}>
        <Confirm className="btn red" disabled={busy || (!filled.length && !waiting) || count < 3}
          ask={`Redraw for ${count} people? Everyone gets a new match, and chats start fresh.`} yes="Yes, add and redraw"
          onConfirm={() => act({ action: "add-redraw", people: filled }, r => {
            setRows([blank()]); setOpen(false);
            return `Added ${r.added} and redrew for ${r.drawn} people. ${r.sent} of ${r.drawn} emails sent.` + (r.skipped && r.skipped.length ? ` Skipped: ${r.skipped.join(", ")}.` : "");
          })}>Add {filled.length || ""} and redraw</Confirm>
      </div>
    </div>
  );
}

// "Unlock the draw": undo the draw so the invite link takes sign-ups again, then lock it again later.
// Everyone who joined stays in; this round's matches and chats are kept in the records but no longer shown.
export function UnlockDraw({ people, busy, act }) {
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState("");
  const [sure, setSure] = useState(false);
  if (!open) return <button className="btn" disabled={busy} onClick={() => { setOpen(true); setSure(false); }}>🔓 Unlock the draw</button>;
  return (
    <div className="addredraw unlock">
      <div className="ar-head"><b>Unlock the draw</b><button className="linkbtn" onClick={() => setOpen(false)}>Cancel</button></div>
      <ul className="ar-facts">
        <li>The invite link opens again, so more people can join.</li>
        <li>Everyone’s current person is cleared, and chats start fresh. All {people} people who joined stay in.</li>
        <li>When you lock it again, names are drawn for everyone and each person gets an email with their new person.</li>
      </ul>
      <label htmlFor="relock">Lock again automatically on <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
      <input id="relock" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
      <p className="hint" style={{ marginTop: ".3rem" }}>Leave it empty to lock it yourself from this tab.</p>
      <label className="check"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} /> Clear everyone’s person and open sign-ups again</label>
      <div className="row" style={{ marginTop: ".8rem" }}>
        <button className="btn red" disabled={busy || !sure} onClick={() => act({ action: "reopen", closeAt: when ? new Date(when).toISOString() : "" }, r => {
          setOpen(false); setWhen("");
          return "Unlocked! The invite link is open again." + (r.closeAt ? ` It locks again on ${new Date(r.closeAt).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.` : " Lock it again from this tab when everyone’s in.");
        })}>{busy ? "Unlocking…" : "Yes, unlock the draw"}</button>
      </div>
    </div>
  );
}
