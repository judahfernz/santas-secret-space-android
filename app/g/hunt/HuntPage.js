"use client";
// Treasure hunt (24 Dec 2026): see app/g/hunt/Hunt.js and lib/hunt.js. This page shows the group's current hunt, or
// lets anyone set one up; a team link (?join=<code>) lets someone who isn't in the group join that team.
import Scene from "../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../components/ui";
import Hunt from "./Hunt";

export default function HuntPage({ slug, id }) {
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  const next = typeof window !== "undefined" ? location.pathname + location.search : `/g/${slug}/hunt`;
  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact slim={!!signedIn}><h1>Treasure hunt</h1></Scene>
      <main className="page" style={{ maxWidth: "none", padding: 0 }}>
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Unrolling the map…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped" style={{ maxWidth: 520, margin: "0 auto" }}><SignInForm next={next} title="Sign in to join the treasure hunt" autoFocus /></section>}
        {signedIn && <Hunt slug={slug} id={id} />}
      </main>
      <Footer />
    </>
  );
}
