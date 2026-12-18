"use client";
import { useEffect, useState } from "react";
import { PlayingCard } from "../cards/Deck";

// The screen for each party game (9 Dec 2026). Each gets { p, st, N, mv } from Party.js.
// Pick a person (for votes).
const People = ({ st, N, me, exclude = [], chosen, onPick }) => (
  <div className="pt-pick">{st.order.filter(id => !exclude.includes(id)).map(id => <button key={id} type="button" className={chosen === id ? "on" : ""} onClick={() => onPick(id)}><span className="ct-av">{N(id).slice(0, 1)}</span>{N(id)}{id === me ? " (you)" : ""}</button>)}</div>
);
const Waiting = ({ done, st, N, label = "answered", skip = [] }) => {
  const left = st.order.filter(id => !done.includes(id) && !skip.includes(id));
  return <p className="pt-wait">{done.length} {label}{left.length ? ` · waiting for ${left.map(N).join(", ")}` : ""}</p>;
};
const Tally = ({ tally, N }) => <ul className="pt-tally">{Object.entries(tally || {}).sort((a, b) => b[1] - a[1]).map(([id, n]) => <li key={id}><b>{N(id)}</b><span style={{ width: `${Math.min(100, n * 25)}%` }} /><i>{n}</i></li>)}</ul>;

