"use client";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import CardTable from "../../games/cards/CardTable";

// Texas Hold’em, a live card table for the group (9 Dec 2026). See app/g/games/cards/CardTable.js.
export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Texas Hold’em</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Shuffling the deck…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/poker`} title="Sign in to sit at the table" autoFocus /></section>}
        </main>
      </> : <CardTable slug={slug} game="holdem" />}
      <Footer />
    </>
  );
}
