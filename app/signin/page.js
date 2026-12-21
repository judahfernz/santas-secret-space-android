"use client";
import { useEffect, useState } from "react";
import Scene from "../components/Scene";
import { TopBar, useSession, EmailVerify, Footer } from "../components/ui";

export default function SignIn() {
  const [session] = useSession();
  const [next, setNext] = useState("/groups");
  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next");
    if (n && n.startsWith("/") && !n.startsWith("//")) setNext(n);
  }, []);
  useEffect(() => { if (session && session.signedIn) window.location.replace(next); }, [session, next]);
  return (
    <>
      <TopBar session={session} />
      <Scene compact><h1>Welcome back</h1><p className="lede">Sign in with your email to get back to your family: your groups, games, Secret Santas and wishlist.</p></Scene>
      <main className="page">
        <section className="card wrapped"><EmailVerify next={next} title="Sign in" autoFocus /></section>
      </main>
      <Footer />
    </>
  );
}
