"use client";
// One game's public page (/games/<slug>, 13 Dec 2026): a big poster, quick facts, how it plays as picture steps
// that turn over as you scroll, a toy or the animated walk-through, two questions, and a way to play it.
import { TopBar, useSession, Footer } from "../components/ui";
import Scene from "../components/Scene";
import Explainer from "../g/games/Explainer";
import SlotDemo from "../components/landing/SlotDemo";
import { HousieToy, SketchToy } from "../components/landing/GameToys";
import { GAME_PAGES } from "@/lib/gamepages";
import "./games.css";
import "../components/landing/games-show.css";

const KIND = { live: "Live game for parties and get-togethers", daily: "Daily game for the family group" };

export function GameCard({ g }) {
  return (
    <a className="gx-card" href={`/games/${g.slug}`} style={{ "--c": g.color }} data-track="game-card">
      <span className="gx-icon" aria-hidden="true">{g.icon}</span>
      <b>{g.name}</b>
      <small>{g.alt || (g.kind === "daily" ? "Daily game" : "Live game")}</small>
    </a>
  );
}

export function GamesIndex() {
  const [session] = useSession();
  const live = GAME_PAGES.filter(g => g.kind === "live"), daily = GAME_PAGES.filter(g => g.kind === "daily");
  return (
    <>
      <TopBar session={session} />
      <Scene compact><h1>Family games</h1><p className="lede">Party games with the whole room, and a little puzzle every day.</p></Scene>
      <main className="page wide gx-page">
        <h2 className="section-title">For parties and get-togethers</h2>
        <p className="section-sub">Everyone plays on their own phone. Put it on the TV if you like.</p>
        <div className="gx-grid">{live.map(g => <GameCard key={g.slug} g={g} />)}</div>
        <h2 className="section-title">A little game every day</h2>
        <p className="section-sub">The same puzzle for the whole family, a leaderboard and a streak to keep.</p>
        <div className="gx-grid">{daily.map(g => <GameCard key={g.slug} g={g} />)}</div>
        <p className="center gx-cta"><a className="btn gold" href="/groups?new=1" data-track="games-start-group">Start a family group to play</a></p>
      </main>
      <Footer />
    </>
  );
}

export default function GameView({ slug }) {
  const [session] = useSession();
  const g = GAME_PAGES.find(x => x.slug === slug);
  const others = GAME_PAGES.filter(x => x.slug !== slug && x.kind === g.kind).slice(0, 4);
  return (
    <>
      <TopBar session={session} />
      <main className="page wide gx-page gx-one" style={{ "--c": g.color }}>
        <a className="gx-back" href="/games">All games</a>
        <header className="gx-hero">
          <div className="gx-poster" aria-hidden="true"><span>{g.icon}</span><i /><i /><i /></div>
          <div>
            <small className="gx-kind">{KIND[g.kind]}</small>
            <h1>{g.name}</h1>
            {g.alt && <p className="gx-alt">{g.alt}</p>}
            <p className="gx-line">{g.line}</p>
            <ul className="gx-facts">{g.facts.map(([i, t]) => <li key={t}><span aria-hidden="true">{i}</span>{t}</li>)}</ul>
            <a className="btn gold" href={session && session.signedIn ? "/groups" : "/groups?new=1"} data-track="game-play">Play it with your family</a>
          </div>
        </header>

        {(g.toy || g.explainer) && <section className="gx-try">
          <h2>{g.toy ? "Have a go" : "See it in 30 seconds"}</h2>
          {g.toy === "slot" && <SlotDemo />}
          {g.toy === "housie" && <HousieToy />}
          {g.toy === "sketch" && <SketchToy />}
          {g.explainer && <div className="gx-ex"><Explainer type={g.explainer} name={g.name} /></div>}
        </section>}

        <section className="gx-how">
          <h2>How it plays</h2>
          <ol className="gx-steps">{g.steps.map(([icon, t], i) => <li key={i} style={{ "--i": i }}><span className="gx-step-icon" aria-hidden="true">{icon}</span><p>{t}</p></li>)}</ol>
        </section>

        <section className="gx-faq faq">
          {g.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>

        <section className="gx-more">
          <h2>More {g.kind === "daily" ? "daily games" : "party games"}</h2>
          <div className="gx-grid">{others.map(x => <GameCard key={x.slug} g={x} />)}</div>
          <p className="center"><a className="btn ghost-light" href="/games">All games</a></p>
        </section>
      </main>
      <Footer />
    </>
  );
}
