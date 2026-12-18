"use client";
import AdminShell from "../AdminShell";
import { useSession } from "../../components/ui";
import { RULEBOOK, UPDATED } from "@/lib/rulebook";
import "./rules.css";

// The organizer rule book: how the app behaves, in plain words. The text lives in lib/rulebook.js,
// generated from docs/organizer-rule-book.md, so the page and the document are always the same.
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const slug = s => s.toLowerCase().replace(/^\d+\.\s*/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function parse(md) {
  const sections = [];
  let cur = null;
  for (const raw of md.split("\n")) {
    if (raw.startsWith("# ")) continue;
    if (raw.startsWith("## ")) { cur = { title: raw.slice(3).trim(), lines: [] }; sections.push(cur); continue; }
    if (!cur || !raw.trim()) continue;
    if (raw.startsWith("### ")) { cur.lines.push({ depth: -2, text: raw.slice(4).trim() }); continue; }
    const m = raw.match(/^(\s*)- (.*)$/);
    if (m) cur.lines.push({ depth: Math.floor(m[1].length / 2), text: m[2] });
    else cur.lines.push({ depth: -1, text: raw.trim() });
  }
  return sections;
}

// Nested bullet lists from (depth, text) lines.
function List({ lines }) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.depth === -2) { out.push(<h3 key={i} className="rb-sub">{l.text}</h3>); i++; continue; }
    if (l.depth < 0) { out.push(<p key={i} dangerouslySetInnerHTML={{ __html: inline(l.text) }} />); i++; continue; }
    const items = [];
    while (i < lines.length && lines[i].depth === 0) {
      const kids = [];
      const text = lines[i].text; i++;
      while (i < lines.length && lines[i].depth > 0) { kids.push({ ...lines[i], depth: lines[i].depth - 1 }); i++; }
      items.push(<li key={i}><span dangerouslySetInnerHTML={{ __html: inline(text) }} />{kids.length > 0 && <List lines={kids} />}</li>);
    }
    out.push(<ul key={"u" + i}>{items}</ul>);
  }
  return <>{out}</>;
}

const SECTIONS = parse(RULEBOOK);

export default function Rules() {
  const [session] = useSession();
  return (
    <AdminShell session={session} active="rules" title="Rule book" crumb="How Secret Santa works" next="/organizer/rules">
      <section className="panel rb-intro">
        <p style={{ margin: 0 }}>Everything the app does, in plain words. Updated whenever a rule is added or changed. <span className="muted">Last updated {UPDATED}.</span></p>
        <nav className="rb-toc" aria-label="Sections">{SECTIONS.map(s => <a key={s.title} href={`#${slug(s.title)}`}>{s.title}<small>{s.lines.filter(l => l.depth === -2).map(l => l.text).join(", ")}</small></a>)}</nav>
      </section>
      {SECTIONS.map(s => <section key={s.title} className="panel rb" id={slug(s.title)}>
        <h2>{s.title}</h2>
        <List lines={s.lines} />
      </section>)}
    </AdminShell>
  );
}
