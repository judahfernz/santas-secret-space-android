"use client";
import { useEffect, useState } from "react";
import Scene from "../components/Scene";
import HowItWorks, { Stage } from "../components/HowItWorks";
import { TopBar, useSession, Footer } from "../components/ui";

// How it works, on its own page (easy to share). With ?film=1 it shows just the stage at 1080px
// and lets a recorder step through time, which is how the video file is made.
export default function HowPage() {
  const [session] = useSession();
  const [film, setFilm] = useState(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("film") === "1") {
      setFilm(0);
      window.__seek = t => setFilm(t);
    }
  }, []);
  if (film !== null) return <div style={{ width: 1080, height: 1080 }}><Stage t={film} size={1080} /></div>;
  return (
    <>
      <TopBar session={session} />
      <Scene compact>
        <h1>How it works</h1>
        <p className="lede">Forty seconds, start to finish.</p>
      </Scene>
      <main className="page">
        <HowItWorks />
        <div className="center" style={{ marginTop: "1.5rem" }}><a className="btn gold" href="/organizer/santas?new=1">Start a Secret Santa</a></div>
      </main>
      <Footer />
    </>
  );
}