export const SCREENS = {
  mostlikely: ({ p, st, N, mv }) => <>
    <p className="pt-round">Prompt {st.round} of {st.settings.rounds}</p>
    <h2 className="pt-prompt">{st.prompt}</h2>
    {st.phase === "vote" && p.joined && <><p className="muted">Tap who fits best. Nobody sees your vote until the reveal.</p><People st={st} N={N} me={p.me} chosen={st.myVote} onPick={id => mv("vote", { target: id })} /></>}
    {st.phase === "vote" && <Waiting done={st.voted} st={st} N={N} label="voted" />}
    {st.phase === "reveal" && st.result && <><h3 className="pt-big">👑 {st.result.winners.length ? st.result.winners.map(N).join(" & ") : "Nobody"}</h3><Tally tally={st.result.tally} N={N} /><p className="muted small">The most votes get a point, and so does everyone who voted for them.</p></>}
  </>,
  never: ({ p, st, N, mv }) => {
    const mine = st.fingers[p.me];
    return <>
      <p className="pt-round">Prompt {st.round} of {st.settings.rounds}</p>
      <h2 className="pt-prompt">{st.prompt}</h2>
      {p.joined && <p className="pt-fingers" aria-label={`${mine} fingers left`}>{Array.from({ length: 5 }, (_, i) => <span key={i} className={i < mine ? "up" : ""}>☝️</span>)}</p>}
      {st.phase === "answer" && p.joined && mine > 0 && <div className="ct-act-row"><button className={"btn" + (st.myAnswer === true ? " red" : "")} onClick={() => mv("answer", { have: true })}>I have 🙋</button><button className={"btn" + (st.myAnswer === false ? " green" : "")} onClick={() => mv("answer", { have: false })}>I haven’t 🙅</button></div>}
      {st.phase === "answer" && <Waiting done={st.answered} st={st} N={N} skip={st.order.filter(id => !(st.fingers[id] > 0))} />}
      {st.phase === "reveal" && st.result && <div className="pt-two"><div><b>🙋 Have</b>{st.result.have.length ? st.result.have.map(id => <span key={id}>{N(id)}</span>) : <span className="muted">Nobody!</span>}</div><div><b>🙅 Haven’t</b>{st.result.havent.map(id => <span key={id}>{N(id)}</span>)}</div></div>}
    </>;
  },
  hotseat: ({ p, st, N, mv }) => {
    const hot = st.hot === p.me;
    return <>
      <p className="pt-round">🔥 {hot ? "You’re in the hot seat!" : `${N(st.hot)} is in the hot seat`}</p>
      <h2 className="pt-prompt">{st.question}</h2>
      {st.phase === "answer" && hot && <><p className="muted">Answer out loud: tell the truth or make something up. Then secretly tap which you did.</p>
        <div className="ct-act-row"><button className={"btn" + (st.myClaim === "truth" ? " green" : "")} onClick={() => mv("claim", { truth: true })}>I told the truth</button><button className={"btn" + (st.myClaim === "bluff" ? " red" : "")} onClick={() => mv("claim", { truth: false })}>I bluffed</button></div></>}
      {st.phase === "answer" && !hot && p.joined && <><p className="muted">Listen to {N(st.hot)}’s answer. Truth or bluff?</p>
        <div className="ct-act-row"><button className={"btn" + (st.myVote === "truth" ? " green" : "")} onClick={() => mv("vote", { truth: true })}>Truth</button><button className={"btn" + (st.myVote === "bluff" ? " red" : "")} onClick={() => mv("vote", { truth: false })}>Bluff</button></div></>}
      {st.phase === "answer" && <p className="pt-wait">{st.claimed ? "✓ Hot seat has chosen" : `Waiting for ${N(st.hot)}`} · {st.voted.length} of {st.order.length - 1} guessed</p>}
      {st.phase === "reveal" && st.result && <><h3 className="pt-big">{st.result.claim === "truth" ? "✅ It was the truth!" : "🤥 It was a bluff!"}</h3>
        <p>{st.result.right.length ? `Right: ${st.result.right.map(N).join(", ")}` : "Nobody got it right!"}</p>{st.result.wrong.length > 0 && <p className="muted">{N(st.hot)} fooled {st.result.wrong.map(N).join(", ")} (+{st.result.wrong.length})</p>}
        {(st.hot === p.me) && <button className="btn red wide" onClick={() => mv("next")}>Pass the hot seat on</button>}</>}
    </>;
  },
  fib: ({ p, st, N, mv }) => <FibScreen p={p} st={st} N={N} mv={mv} />,
  elf: ({ p, st, N, mv }) => <ElfScreen p={p} st={st} N={N} mv={mv} />,
  cards: ({ p, st, N, mv }) => {
    const mine = st.turn === p.me;
    return <>
      <p className="pt-round">{st.left} cards left · {mine ? "Your turn to flip!" : `${N(st.turn)}’s turn to flip`}</p>
      <div className="pt-cardzone">{st.card ? <PlayingCard key={st.card} c={st.card} size="lg" /> : <PlayingCard c={null} size="lg" />}</div>
      {st.rule && <div className="pt-rule"><b>{st.rule.title}</b><p>{st.rule.text}</p>{st.question && <p className="pt-q">❓ {st.question}</p>}{st.dare && <p className="pt-q">🎡 Dare: {st.dare}</p>}<small>Flipped by {N(st.by)}</small></div>}
      {!st.last && (mine || p.isHost) && <button className="btn red wide" onClick={() => mv("flip")}>{mine ? "Flip a card" : `Flip for ${N(st.turn)}`}</button>}
      {st.last && <p className="muted center">That was the last card!</p>}
    </>;
  },
  higherlower: ({ p, st, N, mv }) => {
    const mine = st.turn === p.me, l = st.last;
    return <>
      <p className="pt-round">{mine ? "Your turn" : `${N(st.turn)}’s turn`}{st.streak ? ` · 🔥 streak ${st.streak}` : ""}</p>
      <div className="pt-cardzone">{l && <span className="pt-from"><PlayingCard c={l.from} size="md" /></span>}<PlayingCard key={st.card} c={st.card} size="lg" /></div>
      {l && <p className={"pt-res r-" + l.res}>{N(l.by)} said {l.dir}: {l.res === "right" ? "right! +1" : l.res === "same" ? "same card, no change" : "wrong! Turn over."}</p>}
      {mine ? <><div className="ct-act-row"><button className="btn green" onClick={() => mv("guess", { dir: "higher" })}>⬆️ Higher</button><button className="btn red" onClick={() => mv("guess", { dir: "lower" })}>⬇️ Lower</button></div>
        {st.streak > 0 && <button className="linkbtn" onClick={() => mv("pass")}>Bank your points and pass</button>}</> : <p className="muted center">Watch {N(st.turn)}’s streak. Aces are high.</p>}
    </>;
  },
  charades: ({ p, st, N, mv }) => <Charades p={p} st={st} N={N} mv={mv} />,
  twotruths: ({ p, st, N, mv }) => <TwoTruths p={p} st={st} N={N} mv={mv} />,
  dares: ({ p, st, N, mv }) => {
    const mine = st.player === p.me;
    return <>
      <p className="pt-round">{mine ? "Your turn!" : `${N(st.player)}’s turn`}</p>
      <div className={"pt-wheel" + (st.phase === "dare" ? " landed" : "")} key={st.spin} aria-hidden="true"><span>🎡</span></div>
      {st.phase === "dare" && <h2 className="pt-prompt">{st.dare}</h2>}
      {st.phase === "spin" && (mine || p.isHost) && <button className="btn red wide" onClick={() => mv("spin")}>Spin the wheel</button>}
      {st.phase === "spin" && !mine && !p.isHost && <p className="muted center">Waiting for {N(st.player)} to spin.</p>}
      {st.phase === "dare" && (mine || p.isHost) && <div className="ct-act-row"><button className="btn green" onClick={() => mv("done")}>Done it! +1</button><button className="btn" onClick={() => mv("pass")}>Pass</button></div>}
    </>;
  }
};

