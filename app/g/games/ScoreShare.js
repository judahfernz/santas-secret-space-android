"use client";
import { useEffect, useState } from "react";
import { TYPES } from "./common";
import { T } from "../../components/Translator";

// "Share my score": an emoji summary for the group chat, like the grids people post after a daily word game.
// It never contains answers, only how it went: ticks and crosses, coloured squares, points, time and streak.
export function scoreText({ game, day, kind, type, result, streak, url }) {
  const t = TYPES[type] || {};
  const x = result || {};
  const door = kind === "advent" ? "Door" : kind === "weekly" ? "Week" : "Day";
  const mm = s => `${Math.floor((s || 0) / 60)}:${String((s || 0) % 60).padStart(2, "0")}`;
  let body = "";
  if (Array.isArray(x.right)) body = x.right.map(ok => (ok ? "✅" : "❌")).join("");
  else if (type === "word") body = (x.marks || []).map(m => m.split("").map(c => (c === "g" ? "🟩" : c === "y" ? "🟨" : "⬛")).join("")).join("\n") + (x.solved ? "" : "\n🤷 Not this time");
  else if (type === "sudoku") body = x.solved ? "🔢 Grid solved" : "🔢 So close";
  else if (type === "number") body = x.base === 100 ? "🎯 Bang on target" : x.base ? "🎯 Close!" : "🎯 Missed the target";
  const lines = [
    `🎄 ${game}, ${door} ${day}`,
    `${t.icon || "🧩"} ${t.name || "Today’s puzzle"}`,
    body,
    `⭐ ${x.total ?? 0} points in ${mm(x.seconds)}${streak > 1 ? `  🔥 ${streak} in a row` : ""}`,
    url
  ];
  // In the site's language: each line is translated (the link and the squares stay as they are).
  return lines.filter(Boolean).map(l => l.split("\n").map(x => T(x)).join("\n")).join("\n");
}

export default function ScoreShare(props) {
  const [canShare, setCanShare] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && !!navigator.share); }, []);
  const text = scoreText(props);
  async function share() { try { await navigator.share({ text }); } catch {} }
  async function copy() { try { await navigator.clipboard.writeText(text); setMsg("Copied. Paste it in your group chat."); } catch { setMsg("Select the text above to copy it."); } }
  return (
    <div className="gm-share">
      <p className="gm-share-h">Share your score <span className="muted">(no spoilers)</span></p>
      <pre className="gm-share-pre" aria-label="Your score, ready to share">{text}</pre>
      <div className="gm-share-btns">
        {canShare && <button type="button" className="btn red sm" onClick={share}>Share</button>}
        <a className={"btn sm" + (canShare ? "" : " red")} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <button type="button" className="btn sm" onClick={copy}>Copy</button>
      </div>
      {msg && <p className="hint" role="status" style={{ margin: ".4rem 0 0" }}>{msg}</p>}
    </div>
  );
}

// A big, happy moment when a streak reaches 3, 5, 7, 10, 14, 21, 24, 30, 50 or 100.
export function Milestone({ n }) {
  if (!n) return null;
  const word = n >= 30 ? "Legendary!" : n >= 14 ? "Unstoppable!" : n >= 7 ? "A whole week!" : n >= 5 ? "On fire!" : "Hat-trick!";
  return (
    <div className="gm-milestone" role="status">
      <span className="gm-ms-flame" aria-hidden="true">🔥</span>
      <b>{n} in a row</b>
      <span>{word} Your streak is the talk of the group.</span>
    </div>
  );
}
