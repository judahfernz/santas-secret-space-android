import GiftPhotos from "./GiftPhotos";
import Logo from "../components/Logo";
import "./gifts-top.css";

// Header and footer for Santa's gift lists.
// 11 Dec 2026: header redone. On phones the name wrapped onto two lines and the links ran into each other, so now:
// the name on one line with a red Start button beside it, then the links as a tidy row underneath.
// Later on 11 Dec 2026: the site's own logo and name (components/Logo.js) instead of a Santa emoji, like every page.
export function Top() {
  return (
    <>
      <header className="gt">
        <div className="gt-row">
          <a className="gt-brand" href="/" aria-label="Santa’s Secret Space home"><Logo size={28} withName fit /></a>
          <a className="gt-start" href="/organizer/santas?new=1" data-track="gifts-start-top"><span className="gt-long">Start a Secret Santa</span><span className="gt-short">Start yours</span></a>
        </div>
        <nav className="gt-links" aria-label="Gift lists and guides">
          <a href="/gifts">🎁 Gift lists</a>
          <a href="/blog">📖 Guides</a>
          <a href="/how">✨ How it works</a>
        </nav>
      </header>
      <GiftPhotos />
    </>
  );
}

export function Foot() {
  return (
    <footer className="g-foot">
      <a href="/">Home</a>
      <a href="/how">How it works</a>
      <a href="/gifts">Santa's gift lists</a>
      <a href="/blog">Guides</a>
      <a href="https://www.instagram.com/santassecretspace/" target="_blank" rel="noopener">Instagram</a>
    </footer>
  );
}
