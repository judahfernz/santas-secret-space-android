"use client";
import { useEffect, useState } from "react";
import { api, Msg, Confirm, fmtDate } from "../components/ui";

// Organizer panel → Settings: the groups this Secret Santa is in, who linked it to each and when,
// and Remove from this group. Removing only marks the link as removed; it's written in the group's log.
export default function GroupLinks({ id }) {
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { api(`/api/admin/contests/${id}/groups`).then(r => setList(r.groups)).catch(e => setMsg({ text: e.message, err: true })); }, [id]);
  if (!list && !msg) return null;
  const live = (list || []).filter(g => !g.removedAt);
  const gone = (list || []).filter(g => g.removedAt);
  const how = g => g.madeForIt ? "Made for this Secret Santa"
    : g.startedFromIt ? `Group started from this Secret Santa${g.addedBy ? ` by ${g.addedBy}` : ""}, ${fmtDate(g.addedAt, false)}`
    : `Linked${g.addedBy ? ` by ${g.addedBy}` : ""} on ${fmtDate(g.addedAt, false)}`;
  async function remove(g) {
    try { const r = await api(`/api/admin/contests/${id}/groups`, { body: { action: "remove", groupId: g.id } }); setList(r.groups); setMsg({ text: `Removed from ${g.name}.` }); }
    catch (e) { setMsg({ text: e.message, err: true }); }
  }
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>Groups</h2>
        <p>Groups this Secret Santa shows up in. A group’s never-draw pairs and past matches count in this draw, and its members see this Secret Santa on the group’s Home.</p></div></div>
      {live.length ? <ul className="g-rows" style={{ listStyle: "none", padding: 0, margin: 0 }}>{live.map(g => (
        <li key={g.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: ".6rem", padding: ".6rem 0", borderTop: "1px solid var(--line)" }}>
          <span style={{ flex: "1 1 14rem" }}><b>{g.name}</b><br /><small className="muted">{how(g)} · {g.members} {g.members === 1 ? "member" : "members"}</small>
            {g.startedFromIt && <><br /><small className="muted">People from this Secret Santa were added to it when it was started. Removing the link doesn’t remove them; a group admin can do that.</small></>}</span>
          {!g.madeForIt && <Confirm ask={`Take “${g.name}” off this Secret Santa?`} yes="Yes, remove" onConfirm={() => remove(g)}>Remove from this group</Confirm>}
        </li>))}</ul> : <p className="muted">Not in any group.</p>}
      {gone.length > 0 && <p className="hint">Removed: {gone.map(g => `${g.name} (${g.removedBy ? `by ${g.removedBy}, ` : ""}${fmtDate(g.removedAt, false)})`).join("; ")}</p>}
      <Msg m={msg} />
    </section>
  );
}
