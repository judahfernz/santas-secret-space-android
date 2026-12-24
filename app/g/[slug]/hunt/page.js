"use client";
// Treasure hunt (24 Dec 2026): see app/g/hunt/HuntPage.js, Hunt.js and lib/hunt.js.
import { useParams } from "next/navigation";
import HuntPage from "../../hunt/HuntPage";
export default function Page() { const { slug } = useParams(); return <HuntPage slug={slug} />; }
