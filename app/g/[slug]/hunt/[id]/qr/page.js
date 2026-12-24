"use client";
// Printable QR codes for a treasure hunt's clues (24 Dec 2026, organizers only). Each code is a link to /h/<token>:
// a team scanning it with any phone camera lands on their next step. Print, cut out and hide one at each spot.
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { api, useSession, SignInForm } from "../../../../../components/ui";
import "../../../../hunt/hunt.css";

export default function Page() {
  const { slug, id } = useParams();
  const [session] = useSession();
  const [h, setH] = useState(null), [err, setErr] = useState(""), [codes, setCodes] = useState({});
  useEffect(() => { if (!session || !session.signedIn) return;
    api(`/api/groups/${slug}/hunt?id=${id}`).then(r => { if (r.hunt.role !== "organizer") setErr("Only the hunt’s organizer can print the codes."); else setH(r.hunt); }).catch(e => setErr(e.message)); }, [session, slug, id]);
  useEffect(() => { if (!h) return;
    Promise.all(h.clues.map(async c => [c.id, await QRCode.toDataURL(`${location.origin}/h/${c.qr}`, { margin: 1, width: 520, errorCorrectionLevel: "M", color: { dark: "#3B2A12", light: "#FFFFFF" } })])).then(x => setCodes(Object.fromEntries(x))); }, [h]);
  if (session && !session.signedIn) return <main className="page"><section className="card" style={{ maxWidth: 520, margin: "0 auto" }}><SignInForm next={`/g/${slug}/hunt/${id}/qr`} title="Sign in to print the codes" autoFocus /></section></main>;
  if (err) return <main className="page"><section className="card center"><p>{err}</p></section></main>;
  if (!h) return <main className="page"><p className="muted center">Making the codes…</p></main>;
  return <main className="qr-sheet">
    <style>{`body{background:#fff!important} .qr-sheet{max-width:820px;margin:0 auto;padding:16px;color:#3B2A12;font-family:system-ui,sans-serif}
      .qr-top{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px}
      .qr-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
      .qr-card{border:3px dashed #B98B3E;border-radius:18px;padding:14px;text-align:center;break-inside:avoid;background:#FFFBF0}
      .qr-card img{width:100%;max-width:260px;height:auto}
      .qr-card b{display:block;font:800 1.6rem Georgia,serif;margin-bottom:4px}
      .qr-card small{display:block;margin-top:4px}
      @media print{.no-print{display:none!important} .qr-sheet{padding:0} .qr-card{page-break-inside:avoid}}`}</style>
    <div className="qr-top no-print"><a className="btn" href={`/g/${slug}/hunt/${id}`}>← Back to the hunt</a><button className="btn red" onClick={() => window.print()}>🖨️ Print</button></div>
    <p className="no-print">Hide each code at the spot its clue leads to. A team that scans it there (with the app or any phone camera) moves on straight away once they’ve taken their photo.</p>
    <div className="qr-grid">{h.clues.map(c => <section key={c.id} className="qr-card">
      <b>🗺️ Clue {c.n} spot</b>
      {codes[c.id] ? <img src={codes[c.id]} alt={`QR code for clue ${c.n}`} /> : <p>…</p>}
      <small>{h.name}</small><small>Found it? Scan me with your phone camera, then take your team photo.</small>
    </section>)}</div>
  </main>;
}
