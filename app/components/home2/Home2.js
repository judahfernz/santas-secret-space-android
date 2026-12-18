"use client";
// The landing page, rebuilt from scratch (13 Dec 2026, night): one winter night in five scenes.
// 1 the village under the stars with the snow globe (try it with your family's names) · 2 three frames, how it works
// · 3 the promise: nobody can peek · 4 the lit windows: everything that happens after December · 5 game night with
// the slot machine · then the fireplace and the last call. Few words, big pictures, one idea per scene.
import { useEffect, useRef, useState } from "react";
import { TopBar, useSession, Footer, EmailVerify } from "../ui";
import { FAQ } from "@/lib/faq";
import { GAME_PAGES } from "@/lib/gamepages";
import SnowGlobe from "../landing/SnowGlobe";
import SlotDemo from "../landing/SlotDemo";
import Countdown from "../landing/Countdown";
import Fireplace from "../landing/Fireplace";
import SnowPile from "../landing/SnowPile";
import LiveClip from "./LiveClip";
import InstallGuide from "../InstallGuide";
import PostCover from "../PostCover";
import "../landing/games-show.css";
import "../../landing-fx.css";
import "./home2.css";
import "./read.css";

// Adds "in" to anything with data-reveal once it scrolls into view.
function useReveal(root) {
  useEffect(() => {
    const el = root.current; if (!el) return;
    const items = el.querySelectorAll("[data-reveal]");
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { items.forEach(i => i.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.2 });
    items.forEach(i => io.observe(i));
    return () => io.disconnect();
  }, [root]);
}

const FRAMES = [
  ["/art/step-hat.webp", "Create it", "Name it, set a budget and the day you swap gifts."],
  ["/art/step-tag.webp", "Share one link", "Drop it in the family chat. Everyone joins with their name and email."],
  ["/art/step-open.webp", "Draw names", "Each person opens their own tag, and only theirs."]
];
const WINDOWS = [
  ["/art/star.webp", "A puzzle every day", "Trivia, a festive word, mini Sudoku. Same puzzle for everyone, one family leaderboard.", "/games/daily-trivia"],
  ["/art/bells.webp", "Party games, live", "Housie with the cage built in, Sketch & Guess, a pass-the-phone quiz.", "/games/housie"],
  ["/art/bauble.webp", "The Daily Spin", "One pull a day for everyone, a lucky winner every evening.", "/games/daily-spin"],
  ["/art/tree.webp", "Birthdays and the family tree", "A nudge two weeks before each birthday, and a tree you build together.", "/groups?new=1"],
  ["/art/gift.webp", "Wishlists and the elf", "Paste any shop link; picture and price pop in. The elf suggests the rest.", "#globe"]
];

