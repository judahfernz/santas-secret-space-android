"use client";
import { syncLang } from "./Translator";
import BrandLogo from "./Logo";
import { StartMenu } from "./StartMenu";
import { useCallback, useEffect, useRef, useState } from "react";
import { JingleButton } from "./Jingle";
import WishDetail from "./WishDetail";
import { applySkin, currentSkin } from "@/lib/skins";
import { currentLang, setLangChoice, LANGS } from "@/lib/lang";

export async function api(path, { method, body } = {}) {
  const res = await fetch(path, {
    method: method || (body !== undefined ? "POST" : "GET"),
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

export function useSession() {
  const [session, setSession] = useState(null);
  const reload = useCallback(async () => {
    try {
      const s = await api("/api/session");
      // A look chosen on another device follows you here.
      if (s.skin && s.skin !== currentSkin()) applySkin(s.skin);
      // So does a language choice, and the server learns which language this phone uses.
      syncLang(s);
      setSession(s);
    } catch { setSession({ signedIn: false, error: true }); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return [session, reload];
}

export function Msg({ m }) {
  return <p className={"msg" + (m && m.err ? " err" : "")} role="status">{m ? m.text : ""}</p>;
}

export function fmtDate(iso, withTime = true) {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleString("en-IN", withTime ? { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" });
}
export function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso); if (isNaN(d)) return "";
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const initials = n => (n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "?";

// The site logo: the animated gift box. Without a name it's just the box (app-style tiles, small spots).
export function Logo({ size = 30, withName = false, className = "" }) {
  return <BrandLogo size={size} withName={withName} className={className} />;
}

// Signing out, your profile and settings live in the initials menu (UserMenu), on every page.
export function TopBar({ session, minimal }) {
  const signedIn = session && session.signedIn;
  return (
    <nav className="topbar">
      <a className="brand" href="/" aria-label="Santa’s Secret Space home"><Logo size={30} withName /></a>
      <div className="topnav">
        <JingleButton />
        {signedIn && !minimal && <a className="tn-wide" href="/go?find=1">My Secret Santa</a>}
        {signedIn && <a className="tn-wide" href="/groups">My groups</a>}
        <StartMenu signedIn={!!signedIn} session={signedIn ? session : null} />
        {session && !signedIn && <a href="/signin">Sign in</a>}
      </div>
    </nav>
  );
}

// Six code boxes over one real input, so paste and phone autofill work. Calls onComplete with the 6th digit.
export function CodeBoxes({ value, onChange, onComplete, disabled }) {
  const [focus, setFocus] = useState(true);
  return (
    <div className="codeboxes">
      <input id="code" className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus disabled={disabled}
        aria-label="6-digit code" value={value} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        onChange={e => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); onChange(v); if (v.length === 6 && onComplete) onComplete(v); }} />
      <div className="code-cells" aria-hidden="true">{Array.from({ length: 6 }, (_, i) =>
        <span key={i} className={(value[i] ? "f" : "") + (focus && i === Math.min(value.length, 5) ? " on" : "")}>{value[i] || ""}</span>)}</div>
    </div>
  );
}

// Email + 6-digit code. The email also has a one-tap link, but the code works inside the installed app too.
// `children` are extra fields shown above the email (e.g. your name); `onBeforeSend` can stop the send by returning false.
export function EmailVerify({ next = "/", title = "Sign in", intro, button = "Email me a code", onVerified, autoFocus, children, onBeforeSend, footer }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("login");
    if (q === "expired") setMsg({ text: "That link has expired or was already used. Ask for a new code below.", err: true });
    if (q === "error") setMsg({ text: "That didn’t work. Try again.", err: true });
  }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  async function send(e) {
    e && e.preventDefault();
    if (onBeforeSend && onBeforeSend() === false) return;
    setBusy(true); setMsg(null);
    try { await api("/api/auth/request", { body: { email, next, lang: currentLang() } }); setSent(true); setCode(""); setWait(30); }
    catch (err) { setMsg({ text: err.message, err: true }); }
    finally { setBusy(false); }
  }
  async function verify(e, v) {
    e && e.preventDefault();
    const c = v || code;
    if (c.length !== 6) return;
    setBusy(true); setMsg(null);
    try {
      await api("/api/auth/code", { body: { email, code: c } });
      if (onVerified) await onVerified(); else window.location.href = next;
    } catch (err) { setMsg({ text: err.message, err: true }); setCode(""); setBusy(false); }
  }
  if (sent) return (
    <form onSubmit={verify} className="verify">
      <h2 className="center">Check your inbox</h2>
      <p className="center muted">We sent a 6-digit code to <strong style={{ color: "var(--ink)" }}>{email}</strong></p>
      <CodeBoxes value={code} onChange={setCode} onComplete={v => verify(null, v)} disabled={busy} />
      <p className="hint center">{busy ? "Checking…" : "It checks itself after the 6th digit. Pasting works too."}</p>
      <button className="btn red wide" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Continue"}</button>
      <Msg m={msg} />
      <p className="hint center" style={{ marginTop: ".6rem" }}>
        {wait > 0 ? <span>No email? You can resend in {wait}s</span> : <>No email? Check spam, or <button type="button" className="linkbtn" disabled={busy} onClick={send}>send a new code</button></>}
        {" · "}<button type="button" className="linkbtn" onClick={() => { setSent(false); setMsg(null); }}>use a different email</button>
      </p>
      <p className="tipbox">Tip: open the email on this phone and tap its button. You’ll be signed in straight away.</p>
    </form>
  );
  return (
    <form onSubmit={send}>
      {title && <h2>{title}</h2>}
      {intro && <p className="muted">{intro}</p>}
      {children}
      <label className={children ? "" : "first"} htmlFor="signin-email">Your email</label>
      <input id="signin-email" type="email" autoComplete="email" required autoFocus={autoFocus && !children} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
      <button className="btn red wide" disabled={busy}>{busy ? "Sending…" : button}</button>
      <Msg m={msg} />
      {footer !== undefined ? footer : <p className="hint center">No password. We’ll email you a code to confirm it’s really you.</p>}
    </form>
  );
}
export const SignInForm = EmailVerify;


// "Add to home screen": a real install button on Android/desktop Chrome, instructions on iPhone.
export function InstallCard({ compact }) {
  const [prompt, setPrompt] = useState(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone) { setInstalled(true); return; }
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream);
    const h = e => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", h);
    const i = () => setDone(true);
    window.addEventListener("appinstalled", i);
    return () => { window.removeEventListener("beforeinstallprompt", h); window.removeEventListener("appinstalled", i); };
  }, []);
  if (installed || done) return null;
  if (!prompt && !ios) return null;
  return (
    <div className={"install" + (compact ? " compact" : "")}>
      <div className="install-icon" aria-hidden="true"><Logo /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Put Santa’s Secret Space on your home screen</b>
        {ios
          ? <p className="hint" style={{ margin: ".2rem 0 0" }}>In Safari, tap <span className="ios-share" aria-label="Share">⎋</span> Share, then <b>Add to Home Screen</b>.</p>
          : <p className="hint" style={{ margin: ".2rem 0 0" }}>Opens like an app. No app store needed.</p>}
      </div>
      {prompt && <button className="btn gold" onClick={async () => { prompt.prompt(); const r = await prompt.userChoice; if (r.outcome === "accepted") setDone(true); setPrompt(null); }}>Install</button>}
    </div>
  );
}

export function Stars({ value, onChange, size }) {
  if (!onChange) return (
    <span className="stars" aria-label={`Wants it ${value} out of 5`} title={`Wants it ${value}/5`}>
      {[1, 2, 3, 4, 5].map(n => <span key={n} className={n <= value ? "on" : ""} style={size ? { fontSize: size } : null}>★</span>)}
    </span>
  );
  return (
    <span className="stars" role="radiogroup" aria-label="How much do you want it?">
      {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} of 5`}
        className={n <= value ? "on" : ""} onClick={() => onChange(n)}>★</button>)}
    </span>
  );
}
export const PRIORITY_WORDS = { 1: "Nice to have", 2: "Would like", 3: "Really like", 4: "Would love", 5: "Top wish!" };

// Tapping a wish's picture or name opens it up (WishDetail): full notes, big picture, a button to the shop.
export function WishItem({ item, children, className = "" }) {
  const [open, setOpen] = useState(false);
  const show = () => setOpen(true);
  const detail = open && <WishDetail item={item} prioWord={PRIORITY_WORDS[item.priority] || ""} onClose={() => setOpen(false)} extra={children} />;
  const label = `See ${item.title || "this wish"}`;
  // "Surprise me": no product, just hints and a budget for whoever buys.
  if (item.surprise) return (
    <li className={["surprise", className].filter(Boolean).join(" ")}>
      <button type="button" className="wi-open thumb" aria-label={label} onClick={show}>✨</button>
      <div style={{ minWidth: 0 }}>
        <button type="button" className="wi-open t" onClick={show}>{item.title || "Surprise me"}</button>
        <div className="sp-tag">Happy to be surprised</div>
        {item.description && <div className="d"><b>Hints:</b> {item.description}</div>}
        {item.price && <div className="meta"><span className="price">Budget {item.price}</span></div>}
        {children}
      </div>
      {detail}
    </li>
  );
  return (
    <li className={[item.priority === 5 ? "top" : "", className].filter(Boolean).join(" ") || undefined}>
      <button type="button" className="wi-open thumb" aria-label={label} onClick={show}>{item.image ? <img src={item.image} alt="" referrerPolicy="no-referrer" loading="lazy" onError={e => { e.currentTarget.remove(); }} /> : "🎁"}</button>
      <div style={{ minWidth: 0 }}>
        <button type="button" className="wi-open t" onClick={show}>{item.title}</button>
        {item.description && <div className="d">{item.description}</div>}
        <div className="meta">
          {item.price && <span className="price">{item.price}</span>}
          <Stars value={item.priority} />
          <span className="prio-label">{PRIORITY_WORDS[item.priority]}</span>
          {item.id && <button type="button" className="wi-more" onClick={show}>{item.url ? "See it" : "Details"}</button>}
        </div>
        {children}
      </div>
      {detail}
    </li>
  );
}

const EMPTY = { url: "", title: "", description: "", image: "", price: "", priority: 3 };
const MY_OPS = {
  add: d => api("/api/wishlist", { body: d }),
  edit: d => api("/api/wishlist", { method: "PATCH", body: d }),
  remove: id => api("/api/wishlist", { method: "DELETE", body: { id } })
};

// `ops` swaps where wishes are saved (a child's or grandparent's list); `who` is their first name for the wording.
export function WishlistEditor({ items, onChange, ops = MY_OPS, who = "" }) {
  const [draft, setDraft] = useState(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function fetchLink(e) {
    e && e.preventDefault();
    const url = link.trim();
    if (!url) return;
    setBusy(true); setMsg(null);
    try {
      const p = await api("/api/wishlist/preview", { body: { url } });
      setDraft({ ...EMPTY, ...p, priority: 3 });
      if (p.partial) setMsg({ text: p.note || "Some details couldn’t be read from that page. Fill in anything missing below." });
    } catch (err) {
      setDraft({ ...EMPTY, url });
      setMsg({ text: err.message + " Fill in the details below.", err: true });
    } finally { setBusy(false); }
  }
  // Reads the link typed in the form and fills only the boxes still empty, so nothing typed by hand is lost.
  async function fillFromLink() {
    const url = (draft.url || "").trim();
    if (!url) return;
    setBusy(true); setMsg(null);
    try {
      const p = await api("/api/wishlist/preview", { body: { url } });
      setDraft(d => ({ ...d, url: p.url || d.url, title: d.title || p.title || "", price: d.price || p.price || "", image: d.image || p.image || "", description: d.description || p.description || "" }));
      if (p.partial) setMsg({ text: p.note || "Some details couldn’t be read from that page. Fill in anything missing." });
    } catch (err) { setMsg({ text: err.message + " You can still fill it in yourself.", err: true }); }
    finally { setBusy(false); }
  }
  async function save() {
    if (draft.url && !/^https?:\/\//i.test(draft.url.trim())) { setMsg({ text: "The link should start with https://", err: true }); return; }
    if (!draft.title.trim()) { setMsg({ text: "Give the gift a name.", err: true }); return; }
    setBusy(true);
    try {
      const r = draft.id ? await ops.edit(draft) : await ops.add(draft);
      onChange(r.items); setDraft(null); setLink(""); setMsg({ text: draft.id ? "Wish updated." : who ? `Added to ${who}’s wishlist! 🎄` : "Added to your wishlist! 🎄" });
    } catch (err) { setMsg({ text: err.message, err: true }); }
    finally { setBusy(false); }
  }
  const hasSurprise = items.some(i => i.surprise);
  async function remove(id) {
    try { const r = await ops.remove(id); onChange(r.items); }
    catch (err) { setMsg({ text: err.message, err: true }); }
  }

  return (
    <div id="wish-top">
      {!draft && <form onSubmit={fetchLink}>
        <label className="first" htmlFor="wish-link">{who ? `Paste a link to something ${who} would love` : "Paste a link to something you’d love"}</label>
        <div className="addrow">
          <input id="wish-link" type="url" inputMode="url" placeholder="https://www.amazon.in/…" value={link} onChange={e => setLink(e.target.value)} />
          <button className="btn red" disabled={busy || !link.trim()}>{busy ? "Fetching…" : "Fetch"}</button>
        </div>
        <p className="hint">We’ll pull in the name, picture and price. No link? <button type="button" className="linkbtn" onClick={() => { setDraft({ ...EMPTY }); setMsg(null); }}>Add it by hand</button></p>
        {!hasSurprise && <button type="button" className="sp-add" onClick={() => { setDraft({ ...EMPTY, title: "Surprise me", surprise: true }); setMsg(null); }}>
          <span aria-hidden="true">✨</span><span><b>Add a “Surprise me” wish</b><small>{who ? `${who} is happy with anything you pick. Add hints and a budget.` : "Happy with anything? Add hints and a budget instead of a product."}</small></span>
        </button>}
      </form>}

      {draft && draft.surprise && <div className="notice" style={{ background: "#fff", border: "2px dashed var(--gold)" }}>
        <ul className="wish"><WishItem item={{ ...draft, title: draft.title || "Surprise me" }} /></ul>
        <label htmlFor="w-title">Name</label>
        <input id="w-title" value={draft.title} maxLength={200} onChange={e => setDraft({ ...draft, title: e.target.value })} />
        <label htmlFor="w-desc">Hints for whoever buys</label>
        <textarea id="w-desc" value={draft.description} maxLength={300} placeholder={who ? "Things they love, sizes, what they already have" : "Things you love, your size, what you already have"} onChange={e => setDraft({ ...draft, description: e.target.value })} style={{ minHeight: "4rem" }} />
        <label htmlFor="w-price">Budget (optional)</label>
        <input id="w-price" value={draft.price} maxLength={40} placeholder="e.g. ₹1,000" onChange={e => setDraft({ ...draft, price: e.target.value })} />
        <div className="row" style={{ marginTop: "1rem" }}>
          <button className="btn red" disabled={busy} onClick={save}>{draft.id ? "Save wish" : "Add to wishlist"}</button>
          <button className="btn" type="button" onClick={() => { setDraft(null); setMsg(null); }}>Cancel</button>
        </div>
      </div>}

      {draft && !draft.surprise && <div className="notice" style={{ background: "#fff", border: "2px dashed var(--gold)" }}>
        <ul className="wish"><WishItem item={{ ...draft, title: draft.title || "Your gift" }} /></ul>
        <label htmlFor="w-title">Name</label>
        <input id="w-title" value={draft.title} maxLength={200} onChange={e => setDraft({ ...draft, title: e.target.value })} />
        <label htmlFor="w-url">Link to the gift (optional)</label>
        <input id="w-url" type="url" inputMode="url" placeholder="https://… a shop page, or anywhere it’s shown" value={draft.url || ""} maxLength={1000} onChange={e => setDraft({ ...draft, url: e.target.value })} />
        {/^https?:\/\/\S+\.\S+/i.test(draft.url || "") && <button type="button" className="btn sm" style={{ marginTop: ".45rem" }} disabled={busy} onClick={fillFromLink}>{busy ? "Reading the page…" : "Fill in the rest from this link"}</button>}
        <div className="grid2">
          <div><label htmlFor="w-price">Price</label><input id="w-price" value={draft.price} maxLength={40} placeholder="e.g. ₹1,499" onChange={e => setDraft({ ...draft, price: e.target.value })} /></div>
          <div><label>How much do you want it?</label><div className="row"><Stars value={draft.priority} onChange={v => setDraft({ ...draft, priority: v })} /><span className="prio-label">{PRIORITY_WORDS[draft.priority]}</span></div></div>
        </div>
        <label htmlFor="w-desc">Notes (size, colour, model)</label>
        <textarea id="w-desc" value={draft.description} maxLength={300} onChange={e => setDraft({ ...draft, description: e.target.value })} style={{ minHeight: "4rem" }} />
        <div className="row" style={{ marginTop: "1rem" }}>
          <button className="btn red" disabled={busy} onClick={save}>{draft.id ? "Save wish" : "Add to wishlist"}</button>
          <button className="btn" type="button" onClick={() => { setDraft(null); setMsg(null); }}>Cancel</button>
        </div>
      </div>}
      <Msg m={msg} />

      {items.length > 0 && <ul className="wish" style={{ marginTop: ".5rem" }}>
        {items.map(it => <WishItem key={it.id} item={it}>
          <div className="row" style={{ marginTop: ".4rem" }}>
            <button className="btn sm" data-close onClick={() => { setDraft({ ...it }); setMsg(null); document.getElementById("wish-top")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Edit</button>
            <Confirm ask="Remove it?" yes="Remove" onConfirm={() => remove(it.id)}>Remove</Confirm>
          </div>
        </WishItem>)}
      </ul>}
      {!items.length && !draft && <p className="hint">{who ? `${who}’s wishlist is empty. Add a few ideas so the family knows what to get.` : "Your wishlist is empty. Your Santa will thank you for a few ideas!"}</p>}
    </div>
  );
}

export const PRESETS = ["Books", "Coffee", "Tea", "Chocolate", "Cooking", "Gaming", "Music", "Tech gadgets", "Fitness", "Plants", "Art & craft", "Fashion", "Skincare", "Travel", "Board games", "Cricket", "Movies", "Home decor"];

export function InterestPicker({ value, onChange }) {
  const [custom, setCustom] = useState("");
  const all = [...new Set([...PRESETS, ...value])];
  const toggle = t => onChange(value.includes(t) ? value.filter(x => x !== t) : [...value, t]);
  const add = () => { const v = custom.trim(); if (v && !value.includes(v)) onChange([...value, v]); setCustom(""); };
  return (
    <>
      <div className="toggles">{all.map(t => <button type="button" key={t} aria-pressed={value.includes(t)} onClick={() => toggle(t)}>{t}</button>)}</div>
      <div className="addrow">
        <input aria-label="Add your own interest" placeholder="Add your own, e.g. Bollywood" maxLength={40} value={custom}
          onChange={e => setCustom(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="btn" onClick={add}>Add</button>
      </div>
    </>
  );
}

// An in-page "are you sure?" instead of the browser's pop-up. The first tap asks; the second does it.
export function Confirm({ children, ask, yes = "Yes", onConfirm, className = "btn sm", disabled, danger }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!open) return <button type="button" className={className} disabled={disabled} onClick={() => setOpen(true)}>{children}</button>;
  return (
    <span className="confirm" role="group" aria-label={ask}>
      <span className="confirm-q">{ask}</span>
      <button type="button" className={"btn sm " + (danger === false ? "" : "red")} disabled={busy} autoFocus
        onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); setOpen(false); } }}>{busy ? "…" : yes}</button>
      <button type="button" className="btn sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
    </span>
  );
}

const SP = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
export const Ico = {
  home: <svg viewBox="0 0 24 24" {...SP}><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></svg>,
  gift: <svg viewBox="0 0 24 24" {...SP}><rect x="3" y="9" width="18" height="12" rx="1.5" /><path d="M3 13h18M12 9v12M12 9c-2-5-7-4-5 0M12 9c2-5 7-4 5 0" /></svg>,
  chat: <svg viewBox="0 0 24 24" {...SP}><path d="M4 5h16v11H9l-5 4z" /></svg>,
  me: <svg viewBox="0 0 24 24" {...SP}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>,
  cal: <svg viewBox="0 0 24 24" {...SP}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>,
  check: <svg viewBox="0 0 24 24" {...SP}><path d="M5 12l5 5 9-10" /></svg>,
  chev: <svg viewBox="0 0 24 24" {...SP}><path d="M9 6l6 6-6 6" /></svg>,
  more: <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
};

export function Confetti({ show }) {
  if (!show) return null;
  const colors = ["#C0283C", "#E3B95A", "#2E8A64", "#FFFBF3"];
  return <div className="confetti" aria-hidden="true">{Array.from({ length: 70 }, (_, i) =>
    <i key={i} style={{ left: `${(i * 13.7) % 100}%`, background: colors[i % 4], animationDelay: `${(i % 10) * 0.08}s`, animationDuration: `${2 + (i % 5) * 0.35}s` }} />)}</div>;
}

export function Footer() {
  return <footer className="footer"><p className="footer-logo"><Logo size={28} withName /></p><p>Made with tinsel and a little elf magic ✨</p><p><a href="/">Home</a> · <a href="/go?find=1">Find my Secret Santa</a> · <a href="/organizer/santas?new=1">Start a Secret Santa</a> · <a href="/blog">Guides and ideas</a></p><FooterLang /></footer>;
}
// The language list at the foot of every page, for visitors whose phone is in another language. Each name in its own language.
function FooterLang() {
  const [lang, setLang] = useState(null);
  useEffect(() => { setLang(currentLang()); }, []);
  if (!lang) return null;
  const go = l => { if (l === lang) return; setLangChoice(l); fetch("/api/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice: l }) }).catch(() => {}).finally(() => window.location.reload()); };
  return <p className="footer-lang notranslate">{LANGS.map((x, i) => <span key={x.id} lang={x.id}>{i > 0 && " · "}{x.id === lang ? <b>{x.native}</b> : <button type="button" className="linkbtn" style={{ padding: 0, color: "inherit" }} onClick={() => go(x.id)}>{x.native}</button>}</span>)}</p>;
}
