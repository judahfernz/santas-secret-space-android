"use client";
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import Results from "../../games/results/Results";

// The group's Results page (13 Dec 2026): every finished live game. See app/g/games/results/Results.js.
export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Results</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Polishing the trophies…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/results`} title="Sign in to see the results" autoFocus /></section>}
        </main>
      </> : <Results slug={slug} />}
      <Footer />
    </>
  );
}