function Questions() {
  const [all, setAll] = useState(false);
  const list = all ? FAQ : FAQ.slice(0, 4);
  return (
    <div className="n-faq">
      {list.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      {!all && FAQ.length > 4 && <button type="button" className="n-more" onClick={() => setAll(true)}>{FAQ.length - 4} more questions</button>}
    </div>
  );
}

export default function Home2({ posts = [], lists = [] }) {
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  const root = useRef(null);
  useReveal(root);
  return (
    <div className="n" ref={root}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&display=swap" precedence="default" />
      <TopBar session={session} />

      {/* 1 · the village under the stars */}
      <section className="n-hero">
        <picture className="n-sky" aria-hidden="true">
          <source media="(max-width: 700px)" srcSet="/art/night-tall.webp" />
          <img src="/art/night-wide.webp" alt="" fetchPriority="high" />
        </picture>
        <div className="n-hero-in">
          <h1 className="n-h1"><span>Who will you be</span> <span>Santa for?</span></h1>
          <p className="n-lede">Put your family in the snow globe and give it a shake. Everyone gets a secret name, and nobody can peek, not even the organizer.</p>
          <div className="n-count"><Countdown /></div>
          <div className="n-globe sg-hero"><SnowGlobe signedIn={!!signedIn} /></div>
          {!signedIn && <p className="n-invite"><a href="#find">Got an invite? Find your Secret Santa</a></p>}
        </div>
      </section>

      {/* 2 · three frames */}
      <section className="n-frames">
        <h2 className="n-h2" data-reveal>Three taps. One secret.</h2>
        <ol>
          {FRAMES.map(([img, t, p], i) => <li key={t} data-reveal style={{ "--i": i }}>
            <span className="n-frame"><img src={img} alt="" width="640" height="480" loading="lazy" /><LiveClip src={img.replace(".webp", ".mp4")} /></span>
            <span className="n-num" aria-hidden="true">{i + 1}</span>
            <b>{t}</b><p>{p}</p>
          </li>)}
        </ol>
      </section>

      {/* 3 · the promise */}
      <section className="n-promise" data-reveal>
        <div className="n-seal" aria-hidden="true"><img src="/art/tag.webp" alt="" width="240" height="414" loading="lazy" /><i /></div>
        <div>
          <h2 className="n-h2">Nobody can peek.<br />Not even the organizer.</h2>
          <ul className="n-vows">
            <li><b>Fair</b> A random draw; nobody gets themselves.</li>
            <li><b>Kind</b> Couples kept apart, no repeats from last year.</li>
            <li><b>Secret</b> Ask your person anything in an anonymous chat.</li>
          </ul>
        </div>
      </section>

      {/* 4 · the lit windows */}
      <section className="n-windows">
        <h2 className="n-h2" data-reveal>After December, the lights stay on.</h2>
        <p className="n-sub" data-reveal>Your family's space for the whole year.</p>
        <ul>
          {WINDOWS.map(([img, t, p, href], i) => <li key={t} data-reveal style={{ "--i": i }}>
            <a href={href} className="n-win">
              <span className="n-pane" aria-hidden="true"><img src={img} alt="" width="200" height="200" loading="lazy" /><LiveClip src={img.replace("/art/", "/art/win-").replace(".webp", ".mp4")} /></span>
              <b>{t}</b><span className="n-win-p">{p}</span>
            </a>
          </li>)}
        </ul>
      </section>

      {/* 5 · game night */}
      <section className="n-games">
        <div className="n-games-copy" data-reveal>
          <h2 className="n-h2">Game night,<br />any night.</h2>
          <p className="n-sub left">Everyone plays on their own phone, or put it on the TV. Pull the lever to try the Daily Spin.</p>
          <ul className="n-tickets">{GAME_PAGES.map(g => <li key={g.slug}><a href={`/games/${g.slug}`} style={{ "--c": g.color }}><span aria-hidden="true">{g.icon}</span>{g.name}</a></li>)}</ul>
        </div>
        <div className="n-slot" data-reveal><SlotDemo /></div>
      </section>

      {/* 6 · reading by the fire (16 Dec 2026): every gift list from the reels, and the newest guides from the blog */}
      {(lists.length > 0 || posts.length > 0) && <section className="n-read" id="gift-lists">
        {lists.length > 0 && <>
          <h2 className="n-h2" data-reveal>Gift ideas from our reels</h2>
          <p className="n-sub" data-reveal>Five unusual picks in every list, with real prices and a link for each.</p>
          <ul className="n-reels">{lists.map((l, i) => <li key={l.slug} data-reveal style={{ "--i": Math.min(i, 4) }}>
            <a href={`/gifts/${l.slug}`} data-track={`n-list:${l.slug}`}>
              <span className="n-poster"><img src={l.poster} alt="" loading="lazy" width="270" height="480" /><span className="n-play" aria-hidden="true">▶</span></span>
              <b>{l.short}</b>
            </a>
          </li>)}</ul>
          <p className="n-read-more" data-reveal><a className="btn gold" href="/gifts" data-track="n-all-lists">See every gift list</a></p>
        </>}
        {posts.length > 0 && <div className="n-guides">
          <h2 className="n-h2 small" data-reveal>Fresh from the blog</h2>
          <ul>{posts.map((p, i) => <li key={p.slug} data-reveal style={{ "--i": i }}>
            <a href={`/blog/${p.slug}`} data-track={`n-post:${p.slug}`}>
              <PostCover slug={p.slug} emoji={p.emoji} tags={p.tags} />
              <span className="n-guide-in"><b>{p.title}</b>{p.description && <span className="n-guide-p">{p.description}</span>}{p.minutes ? <small>{p.minutes} min read</small> : null}</span>
            </a>
          </li>)}</ul>
          <p className="n-read-more" data-reveal><a href="/blog" className="n-link" data-track="n-blog">Read all the guides</a></p>
        </div>}
      </section>}

      {/* the last call */}
      <Fireplace>
        <section className="cta-band n-last">
          <h2>Your family chat is waiting for one link.</h2>
          <a className="btn gold" href="#globe" data-track="n-final-start" data-burst>Start your Secret Santa</a>
        </section>
      </Fireplace>

      <section className="n-tail">
        <h2 className="n-h2 small">Questions</h2>
        <Questions />
        {!signedIn && <div className="n-find" id="find"><EmailVerify next="/go?find=1" title="Got an invite?" intro="Lost the link? Enter the email you joined with and we'll take you to your Secret Santa." button="Find my Secret Santa" footer={null} /></div>}
        <InstallGuide />
      </section>
      <Footer />
      <SnowPile />
    </div>
  );
}
