"use client";
import { useEffect, useState } from "react";
import { api, Logo } from "../components/ui";

// Where the home-screen shortcut and "Find my Secret Santa" land.
// Opens the last Secret Santa visited on this device, or the only one this person is in, or lets them pick.
export default function Go() {
  const [list, setList] = useState(null);
  useEffect(() => {
    (async () => {
      const find = new URLSearchParams(window.location.search).get("find") === "1";
      let slug = null;
      try { slug = localStorage.getItem("ss-last"); } catch {}
      if (!find && slug && /^[a-z0-9-]+$/.test(slug)) { window.location.replace(`/c/${slug}`); return; }
      const s = await api("/api/session").catch(() => null);
      if (!s || !s.signedIn) { window.location.replace("/#find"); return; }
      const cs = s.contests || [];
      if (cs.length === 1) { window.location.replace(`/c/${cs[0].slug}`); return; }
      setList(cs);
    })();
  }, []);
  return (
    <main className="go-page">
      <div className="go-card">
        <div className="go-logo"><Logo size={34} withName /></div>
        {list === null && <p>Opening your Secret Santa…</p>}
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
