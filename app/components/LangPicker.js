"use client";
import { useEffect, useState } from "react";
import { langChoice, phoneLang, setLangChoice, currentLang, LANGS, nativeName } from "@/lib/lang";

// Language: follow the phone (default) or one of the site's languages (lib/lang.js). Saved on this device straight away and,
// when signed in, to the account so emails, notifications and other devices follow.
// The labels are written in each language on purpose, so anyone can find their own.
const OPTS = [["auto", "Automatic"], ...LANGS.map(l => [l.id, l.native])];
const autoName = () => nativeName(phoneLang());

async function save(body) {
  const r = await fetch("/api/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Couldn’t save. Try again.");
  return d;
}

export default function LangPicker({ signedIn = true, compact = false }) {
  const [now, setNow] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { setNow(langChoice()); }, []);
  async function pick(c) {
    // Automatic tapped again while the page isn't in the phone's language (a leftover hint): put it right.
    if (c === now && !(c === "auto" && currentLang() !== phoneLang())) return;
    setBusy(true); setMsg("");
    const before = currentLang();
    setLangChoice(c); setNow(c);
    if (signedIn) { try { await save({ choice: c, detected: phoneLang() }); } catch (e) { setMsg(e.message); } }
    const after = c === "auto" ? phoneLang() : c;
    if (after !== before) window.location.reload(); else setBusy(false);
  }
  if (compact) {
    const name = now === "auto" ? <>Automatic <span className="notranslate">({autoName()})</span></> : <span className="notranslate">{nativeName(now)}</span>;
    return (
      <section className="card skin-row lang-row">
        <span className="sk-dots" aria-hidden="true" style={{ fontSize: "1.3rem", width: 34, textAlign: "center" }}>🌐</span>
        <span className="g-t"><b>Language: {name}</b><small>Change the language of the site and your emails</small></span>
        <a className="btn sm" href="/profile#language">Change</a>
      </section>
    );
  }
  return (
    <section className="card lang-pick" id="language">
      <h2>Language <span className="notranslate" aria-hidden="true" style={{ fontWeight: 400, opacity: .7 }}>· 🌐</span></h2>
      <p className="hint" style={{ marginTop: 0 }}>For the whole site, your emails and phone notifications. Automatic follows your phone’s language.</p>
      <div className="seg lang-grid" role="radiogroup" aria-label="Language">
        {OPTS.map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={now === k} aria-pressed={now === k} disabled={busy} onClick={() => pick(k)} lang={k === "auto" ? undefined : k}>
            <span className={k === "auto" ? "" : "notranslate"}>{label}</span>
            {k === "auto" && <small className="notranslate" style={{ display: "block", fontWeight: 400, opacity: .75 }}>{autoName()}</small>}
          </button>
        ))}
      </div>
      <p className="msg" role="status">{busy ? "…" : msg}</p>
    </section>
  );
}

// For group admins (shown on the group's Me tab): which language the question of the day and the games use.
export function GroupLang({ slug }) {
  const [g, setG] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch(`/api/lang?group=${encodeURIComponent(slug)}`).then(r => r.json()).then(d => setG(d.group || null)).catch(() => {});
  }, [slug]);
  if (!g) return null;
  const name = l => nativeName(l);
  async function pick(c) {
    setBusy(true); setMsg("");
    try { const d = await save({ group: slug, groupLang: c }); setG({ ...g, ...d.group }); setMsg("Saved."); }
    catch (e) { setMsg(e.message); }
    finally { setBusy(false); }
  }
  return (
    <section className="card lang-pick">
      <h2 style={{ margin: 0 }}>Group language</h2>
      <p className="hint" style={{ margin: ".3rem 0 .6rem" }}>The question of the day, trivia and word games use this language for everyone in the group. Automatic uses the language most members use (now: <span className="notranslate">{name(g.lang)}</span>). Everyone still sees the rest of the site in their own language.</p>
      {g.canEdit ? <div className="seg lang-grid" role="radiogroup" aria-label="Group language">
        {OPTS.map(([k, en]) => <button key={k} type="button" role="radio" aria-checked={g.choice === k} aria-pressed={g.choice === k} disabled={busy} onClick={() => pick(k)}><span className={k === "auto" ? "" : "notranslate"}>{en}</span></button>)}
      </div> : <p style={{ margin: 0 }}><b className="notranslate">{name(g.lang)}</b> <span className="muted">· Only group admins can change it.</span></p>}
      <p className="msg" role="status">{msg}</p>
    </section>
  );
}
