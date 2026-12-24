"use client";
// Where a treasure hunt clue's QR code leads (24 Dec 2026). Records the scan for the team's current clue, then sends
// them to the hunt to take their team photo (approved at once after a scan).
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Scene from "../../components/Scene";
import { TopBar, useSession, SignInForm, Footer, api } from "../../components/ui";
import "../../g/hunt/hunt.css";

const SAY = {
  done: n => `You’ve already found clue ${n}. Keep going!`,
  ahead: (n, on) => `This is the spot for clue ${n}, but your team is on clue ${on}. Solve that one first!`,
  noteam: () => "Sign up a team (or join one with your team’s link) to play.",
  notyet: () => "The hunt hasn’t started yet. Hold on!",
  over: () => "This treasure hunt is over.",
  organizer: n => `This is clue ${n}’s code. It works: teams who scan it here move on once they take their photo.`,
};
export default function Page() {
  const { token } = useParams();
  const [session] = useSession();
  const [r, setR] = useState(null), [err, setErr] = useState("");
  useEffect(() => { if (!session || !session.signedIn) return;
    api("/api/hunt/scan", { body: { token } }).then(x => {
      if (x.state === "scanned") location.replace(`/g/${x.slug}/hunt/${x.hunt}?scanned=1`);
      else if (x.state === "approved") location.replace(`/g/${x.slug}/hunt/${x.hunt}`);
      else setR(x);
    }).catch(e => setErr(e.message)); }, [session, token]);
  return <>
    <TopBar session={session} minimal />
    <Scene compact slim><h1>Treasure hunt</h1></Scene>
    <main className="page"><div className="hu">
      {session && !session.signedIn && <section className="card"><SignInForm next={`/h/${token}`} title="Sign in to claim this clue" autoFocus /></section>}
      {session && session.signedIn && !r && !err && <section className="card center"><p className="hu-chest" aria-hidden="true">🗝️</p><p>Checking the code…</p></section>}
      {err && <section className="card center"><p>{err}</p></section>}
      {r && <section className="card center"><p className="hu-chest" aria-hidden="true">🧭</p><h2 style={{ justifyContent: "center" }}>{r.name}</h2>
        <p>{(SAY[r.state] || (() => ""))(r.n, r.on)}</p>
        <a className="btn red wide" href={`/g/${r.slug}/hunt/${r.hunt}`}>Go to the hunt</a></section>}
    </div></main>
    <Footer />
  </>;
}
