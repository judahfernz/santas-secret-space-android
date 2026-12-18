// The way in to Santa's Little Helpers from a group's Games tab, in the same strip style as Talking Santa.
export default function KidsBanner({ slug }) {
  return (
    <a className="sp-banner start tb-strip kg-strip" href={`/g/${slug}/kids`}>
      <span className="tb-mini" aria-hidden="true">🧸</span>
      <span className="sp-text"><small>For children up to 6</small><b>Santa’s Little Helpers</b><span>A Christmas job a day on a grown-up’s phone. Stars open a present you choose.</span></span>
      <span className="btn gold sm">Open</span>
    </a>
  );
}
