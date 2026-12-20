"use client";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import WordTiles from "../../games/tiles/WordTiles";

// Word Tiles, a live crossword tile game for the group (20 Dec 2026). See app/g/games/tiles/WordTiles.js.
export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Word Tiles</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Shaking the tile bag…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/wordtiles`} title="Sign in to play Word Tiles" autoFocus /></section>}
        </main>
      </> : <WordTiles slug={slug} />}
      <Footer />
    </>
  );
}
