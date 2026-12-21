"use client";
// Christmas planner (21 Dec 2026): /planner. Personal, across all your groups. See app/planner/Planner.js and lib/planner.js.
import Scene from "../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../components/ui";
import Planner from "./Planner";

export default function Page() {
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact slim={!!signedIn}><h1>Christmas planner</h1>{!signedIn && <p className="lede">Every day of your Christmas in one place: gifts, plans, food, cards and your family’s Secret Santa days.</p>}</Scene>
      <main className="page" style={{ maxWidth: "none", padding: 0 }}>
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Unrolling the list…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped" style={{ maxWidth: 520, margin: "0 auto" }}><SignInForm next="/planner" title="Sign in to open your planner" autoFocus /></section>}
        {signedIn && <Planner />}
      </main>
      <Footer />
    </>
  );
}
