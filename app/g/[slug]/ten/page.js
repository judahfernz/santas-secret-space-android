"use client";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import TenGame from "../../games/ten/TenGame";

// Genius 10, the pass-the-phone quiz (13 Dec 2026). See app/g/games/ten/TenGame.js.
export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Genius 10</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Shuffling the cards…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/ten`} title="Sign in to play Genius 10" autoFocus /></section>}
        </main>
      </> : <TenGame slug={slug} />}
      <Footer />
    </>
  );
}
