"use client";
import { TombolaBanner } from "./Tombola";
import SketchBanner from "./SketchBanner";
import CardsBanner from "./cards/CardsBanner";
import PartyBanner from "./party/PartyBanner";
import TenBanner from "./ten/TenBanner";
import TilesBanner from "./tiles/TilesBanner";
import { ResultsStrip } from "./results/Results";
import "./live-now.css";
import "./spin.css";

// Live now (9 Dec 2026): every live game that's open or being played, right at the top of the group page,
// above everything else and on every tab except Chat. Each one has its own Share button, so people can be sent
// straight into the game. Groups stay invite-only: the link only opens for members.
// 13 Dec 2026: games that finished in the last 24 hours show their result here too (then only on the Results page).
export default function LiveNow({ slug }) {
  return (
    <div className="live-now">
      <TombolaBanner slug={slug} top share />
      <SketchBanner slug={slug} share />
      <CardsBanner slug={slug} share />
      <PartyBanner slug={slug} share />
      <TenBanner slug={slug} share />
      <TilesBanner slug={slug} share />
      <ResultsStrip slug={slug} />
    </div>
  );
}
