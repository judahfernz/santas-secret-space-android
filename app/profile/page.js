"use client";
import { useEffect, useState } from "react";
import Scene from "../components/Scene";
import { TopBar, useSession, SignInForm, WishlistEditor, Footer } from "../components/ui";
import { ProfileForm, Notifications, Fold, OrganizerLink } from "../components/Profile";
import { YourSpaces } from "../components/StartMenu";
import AddToHome from "../components/AddToHome";
import WishBuilder from "../components/WishBuilder";
import SkinPicker from "../components/SkinPicker";
import LangPicker from "../components/LangPicker";
import "./you.css";

// Your profile and settings, reachable from the initials button on every page.
// Sections have their own links (#about, #wishlist, #updates, #look, #language, #spaces); #country jumps to the country picker.
const SECTIONS = [["about", "About you"], ["wishlist", "Wishlist"], ["updates", "Updates"], ["look", "Look"], ["language", "Language"], ["spaces", "Your spaces"]];

export default function ProfilePage() {
  const [session] = useSession();
  const [items, setItems] = useState([]);
  useEffect(() => { if (session && session.signedIn) setItems(session.wishlist || []); }, [session]);
  // Sections load after the session, so jump to the one in the link once they're on the page.
  useEffect(() => {
    if (!session || !session.signedIn) return;
    const h = window.location.hash.slice(1);
    if (SECTIONS.some(([k]) => k === h)) setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: "start" }), 150);
  }, [session]);
  const name = session && session.profile && session.profile.name;
  async function signOut() { await fetch("/api/auth/logout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {}); window.location.href = "/"; }
  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact>
        <h1>{name ? `Hi, ${name.split(/\s+/)[0]}` : "You"}</h1>
        <p className="lede">Your details, wishlist and settings, the same in every Secret Santa and group you’re in.</p>
      </Scene>
      <main className="page you">
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Warming up the sleigh…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped"><SignInForm next="/profile" title="Sign in to see your profile" autoFocus /></section>}
        {session && session.signedIn && <>
          <nav className="you-jump" aria-label="On this page">{SECTIONS.map(([k, l]) => <a key={k} href={`#${k}`}>{l}</a>)}</nav>
          <div id="about" className="you-sec"><ProfileForm profile={session.profile} /></div>
          <section id="wishlist" className="card wrapped you-sec">
            <h2>Your wishlist</h2>
            <p className="hint" style={{ marginTop: 0 }}>Your Secret Santa sees this list, and gets a nudge whenever you change it.</p>
            <WishBuilder empty={items.length < 2} onAdded={setItems} />
            <WishlistEditor items={items} onChange={setItems} />
          </section>
          <div id="updates" className="you-sec"><Notifications initial={session.notify} /></div>
          <div className="you-sec"><SkinPicker /></div>
          <div className="you-sec"><LangPicker /></div>
          {session.isOrganizer && <OrganizerLink />}
          <AddToHome />
          <div className="you-sec"><Fold id="spaces" title="Your spaces" sub="Your Secret Santas and groups"><YourSpaces /></Fold></div>
          <p className="me-foot"><span style={{ color: "var(--frost)" }}>Signed in as {session.email}</span><button onClick={signOut}>Sign out</button></p>
        </>}
      </main>
      <Footer />
    </>
  );
}
