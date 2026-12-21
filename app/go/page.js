"use client";
import { useEffect, useState } from "react";
import { api, Logo } from "../components/ui";

// Where the home-screen app opens, and "Open my family space" on the home page.
// 21 Dec 2026 (Judah): returning people go straight into their family space. Signed out: the sign-in page (then back
// here). Signed in: the group last opened on this device, or their only group, or the list of their groups. Only with
// no group at all does it fall back to their Secret Santa. ?find=1 still lists their Secret Santas.
export default function Go() {
  const [list, setList] = useState(null);
  useEffect(() => {
    (async () => {
      const find = new URLSearchParams(window.location.search).get("find") === "1";
      let slug = null, lastGroup = null;
      try { slug = localStorage.getItem("ss-last"); lastGroup = localStorage.getItem("ss-last-group"); } catch {}
      const s = await api("/api/session").catch(() => null);
      if (!s || !s.signedIn) { window.location.replace(find ? "/#find" : "/signin?next=%2Fgo"); return; }
      if (!find) {
        const gs = ((await api("/api/groups").catch(() => null)) || {}).groups || [];
        if (lastGroup && gs.some(g => g.slug === lastGroup)) { window.location.replace(`/g/${lastGroup}`); return; }
        if (gs.length === 1) { window.location.replace(`/g/${gs[0].slug}`); return; }
        if (gs.length > 1) { window.location.replace("/groups"); return; }
        if (slug && /^[a-z0-9-]+$/.test(slug)) { window.location.replace(`/c/${slug}`); return; }
      }
      const cs = s.contests || [];
      if (cs.length === 1) { window.location.replace(`/c/${cs[0].slug}`); return; }
      setList(cs);
    })();
  }, []);
  return (
    <main className="go-page">
      <div className="go-card">
        <div className="go-logo"><Logo size={34} withName /></div>
        {list === null && <p>Opening your family space…</p>}
        {list && list.length === 0 && <>
          <h1>No Secret Santas yet</h1>
          <p>This email hasn’t joined one. Open the invite link you were sent, or ask the organizer to share it again.</p>
          <a className="btn gold" href="/">Go to the home page</a>
        </>}
        {list && list.length > 1 && <>
          <h1>Which one?</h1>
          <ul className="contest-list">{list.map(c => <li key={c.slug}><a href={`/c/${c.slug}`}><b>{c.name}</b>
            <span className={"badge" + (c.status === "locked" ? " locked" : "")}>{c.ended ? "Ended" : c.status === "locked" ? "Names drawn" : "Sign-ups open"}</span></a></li>)}</ul>
        </>}
      </div>
    </main>
  );
}
