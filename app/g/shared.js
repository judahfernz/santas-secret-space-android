"use client";
import { useState } from "react";
import { api, Msg } from "../components/ui";

export const KIND_LABEL = { family: "Family", company: "Company", friends: "Friends", other: "Other" };
export const KIND_ICON = { family: "🏡", company: "🏢", friends: "🎉", other: "🎁" };
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// A calendar date picker for birthdays. Only the day and month are ever shown to others.
export function BirthdayPicker({ value, onChange, id = "bday" }) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="g-field">
      <input id={id} type="date" max={today} min="1900-01-01" value={value || ""} onChange={e => onChange(e.target.value)} aria-label="Birthday" />
    </div>
  );
}

export function MyBirthday({ initial, onSaved }) {
  const [date, setDate] = useState(initial ? initial.date || "" : "");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setMsg(null);
    try { await api("/api/groups", { body: { action: "birthday", date } }); setMsg({ text: "Saved. Your groups will get a reminder two weeks before." }); onSaved && onSaved(date); }
    catch (e) { setMsg({ text: e.message, err: true }); }
    finally { setBusy(false); }
  }
  return (
    <section className="card">
      <h2>Your birthday</h2>
      <p className="hint" style={{ marginTop: ".3rem" }}>Others only see the day and month, never the year. Everyone in your groups gets a nudge two weeks before.</p>
      <BirthdayPicker value={date} onChange={setDate} />
      <div className="row" style={{ marginTop: ".8rem" }}><button className="btn sm" disabled={busy || !date} onClick={save}>{busy ? "Saving…" : "Save birthday"}</button></div>
      <Msg m={msg} />
    </section>
  );
}
