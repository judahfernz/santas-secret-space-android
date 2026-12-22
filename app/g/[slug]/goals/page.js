"use client";
// New Year goals (22 Dec 2026): see app/g/goals/Goals.js and lib/goals.js.
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import Goals from "../../goals/Goals";

export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact slim={!!signedIn}><h1>New Year goals</h1></Scene>
      <main className="page" style={{ maxWidth: "none", padding: 0 }}>
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Fetching the goals…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped" style={{ maxWidth: 520, margin: "0 auto" }}><SignInForm next={`/g/${slug}/goals`} title="Sign in to see the goals" autoFocus /></section>}
        {signedIn && <Goals slug={slug} />}
      </main>
      <Footer />
    </>
  );
}
