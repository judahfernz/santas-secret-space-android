"use client";
// "More than Secret Santa" (13 Dec 2026): everything the site does for a family all year, as one bento board,
// then a row of every game linking to its own page (/games/<slug>). The Daily Spin tile is a real practice pull.
import SlotDemo from "./SlotDemo";
import { GAME_PAGES } from "@/lib/gamepages";
import "./games-show.css";

const chip = slug => { const g = GAME_PAGES.find(x => x.slug === slug); return <a key={slug} className="mt-chip" href={`/games/${slug}`}><span aria-hidden="true">{g.icon}</span>{g.name}</a>; };

export default function MoreThan() {
  return (
    <section className="mt" id="more" aria-labelledby="mt-title">
      <h2 id="mt-title" className="mt-title">Not just Secret Santa.<br /><span>Your family's place, all year.</span></h2>
      <div className="mt-board">
        <article className="mt-tile mt-santa">
          <span className="mt-big" aria-hidden="true">🎁</span>
          <h3>Secret Santa</h3>
          <p>A fair, secret draw, wishlists that fill themselves, and an anonymous chat with your person.</p>
          <a className="mt-link" href="#globe">Start one</a>
        </article>
        <article className="mt-tile mt-live">
          <span className="mt-big" aria-hidden="true">🎉</span>
          <h3>Party games, live</h3>
          <p>Housie with the cage built in, Sketch & Guess, a pass-the-phone quiz and ten party games. Everyone plays on their own phone, or on the TV.</p>
          <div className="mt-chips">{["housie", "sketch-and-guess", "genius-10", "party-games", "card-table"].map(chip)}</div>
        </article>
        <article className="mt-tile mt-spin">
          <h3>The Daily Spin</h3>
          <p>One pull a day for everyone. Try it:</p>
          <SlotDemo compact />
          <a className="mt-link" href="/games/daily-spin">How it works</a>
        </article>
        <article className="mt-tile mt-daily">
          <span className="mt-big" aria-hidden="true">🔥</span>
          <h3>A puzzle every day</h3>
          <p>Trivia, a festive word, anagrams, mini Sudoku. Same puzzle for the whole family, a leaderboard and a streak.</p>
          <div className="mt-chips">{["daily-trivia", "daily-word", "anagram-race", "mini-sudoku"].map(chip)}</div>
        </article>
        <article className="mt-tile mt-family">
          <span className="mt-big" aria-hidden="true">👪</span>
          <h3>Your family group</h3>
          <p>A group chat, birthday nudges two weeks ahead, and a family tree everyone builds together. Start next year's Secret Santa in one tap.</p>
          <a className="mt-link" href="/groups?new=1">Start a group</a>
        </article>
        <article className="mt-tile mt-elf">
          <span className="mt-big" aria-hidden="true">🧝</span>
          <h3>Wishlists and the elf</h3>
          <p>Paste a link from any shop and the picture and price pop in. Stuck? The elf suggests ideas in your budget.</p>
        </article>
      </div>

      <div className="mt-games">
        <div className="mt-games-head"><h3>Game night, any night</h3><a href="/games" data-track="home-all-games">All games</a></div>
        <ul className="mt-row">{GAME_PAGES.map(g => <li key={g.slug}><a className="gx-card" href={`/games/${g.slug}`} style={{ "--c": g.color }} data-track="home-game"><span className="gx-icon" aria-hidden="true">{g.icon}</span><b>{g.name}</b><small>{g.kind === "daily" ? "Daily game" : "Live game"}</small></a></li>)}</ul>
      </div>
    </section>
  );
}
