"use client";
import { useParams } from "next/navigation";
import HuntPage from "../../../hunt/HuntPage";
export default function Page() { const { slug, id } = useParams(); return <HuntPage slug={slug} id={id} />; }