function FibScreen({ p, st, N, mv }) {
  const [t, setT] = useState("");
  useEffect(() => { setT(""); }, [st.round]);
  return <>
    <p className="pt-round">Fact {st.round} of {st.settings.rounds}</p>
    <h2 className="pt-prompt">{st.question.replace("___", "_____")}</h2>
    {st.phase === "write" && p.joined && (st.myFib ? <p className="pt-mine">Your fib: <b>{st.myFib}</b></p> : <form className="pt-form" onSubmit={e => { e.preventDefault(); mv("write", { text: t }); }}>
      <input value={t} maxLength={40} onChange={e => setT(e.target.value)} placeholder="Type a believable fake answer" aria-label="Your fake answer" /><button className="btn red" disabled={!t.trim()}>Send</button></form>)}
    {st.phase === "write" && <Waiting done={st.wrote} st={st} N={N} label="written" />}
    {st.phase === "write" && p.isHost && st.wrote.length > 0 && <p className="muted small">Hide an answer: {st.wrote.filter(id => !st.hidden.includes(id)).map(id => <button key={id} className="linkbtn" onClick={() => mv("hide", { target: id })}>{N(id)}’s</button>)}</p>}
    {(st.phase === "vote" || st.phase === "reveal") && st.options && <div className="pt-opts">{st.options.map(o => <button key={o.id} type="button" disabled={st.phase !== "vote" || o.mine || !p.joined} className={(st.myPick === o.id ? "on " : "") + (o.real ? "real " : "") + (o.mine ? "mine" : "")} onClick={() => mv("pick", { opt: o.id })}>
      <b>{o.text}</b>{o.mine && <small>Your fib</small>}{o.real && <small>✅ The real answer</small>}{o.author && <small>{N(o.author)}’s fib</small>}</button>)}</div>}
    {st.phase === "vote" && <Waiting done={st.picked} st={st} N={N} label="picked" />}
    {st.phase === "reveal" && st.result && <p className="muted small">2 points for spotting the real answer, 1 point for every person your fib fooled.</p>}
  </>;
}

function ElfScreen({ p, st, N, mv }) {
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(i); }, []);
  const left = Math.max(0, Math.round((st.endsAt - Date.now()) / 1000));
  return <>
    <p className="pt-round">Round {st.round} of {st.settings.rounds}</p>
    {st.phase !== "reveal" && p.joined && <div className={"pt-secret" + (st.amElf ? " elf" : "")}>{st.amElf ? <><b>🧝 You’re the elf!</b><small>You don’t know the place. Listen carefully, blend in, and work it out.</small></> : <><small>The secret place is</small><b>{st.place}</b><small>One of you is the elf and doesn’t know it.</small></>}</div>}
    {st.phase === "talk" && <><p className="pt-timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      <p className="muted">Take turns asking each other a question about the place, out loud. Don’t make it too obvious, or the elf will guess it!</p>
      {left === 0 && p.joined && <button className="btn red wide" onClick={() => mv("vote")}>Time’s up: vote!</button>}</>}
    {st.amElf && (st.phase === "talk" || st.phase === "vote") && !st.myGuess && <><h3 className="g-sub">Think you know the place?</h3><div className="pt-places">{st.choices.map(c => <button key={c} type="button" onClick={() => mv("guess", { place: c })}>{c}</button>)}</div></>}
    {st.amElf && st.myGuess && st.phase !== "reveal" && <p className="pt-mine">Your guess: <b>{st.myGuess}</b></p>}
    {st.phase === "vote" && !st.amElf && p.joined && <><h3 className="g-sub">Who’s the elf?</h3><People st={st} N={N} me={p.me} exclude={[p.me]} chosen={st.myAccuse} onPick={id => mv("accuse", { target: id })} /></>}
    {st.phase === "vote" && <p className="pt-wait">{st.accused.length} voted · {st.guessed ? "the elf has guessed" : "waiting for the elf’s guess"}</p>}
    {st.phase === "reveal" && st.result && <><h3 className="pt-big">🧝 The elf was {N(st.elf)}!</h3><p>The place was <b>{st.place}</b>.</p>
      <p>{st.result.caught ? "Caught! Everyone who voted for the elf gets a point." : "The elf got away! +2 for the elf."} {st.guess ? (st.result.placeRight ? "And the elf guessed the place: +2!" : `The elf guessed ${st.guess}.`) : ""}</p><Tally tally={st.result.tally} N={N} /></>}
  </>;
}

