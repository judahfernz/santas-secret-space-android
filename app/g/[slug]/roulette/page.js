"use client";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import CardTable from "../../games/cards/CardTable";

// Roulette, at the live card tables (15 Dec 2026). See app/g/games/cards/CardTable.js.
export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Roulette</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Polishing the wheel…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/roulette`} title="Sign in to place your bets" autoFocus /></section>}
        </main>
      </> : <CardTable slug={slug} game="roulette" />}
      <Footer />
    </>
  );
}
