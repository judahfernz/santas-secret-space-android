"use client";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import Virar from "../../games/virar/Virar";

// Virar, a live calling card game for the group (27 Dec 2026). See app/g/games/virar/Virar.js.
export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Virar Fast</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Shuffling the deck…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/virar`} title="Sign in to play Virar Fast" autoFocus /></section>}
        </main>
      </> : <Virar slug={slug} />}
      <Footer />
    </>
  );
}
