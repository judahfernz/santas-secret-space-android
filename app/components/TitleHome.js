"use client";
import { useEffect } from "react";

// Tapping the big title of a group or Secret Santa (its name in the header) goes back to its Home tab,
// from any inner tab or profile. Only on the group or Secret Santa page itself, not on pages under it (a game).
// The pages already switch tabs when the #part of the link changes, so this asks for #home and then tidies the link.
export default function TitleHome({ base }) {
  useEffect(() => {
    const here = () => window.location.pathname.replace(/\/$/, "").split("/").length === 3;
    const style = () => {
      const h = document.querySelector("header.scene h1");
      if (h && here()) { h.style.cursor = "pointer"; h.title = h.title || "Home"; h.setAttribute("role", "link"); h.tabIndex = 0; }
    };
    const go = e => {
      const h = e.target.closest && e.target.closest("header.scene h1");
      if (!h || !here() || h.textContent === "…") return;
      if (e.type === "keydown" && e.key !== "Enter") return;
      e.preventDefault();
      const path = window.location.pathname;
      history.replaceState(null, "", path + "#home");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      setTimeout(() => history.replaceState(null, "", path + window.location.search.replace(/[?&](tab|view|p)=[^&]*/g, "").replace(/^&/, "?")), 0);
      window.scrollTo({ top: 0 });
    };
    style();
    const mo = new MutationObserver(style);
    mo.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("click", go);
    document.addEventListener("keydown", go);
    return () => { mo.disconnect(); document.removeEventListener("click", go); document.removeEventListener("keydown", go); };
  }, [base]);
  return null;
}
