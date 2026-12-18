"use client";
import { useEffect, useState } from "react";
import Scene from "./components/Scene";
import HowItWorks from "./components/HowItWorks";
import InstallGuide from "./components/InstallGuide";
import { TopBar, useSession, Footer, EmailVerify, api } from "./components/ui";
import { FAQ } from "@/lib/faq";
import Countdown from "./components/landing/Countdown";
import SnowGlobe from "./components/landing/SnowGlobe";
import Pulse from "./components/landing/Pulse";
import MoreThan from "./components/landing/MoreThan";
import SnowPile from "./components/landing/SnowPile";
import Steps from "./components/landing/Steps";
import Fireplace from "./components/landing/Fireplace";
import "./home-me.css";
import "./landing-fx.css";

const I = {
  draw: <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#FBE3DF" /><path d="M15 33c0-7 5-12 12-12s12 5 12 12" fill="#C0283C" /><rect x="13" y="32" width="28" height="9" rx="3" fill="#9A1F30" /><path d="M21 21l3-7h6l3 7" fill="#E3B95A" /><circle cx="27" cy="12" r="3" fill="#E3B95A" /></svg>,
  list: <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#E3EFE8" /><rect x="15" y="11" width="24" height="32" rx="4" fill="#fff" stroke="#1F5A44" strokeWidth="2.5" /><path d="M20 20h14M20 27h14M20 34h8" stroke="#1F5A44" strokeWidth="2.5" strokeLinecap="round" /><path d="M37 33l2 4 4.5.6-3.3 3 .8 4.4-4-2.1-4 2.1.8-4.4-3.3-3 4.5-.6z" fill="#E3B95A" /></svg>,
  elf: <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#FFF1D2" /><path d="M14 24c4-12 22-12 26 0l6-4-4 9H12l-4-9z" fill="#2E8A64" /><circle cx="27" cy="31" r="9" fill="#F3C9A5" /><circle cx="24" cy="30" r="1.4" fill="#1C2B25" /><circle cx="30" cy="30" r="1.4" fill="#1C2B25" /><path d="M24 34c2 2 4 2 6 0" stroke="#C0283C" strokeWidth="1.6" fill="none" strokeLinecap="round" /><circle cx="40" cy="14" r="3.5" fill="#E3B95A" /></svg>,
  group: <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#E3EFE8" /><path d="M10 26l17-13 17 13v16H10z" fill="#1F5A44" /><path d="M6 27l21-17 21 17" stroke="#C0283C" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="21" cy="31" r="3.5" fill="#E3B95A" /><circle cx="33" cy="31" r="3.5" fill="#E3B95A" /><path d="M15 42c1-5 3-7 6-7s5 2 6 7M27 42c1-5 3-7 6-7s5 2 6 7" fill="#FFFBF3" /></svg>,
  cake: <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#FBE3DF" /><rect x="13" y="27" width="28" height="14" rx="3" fill="#C0283C" /><path d="M13 31c4 3 7 3 9.5 0s5-3 9.5 0 5 3 9 0" stroke="#FFFBF3" strokeWidth="2.5" fill="none" /><rect x="20" y="19" width="3" height="8" fill="#E3B95A" /><rect x="31" y="19" width="3" height="8" fill="#E3B95A" /><path d="M21.5 13c2 2 2 4 0 5-2-1-2-3 0-5zM32.5 13c2 2 2 4 0 5-2-1-2-3 0-5z" fill="#E3B95A" /></svg>,
  chat: <svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="#FBE3DF" /><path d="M11 16h22a4 4 0 014 4v10a4 4 0 01-4 4H20l-6 5v-5h-3a4 4 0 01-4-4V20a4 4 0 014-4z" fill="#C0283C" /><path d="M24 26h20a3 3 0 013 3v8a3 3 0 01-3 3h-2v4l-5-4H24a3 3 0 01-3-3v-8a3 3 0 013-3z" fill="#1F5A44" /><circle cx="16" cy="25" r="1.6" fill="#fff" /><circle cx="22" cy="25" r="1.6" fill="#fff" /><circle cx="28" cy="25" r="1.6" fill="#fff" /></svg>
};

function FindMine() {
  return (
    <div className="find-card" id="find">
      <EmailVerify next="/go?find=1" title="Got an invite?" intro="Lost the link? Enter the email you joined with and we’ll take you to your Secret Santa."
        button="Find my Secret Santa" footer={null} />
    </div>
  );
}


