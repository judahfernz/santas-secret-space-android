"use client";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import Party from "../../games/party/Party";

// Party games for the group (9 Dec 2026). See app/g/games/party/Party.js. ?game= preselects a game.
function Inner() {
  const { slug } = useParams();
  const q = useSearchParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      {!signedIn ? <>
        <Scene compact><h1>Party games</h1></Scene>
        <main className="page">
          {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Blowing up the balloons…</span></p></section>}
          {session && !session.signedIn && <section className="card wrapped"><SignInForm next={`/g/${slug}/party`} title="Sign in to play party games" autoFocus /></section>}
        </main>
      </> : <Party slug={slug} pick={q.get("game")} />}
      <Footer />
    </>
  );
}
export default function Page() { return <Suspense fallback={null}><Inner /></Suspense>; }
