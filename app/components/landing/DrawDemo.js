"use client";
// "Try a draw": type a few names, tap Draw. The slips drop into a present, it shakes and opens,
// and everyone's person flips out. Only in this browser; nothing is sent or saved.
import { useRef, useState } from "react";
import { burstFrom, calm, bell } from "../delight";

const START = ["Asha", "Tom", "Sofia", "Kenji"];
function derange(names) {
  if (names.length < 2) return [];
  for (let k = 0; k < 200; k++) {
    const p = names.slice();
    for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    if (p.every((x, i) => x !== names[i])) return names.map((n, i) => [n, p[i]]);
  }
  return names.map((n, i) => [n, names[(i + 1) % names.length]]);
}

export default function DrawDemo({ start }) {
  const [names, setNames] = useState(START);
  const [draft, setDraft] = useState("");
  const [phase, setPhase] = useState("idle"); // idle → drop → open → done
  const [pairs, setPairs] = useState([]);
  const vid = useRef(null), stage = useRef(null);

  const add = e => {
    e.preventDefault();
    const n = draft.trim().slice(0, 20);
    if (!n || names.length >= 8 || names.some(x => x.toLowerCase() === n.toLowerCase())) return;
    setNames(names.concat(n)); setDraft(""); setPhase("idle"); setPairs([]);
  };
  const remove = n => { setNames(names.filter(x => x !== n)); setPhase("idle"); setPairs([]); };
  const finish = p => { setPairs(p); setPhase("done"); burstFrom(stage.current, 22); };
  const draw = () => {
    if (names.length < 3) return;
    const p = derange(names);
    bell(1.1);
    if (calm()) { finish(p); return; }
    setPairs([]); setPhase("drop");
    setTimeout(() => {
      setPhase("open");
      const v = vid.current;
      if (!v) { finish(p); return; }
      let ended = false; const end = () => { if (!ended) { ended = true; finish(p); } };
      try { v.currentTime = 0; v.playbackRate = 1.5; } catch {}
      v.onended = end; v.onerror = end;
      v.play().catch(end);
      setTimeout(end, 4200);
    }, 1300);
  };

  return (
    <section className="dd" aria-labelledby="dd-title">
      <div className="dd-copy">
        <h2 id="dd-title">Try a draw right here</h2>
        <p>Type a few names and tap <b>Draw names</b>. Nobody gets themselves. This one is only for fun: nothing is saved or sent.</p>
        <ul className="dd-names">
          {names.map(n => <li key={n}><span>{n}</span><button type="button" aria-label={`Remove ${n}`} onClick={() => remove(n)}>×</button></li>)}
        </ul>
        {names.length < 8 && <form className="dd-add" onSubmit={add}>
          <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add a name" aria-label="Add a name" maxLength={20} />
          <button type="submit" className="btn sm">Add</button>
        </form>}
        <div className="dd-actions">
          <button type="button" className="btn gold" onClick={draw} disabled={names.length < 3 || phase === "drop" || phase === "open"}>
            {phase === "done" ? "Draw again" : "Draw names"}</button>
          {names.length < 3 && <span className="dd-hint">Add at least 3 names</span>}
          {phase === "done" && <a className="btn ghost-light" href={start} data-track="demo-start">Run a real one</a>}
        </div>
      </div>
      <div className={"dd-stage " + phase} ref={stage}>
        <div className="dd-box">
          <video ref={vid} className="dd-vid" muted playsInline preload="metadata" src="/art/gift-open.mp4" />
          <img className="dd-gift" src="/art/gift.webp" alt="" width="349" height="360" />
          {phase === "drop" && names.map((n, i) => <span key={n} className="dd-slip" style={{ "--i": i, "--x": `${(i - (names.length - 1) / 2) * 34}px` }}>{n}</span>)}
        </div>
        {phase === "done" && <ol className="dd-pairs" aria-live="polite">
          {pairs.map(([a, b], i) => <li key={a} style={{ "--i": i }}><b>{a}</b><span>buys for</span><b className="to">{b}</b></li>)}
        </ol>}
      </div>
    </section>
  );
}
