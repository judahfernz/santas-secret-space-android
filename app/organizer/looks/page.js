"use client";
import { useEffect, useState } from "react";
import AdminShell from "../AdminShell";
import { api, useSession, Msg } from "../../components/ui";
import { SKINS } from "@/lib/skins";
import { SEASON_SKINS, pickSeason } from "@/lib/seasons";
import "../../components/skin-previews.css";
import "./looks.css";

// Organizer panel → Looks (super organizer, 11 Dec 2026). Two separate things:
// 1. The landing page's look, set here: Automatic (the season or festival where each visitor is) or one fixed look.
// 2. Everyone's own look inside the app, which each person picks for themselves (Profile → Look), including Automatic.
const SEASONAL = new Set(SEASON_SKINS.map(s => s.id));
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };

export default function Looks() {
  const [session] = useSession();
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState(null);
  const [today, setToday] = useState("classic");
  useEffect(() => { setToday(pickSeason(new Date(), tz(), "")); }, []);
  useEffect(() => { if (session && session.isSuper) api("/api/admin/landing").then(setD).catch(e => setMsg({ text: e.message, err: true })); }, [session]);
  async function save(look) {
    setMsg(null);
    try { const r = await api("/api/admin/landing", { body: { look } }); setD({ ...d, look: r.look });
      setMsg({ text: r.look ? `Saved. The landing page now always shows ${name(r.look)}.` : "Saved. The landing page follows the seasons and festivals again." }); }
    catch (e) { setMsg({ text: e.message, err: true }); }
  }
  const name = id => (SKINS.find(s => s.id === id) || SKINS[0]).name;
  const showing = d ? (d.look || today) : null;
  const card = s => (
    <div key={s.id} className={"lk-card" + (showing === s.id ? " on" : "")}>
      <span className={"sk-prev sk-prev-" + s.id} aria-hidden="true" style={{ background: s.swatch[0] }}>
        <span className="sk-fx">{Array.from({ length: 12 }, (_, k) => <s key={k} style={{ "--k": k }} />)}</span>
        <i style={{ background: s.swatch[3] }}><b style={{ background: s.swatch[1] }} /><b style={{ background: s.swatch[2] }} /></i>
      </span>
      <b>{s.name}{showing === s.id && <em> · on the landing page now</em>}</b>
      <small>{s.blurb}</small>
      <span className="lk-act">
        <a className="btn sm" href={`/?look=${s.id}`} target="_blank" rel="noopener">Preview</a>
        {d && d.look !== s.id && <button className="btn sm" onClick={() => save(s.id)}>Always use</button>}
      </span>
    </div>);
  return (
    <AdminShell session={session} active="looks" title="Looks" crumb="Looks" next="/organizer/looks">
      {session && session.signedIn && !session.isSuper ? <section className="panel"><h2>Super organizer only</h2></section> : <>
        <section className="panel">
          <div className="panel-head"><div><h2>Landing page look</h2>
            <p>What visitors see on santassecret.space before they sign in. Only the landing page; inside the app everyone keeps their own look.</p></div></div>
          {!d ? <p className="empty">Loading…</p> : <>
            <div className="lk-modes" role="radiogroup" aria-label="Landing page look">
              <button type="button" role="radio" aria-checked={!d.look} className={"lk-mode" + (!d.look ? " on" : "")} onClick={() => save("")}>
                <b>Automatic</b><small>The season or festival where each visitor is. Right now, here: {name(today)}.</small></button>
              <button type="button" role="radio" aria-checked={!!d.look} className={"lk-mode" + (d.look ? " on" : "")} onClick={() => !d.look && save(today)}>
                <b>One look for everyone</b><small>{d.look ? `Fixed on ${name(d.look)}. Pick another below.` : "Pick one below with Always use."}</small></button>
            </div>
            <Msg m={msg} />
            <p className="muted lk-rules">Automatic: Christmas Eve from 1 to 26 December, New Year until 5 January, then Lunar New Year, Eid, Easter, Diwali and Halloween around their dates, otherwise the season (flipped for the southern half of the world).</p>
          </>}
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Seasons and festivals</h2><p>Preview opens the landing page in that look (only for you).</p></div></div>
          <div className="lk-grid">{SKINS.filter(s => SEASONAL.has(s.id) || s.id === "classic").map(card)}</div>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Other looks</h2></div></div>
          <div className="lk-grid">{SKINS.filter(s => !SEASONAL.has(s.id) && s.id !== "classic").map(card)}</div>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h2>Everyone's own look</h2>
            <p>Each person picks their own look for the whole app under Profile → Look: <b>Automatic</b> (changes with the seasons and festivals where they are) or any look above. Nobody else sees their choice, and it doesn't change the landing page.</p></div></div>
          {d && d.people && <ul className="lk-count">{d.people.map(p => <li key={p.skin}><b>{p.skin === "auto" ? "Automatic" : name(p.skin)}</b><span>{p.n}</span></li>)}</ul>}
        </section>
      </>}
    </AdminShell>
  );
}
