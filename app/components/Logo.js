import "./logo.css";
// The one brand lockup, used everywhere (11 Dec 2026): the gift box and the name "Santa’s Secret Space" in the
// Christmas display font. The name is never hidden: in tight top bars on phones (fit) it stacks on two lines.
// It is never translated. Don't use an emoji or other mark in place of this.
export default function Logo({ size = 40, withName = true, fit = false, className = "" }) {
  return (
    <span className={"ssp-logo" + (fit ? " ssp-fit" : "") + (className ? " " + className : "")} aria-label="Santa’s Secret Space" style={{ "--ln": Math.round(size * 0.8) + "px" }}>
      <svg viewBox="0 0 60 48" width={size * 1.25} height={size} aria-hidden="true" style={{ overflow: "visible", flex: "none" }}><g className="lg-hop"><rect x="9" y="23" width="30" height="19" rx="3" fill="#C0283C"/><rect x="21" y="23" width="6" height="19" fill="#E3B95A"/><rect x="9" y="23" width="30" height="3" fill="#000" opacity=".15"/></g><g className="lg-spark"><path d="M24 14 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 z" fill="#F7D774"/></g><g className="lg-lid"><rect x="6" y="15" width="36" height="8" rx="2.5" fill="#D8344A"/><rect x="21" y="15" width="6" height="8" fill="#E3B95A"/><path d="M24 15 C18 6 11 9 15 14 C17 16 21 15.5 24 15 Z M24 15 C30 6 37 9 33 14 C31 16 27 15.5 24 15 Z" fill="#E3B95A"/><circle cx="24" cy="14.5" r="2.6" fill="#F0C96A"/></g></svg>
      {withName && <span className="ssp-logo-name notranslate" translate="no"><span className="ln1">Santa’s</span> <span className="ln2">Secret Space</span></span>}
    </span>
  );
}
