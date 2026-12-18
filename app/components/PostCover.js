// A drawn thumbnail for a blog post (16 Dec 2026: Judah asked for the blog to look like a normal blog, with a picture
// on every card). Guides have no photos, so each gets a cover drawn in CSS: one of five winter colours picked from its
// slug (the same post always gets the same colour), its emoji large, and its first tag. No images to load, nothing to generate.
import "./post-cover.css";

const TONES = ["pine", "berry", "night", "ember", "frost"];
const tone = (slug = "") => TONES[[...slug].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length];
const tagOf = (tags) => {
  const t = Array.isArray(tags) ? tags[0] : typeof tags === "string" ? tags.split(",")[0] : "";
  const s = String(t || "").trim().replace(/[-_]/g, " ");
  return s ? s[0].toUpperCase() + s.slice(1) : "";
};

export default function PostCover({ slug, emoji, tags, big }) {
  const tag = tagOf(tags);
  return (
    <span className={`pc pc-${tone(slug)}${big ? " pc-big" : ""}`} aria-hidden="true">
      <i className="pc-snow" />
      <span className="pc-emoji">{emoji || "🎄"}</span>
      {tag && <span className="pc-tag">{tag}</span>}
    </span>
  );
}
