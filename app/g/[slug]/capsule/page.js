"use client";
// Time capsule (21 Dec 2026): see app/g/keepsakes/Keepsakes.js and lib/keepsakes.js.
import { useParams } from "next/navigation";
import Scene from "../../../components/Scene";
import { TopBar, useSession, SignInForm, Footer } from "../../../components/ui";
import Keepsakes from "../../keepsakes/Keepsakes";

export default function Page() {
  const { slug } = useParams();
  const [session] = useSession();
  const signedIn = session && session.signedIn;
  return (
    <>
      <TopBar session={session} minimal />
      <Scene compact slim={!!signedIn}><h1>Time capsule</h1></Scene>
      <main className="page" style={{ maxWidth: "none", padding: 0 }}>
        {!session && <section className="card center"><p className="muted"><span className="ld-xmas">Opening the lid…</span></p></section>}
        {session && !session.signedIn && <section className="card wrapped" style={{ maxWidth: 520, margin: "0 auto" }}><SignInForm next={`/g/${slug}/capsule`} title="Sign in to open it" autoFocus /></section>}
        {signedIn && <Keepsakes slug={slug} kind="capsule" />}
      </main>
      <Footer />
    </>
  );
}
