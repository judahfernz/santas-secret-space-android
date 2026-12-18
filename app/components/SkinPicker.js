"use client";
import { useEffect, useState } from "react";
import { SKINS, AUTO, applySkin, currentSkin, resolveSkin } from "@/lib/skins";
import { SEASON_SKINS } from "@/lib/seasons";
import { api } from "./ui";
import LangPicker, { GroupLang } from "./LangPicker";
import "./skin-previews.css";

// Pick the look of the whole site. It changes straight away, is remembered on this device,
// and (when signed in) saved to your account so it follows you to other devices.
const SEASONAL = new Set(SEASON_SKINS.map(x => x.id));

export default function SkinPicker({ signedIn = true, compact = false }) {
  const [now, setNow] = useState("classic");
  const [msg, setMsg] = useState("");
  const [groupSlug, setGroupSlug] = useState(null);
  useEffect(() => { setNow(currentSkin()); const m = window.location.pathname.match(/^\/g\/([^/]+)\/?$/); if (m && m[1] !== "join") setGroupSlug(m[1]); }, []);
  async function pick(id) {
    applySkin(id); setNow(id);
    const s = id === AUTO ? { name: "Automatic" } : SKINS.find(x => x.id === id);
    setMsg(id === AUTO ? `Automatic is on. Today that's ${(SKINS.find(x => x.id === resolveSkin(AUTO)) || SKINS[0]).name}.` : `${s.name} is on.`);
    if (signedIn) api("/api/skin", { body: { skin: id } }).catch(() => setMsg(`${s.name} is on for this device. It couldn’t be saved to your account.`));
  }
  if (compact) {
    const s = SKINS.find(x => x.id === resolveSkin(now)) || SKINS[0];
    // On the Me tab of a Secret Santa or group: the look, then the language (and the group's language, in a group).
    return (<>
      <section className="card skin-row">
        <span className="sk-dots" aria-hidden="true">{s.swatch.map(c => <i key={c} style={{ background: c }} />)}</span>
        <span className="g-t"><b>Look: {now === AUTO ? `Automatic (${s.name} today)` : s.name}</b><small>Change how the whole site looks for you</small></span>
        <a className="btn sm" href="/profile#look">Change</a>
      </section>
      <LangPicker compact signedIn={signedIn} />
      {groupSlug && <GroupLang slug={groupSlug} />}
    </>);
  }
  return (
    <section className="card skin-pick" id="look">
      <h2>Look</h2>
      <p className="hint" style={{ marginTop: 0 }}>Changes every page for you. Nobody else sees your choice.</p>
      {/* 11 Dec 2026: Automatic follows the seasons and festivals where you are (Christmas Eve over Christmas). */}
      {(() => { const today = SKINS.find(x => x.id === resolveSkin(AUTO)) || SKINS[0]; return (
        <div className="sk-grid sk-auto" role="radiogroup" aria-label="Automatic">
          <button type="button" role="radio" aria-checked={now === AUTO} className={"sk-opt" + (now === AUTO ? " on" : "")} onClick={() => pick(AUTO)}>
            <span className={"sk-prev sk-prev-" + today.id} aria-hidden="true" style={{ background: today.swatch[0] }}>
              <span className="sk-fx">{Array.from({ length: 12 }, (_, k) => <s key={k} style={{ "--k": k }} />)}</span>
              <i style={{ background: today.swatch[3] }}><b style={{ background: today.swatch[1] }} /><b style={{ background: today.swatch[2] }} /></i>
            </span>
            <span className="sk-name">Automatic{now === AUTO && <em> ✓</em>}</span>
            <span className="sk-blurb">Changes by itself with the seasons and festivals where you are. Today: {today.name}.</span>
          </button>
        </div>); })()}
      {/* 11 Dec 2026: the seasons and festivals are their own group under the usual looks. */}
      {[["Looks", SKINS.filter(x => !SEASONAL.has(x.id))], ["Seasons and festivals", SEASON_SKINS]].map(([label, list]) => <div key={label}>
      {label !== "Looks" && <h3 className="g-sub sk-group">{label}</h3>}
      <div className="sk-grid" role="radiogroup" aria-label={label}>
        {list.map(s => (
          <button key={s.id} type="button" role="radio" aria-checked={now === s.id} className={"sk-opt" + (now === s.id ? " on" : "")} onClick={() => pick(s.id)}>
            <span className={"sk-prev sk-prev-" + s.id} aria-hidden="true" style={{ background: s.swatch[0] }}>
              <span className="sk-fx">{Array.from({ length: 12 }, (_, k) => <s key={k} style={{ "--k": k }} />)}</span>
              <i style={{ background: s.swatch[3] }}><b style={{ background: s.swatch[1] }} /><b style={{ background: s.swatch[2] }} /></i>
            </span>
            <span className="sk-name">{s.name}{now === s.id && <em> ✓</em>}</span>
            <span className="sk-blurb">{s.blurb}</span>
          </button>
        ))}
      </div></div>)}
      <p className="msg" role="status">{msg}</p>
    </section>
  );
}
