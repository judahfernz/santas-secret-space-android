"use client";
import { useEffect } from "react";
import { PHOTOS } from "./photos";

// Puts the real product photo in each gift card (the picture box above the card's text), found by the Flipkart
// product id in the card's "See it on Flipkart" link. If a photo fails to load, the card keeps what it had.
export default function GiftPhotos() {
  useEffect(() => {
    document.querySelectorAll("article.g-card").forEach(card => {
      const link = card.querySelector('a.g-btn[href*="flipkart.com"]');
      const box = card.querySelector(".g-card-img");
      if (!link || !box || box.dataset.real) return;
      let pid = ""; try { pid = new URL(link.href).searchParams.get("pid") || ""; } catch {}
      const src = PHOTOS[pid]; if (!src) return;
      const name = (card.querySelector(".g-card-title") || {}).textContent || "the gift";
      const img = new Image();
      img.onload = () => {
        img.alt = `${name} (product photo from Flipkart)`; img.className = "gt-photo"; img.loading = "lazy";
        box.replaceChildren(img); box.dataset.real = "1"; box.classList.add("gt-photo-box");
        const tag = document.createElement("span"); tag.className = "gt-photo-tag"; tag.textContent = "Real product photo"; box.appendChild(tag);
      };
      img.src = src;
    });
  }, []);
  return null;
}