// The questions, four at a time (13 Dec 2026): short to scan, the rest one tap away.
function Questions() {
  const [all, setAll] = useState(false);
  const list = all ? FAQ : FAQ.slice(0, 4);
  return (
    <div className="hq">
      <div className="faq hq-list">{list.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      {!all && FAQ.length > 4 && <p className="center"><button type="button" className="btn ghost-light sm" onClick={() => setAll(true)}>{FAQ.length - 4} more questions</button></p>}
    </div>
  );
}

export default function Home({ posts = [] }) {
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  const start = "/organizer/santas?new=1";

  return (
    <>
      <TopBar session={session} />
      {/* 13 Dec 2026: the home page is the same for everyone, signed in or not. Your groups and Secret Santas live under the profile menu. */}
      <div className="landing"><Scene>
        <div className="sg-hero">
          <div className="hero-copy">
            <h1>Secret Santa, sorted.</h1>
            <p className="lede">Put your family in a snow globe. Name it, add everyone and give it a shake to see the tags fall. When it feels right, make it real in one step, and everyone gets their own invite.</p>
            <Countdown />
          </div>
          <SnowGlobe signedIn={!!signedIn} />
        </div>
      </Scene></div>

      <main className="page wide">
        <Pulse />
        <MoreThan />
        <section className="see-it" id="see-it">
          <h2 className="section-title">See the whole thing in 40 seconds</h2>
          <p className="section-sub">From the first link in the family chat to everyone opening their tag.</p>
          <div className="see-it-demo"><HowItWorks /></div>
        </section>
        <h2 className="section-title" id="features">Everything your Secret Santa needs</h2>
        <p className="section-sub">No more names in a hat, lost lists or “what do I get them?” panic.</p>
        <div className="features three">
          <article className="feature featured">{I.draw}<h3>A fair, truly secret draw</h3><p>Names are drawn at random and nobody gets themselves. Keep couples apart, and nobody gets the same person as last year. Even the organizer can’t peek.</p></article>
          <article className="feature">{I.list}<h3>Wishlists that fill themselves</h3><p>Paste a link from Amazon, Myntra or anywhere. The name, picture and price pop in, and five stars marks the top wish.</p></article>
          <article className="feature">{I.chat}<h3>Secret Santa Chat</h3><p>Ask your person about sizes or favourite colours. They can reply, but they’ll never know it’s you.</p></article>
          <article className="feature">{I.elf}<h3>Gift ideas from Santa’s elf</h3><p>Pick a budget and the kind of gift. The elf suggests five ideas each, with prices and a link to buy, based on what your person shared.</p></article>
          <article className="feature">{I.group}<h3>Your family, every year</h3><p>Make a family, office or friends group once. Start next year’s Secret Santa with one tap, and everyone gets an “Are you in?” email.</p></article>
          <article className="feature">{I.cake}<h3>Birthdays and a family tree</h3><p>Everyone adds their birthday and the group gets a nudge two weeks before. Family groups build their family tree together.</p></article>
        </div>
        <p className="also">Also: gentle email nudges, a countdown to the exchange, and it installs from your browser like an app. No app store needed.</p>
        <p className="center start-yours"><a className="btn gold" href="#globe" data-track="mid-start">Start yours in the snow globe</a></p>

        <h2 className="section-title" id="how">Run one in three steps</h2>
        <p className="section-sub">Set it up in two minutes. Everyone else just taps your link.</p>
        <Steps />
        <p className="center start-yours"><a className="btn gold" href="#globe" data-track="steps-start">Start yours</a></p>
        {!signedIn && <div className="find-wrap"><FindMine /></div>}

        <h2 className="section-title">Questions</h2>
        <Questions />

        {posts.length > 0 && <section className="hg" id="guides" aria-labelledby="hg-title">
          <div className="hg-head"><h2 id="hg-title">Guides and ideas</h2><a href="/blog" data-track="home-guides-all">All guides</a></div>
          <ul className="hg-row">{posts.map(p => <li key={p.slug}><a href={`/blog/${p.slug}`} data-track="home-guide"><span aria-hidden="true">{p.emoji}</span><b>{p.title}</b><i>Read</i></a></li>)}</ul>
        </section>}

        <Fireplace>
          <section className="cta-band">
            <h2>Ready to spread some cheer?</h2>
            <p>Your family group chat is waiting for that link.</p>
            <a className="btn gold" href="#globe" data-track="footer-start" data-burst>Start yours in the snow globe</a>
          </section>
        </Fireplace>

        <InstallGuide />
      </main>
      <Footer />
      <SnowPile />
    </>
  );
}