function Charades({ p, st, N, mv }) {
  const [, tick] = useState(0);
  const [by, setBy] = useState("");
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 500); return () => clearInterval(i); }, []);
  const mine = st.actor === p.me;
  const left = st.endsAt ? Math.max(0, Math.ceil((st.endsAt - Date.now()) / 1000)) : null;
  const timeUp = st.timeUp || (st.phase === "acting" && left === 0);
  return <>
    <p className="pt-round">🎭 {mine ? "You’re acting!" : `${N(st.actor)} is acting`}</p>
    {st.phase === "ready" && (mine ? <><p className="muted">You’ll see a word only you can see. Act it out with no talking, no sounds and no pointing at things in the room.</p><button className="btn red wide" onClick={() => mv("begin")}>I’m ready: show my word</button></> : <p className="muted center">Get ready to shout your guesses!</p>)}
    {st.phase === "acting" && <p className={"pt-timer" + (left <= 10 ? " hurry" : "")}>{timeUp ? "Time’s up!" : `${left}s`}</p>}
    {st.phase === "acting" && !timeUp && mine && <><div className="pt-word"><small>Act out</small><b>{st.word}</b></div>
      <p className="muted small">Who guessed it?</p><div className="pt-pick">{st.order.filter(id => id !== p.me).map(id => <button key={id} type="button" className={by === id ? "on" : ""} onClick={() => setBy(by === id ? "" : id)}>{N(id)}</button>)}</div>
      <div className="ct-act-row"><button className="btn green" onClick={() => { mv("got", { by: by || null }); setBy(""); }}>Got it! ✓</button><button className="btn" disabled={!st.skips} onClick={() => mv("skip")}>Skip ({st.skips})</button></div></>}
    {st.phase === "acting" && !mine && !timeUp && <p className="pt-hint">Shout your guesses! {st.got.filter(g => !g.skipped).length} guessed so far.</p>}
    {timeUp && <><ul className="pt-got">{st.got.map((g, i) => <li key={i} className={g.skipped ? "skip" : ""}>{g.word}{g.by ? ` · ${N(g.by)}` : ""}{g.skipped ? " (skipped)" : ""}</li>)}</ul>
      {(mine || p.isHost) && <button className="btn red wide" onClick={() => mv("next")}>Next actor</button>}</>}
  </>;
}

function TwoTruths({ p, st, N, mv }) {
  const [s3, setS3] = useState(["", "", ""]);
  const [lie, setLie] = useState(null);
  if (st.phase === "write") return <>
    <h2 className="pt-prompt">Write two true things about yourself and one made-up thing.</h2>
    {p.joined && (st.mine ? <><p className="pt-mine">Yours are in. The lie is number {st.mine.lie + 1}.</p><ol className="pt-st">{st.mine.s.map((x, i) => <li key={i} className={i === st.mine.lie ? "lie" : ""}>{x}</li>)}</ol></> :
      <form className="pt-form col" onSubmit={e => { e.preventDefault(); mv("write", { s: s3, lie }); }}>
        {s3.map((v, i) => <div key={i} className="pt-strow"><input value={v} maxLength={90} placeholder={["I can juggle", "I’ve been on a boat", "I once met a giraffe"][i]} aria-label={`Statement ${i + 1}`} onChange={e => setS3(a => a.map((x, j) => j === i ? e.target.value : x))} />
          <button type="button" className={"sk-chip" + (lie === i ? " on" : "")} onClick={() => setLie(i)}>{lie === i ? "The lie ✓" : "Lie?"}</button></div>)}
        <button className="btn red wide" disabled={s3.some(x => !x.trim()) || lie === null}>Send mine</button>
      </form>)}
    <Waiting done={st.written} st={st} N={N} label="ready" />
  </>;
  const mineTurn = st.author === p.me;
  return <>
    <p className="pt-round">{N(st.author)}’s three{st.queueLeft ? ` · ${st.queueLeft} more to go` : ""}</p>
    <div className="pt-opts">{(st.statements || []).map((x, i) => <button key={i} type="button" disabled={st.phase !== "vote" || mineTurn || !p.joined} className={(st.myPick === i ? "on " : "") + (st.result && st.result.lie === i ? "lie" : "")} onClick={() => mv("pick", { idx: i })}><b>{x}</b>{st.result && st.result.lie === i && <small>🤥 The lie!</small>}</button>)}</div>
    {st.phase === "vote" && (mineTurn ? <p className="muted center">These are yours. See who you can fool!</p> : <p className="muted center">Which one is the lie?</p>)}
    {st.phase === "vote" && <Waiting done={st.picked} st={st} N={N} label="voted" skip={[st.author]} />}
    {st.phase === "reveal" && st.result && <p>{st.result.right.length ? `Spotted it: ${st.result.right.map(N).join(", ")}.` : "Nobody spotted it!"} {st.result.fooled.length ? `${N(st.author)} fooled ${st.result.fooled.length} (+${st.result.fooled.length}).` : ""}</p>}
  </>;
}

