"use client";
import { Icon } from "../../components/icons";
import { ShareButton } from "../../components/Share";
import "./live-now.css";

// The Share button for one live game. Used on the strips and inside each game for its host.
export function LiveShare({ slug, path, game, label = "Share", light = false, tile = false }) {
  // Without a slug (inside a game) it shares the page you're on.
  const w = typeof window !== "undefined" ? window.location : null;
  const url = slug ? (w ? w.origin : "https://santassecret.space") + `/g/${slug}/${path}` : w ? w.origin + w.pathname : "";
  return (
    <span className={tile ? "ln-share" : "ln-share-inline"}>
      <ShareButton label={label} light={light} heading={`Share ${game}`}
        intro="Send this link so people jump straight into the game. Anyone who isn’t in the group yet joins it when they open it."
        url={url} title={game} text={`Come and play ${game} with us! Tap to jump straight in:`} />
    </span>
  );
}

// A live strip plus its Watch and Share tiles, side by side. Watch (13 Dec 2026) opens the game to watch, for
// a laptop or TV: nothing you tap changes the game, and Full screen shows only the game (app/components/WatchMode.js).
export function LiveItem({ share, slug, path, game, children, shareWatch = false }) {
  if (!share) return children;
  const watch = `/g/${slug}/${path}${path.includes("?") ? "&" : "?"}watch=1`;
  return <div className="ln-item">{children}
    <a className="ln-watch" href={watch} aria-label={`Watch ${game}`} title="Watch"><Icon name="eye" /><span className="sr-only">Watch</span></a>
    <LiveShare slug={slug} path={shareWatch ? `${path}?watch=1` : path} game={game} tile /></div>;
}
