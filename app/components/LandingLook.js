"use client";
import { useEffect } from "react";
import { SKINS, currentSkin, resolveSkin } from "@/lib/skins";

// The landing page wears a seasonal look (set by the script in HomeServer before the page draws). When someone
// moves on to another page inside the site, this puts their own look back (without saving anything).
export default function LandingLook() {
  useEffect(() => () => {
    const d = document.documentElement;
    if (!d.hasAttribute("data-landing-look")) return;
    d.removeAttribute("data-landing-look");
    const own = resolveSkin(currentSkin());
    if (own === "classic") d.removeAttribute("data-skin"); else d.setAttribute("data-skin", own);
    const s = SKINS.find(x => x.id === own) || SKINS[0];
    const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = s.theme;
  }, []);
  return null;
}
