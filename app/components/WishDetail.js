"use client";
import { useEffect, useRef } from "react";
import "./wish-detail.css";
import { useBackClose } from "./useBackClose";

// One wish, opened up: the big picture, the full notes (cards cut them to two lines), the price, how much it's wanted,
// and a button to the shop. Opened by tapping a wish's picture or name on any list.
// `extra` is whatever the list puts under the wish (claim buttons, Edit/Remove), shown again here so nothing is lost.
export default function WishDetail({ item, prioWord, onClose, extra }) {
  useBackClose(true, onClose);
  const box = useRef(null);
  useEffect(() => {
    const key = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = was; };
  }, [onClose]);

  let host = "";
  try { host = item.url ? new URL(item.url).hostname.replace(/^(www|m)\./, "") : ""; } catch {}
  const p = Number(item.priority) || 3;

  return (
    <div className="wd-back" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="wd" role="dialog" aria-modal="true" aria-labelledby="wd-title" tabIndex={-1} ref={box}>
        <button type="button" className="wd-x" aria-label="Close" onClick={onClose}>×</button>
        <div className={"wd-pic" + (item.surprise ? " wd-sp" : item.image ? "" : " wd-noimg")}>
          {item.surprise ? <span aria-hidden="true">✨</span>
            : item.image ? <img src={item.image} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.replaceWith(Object.assign(document.createElement("span"), { textContent: "🎁" })); }} />
            : <span aria-hidden="true">🎁</span>}
        </div>
        <div className="wd-body">
          <h2 id="wd-title">{item.title || (item.surprise ? "Surprise me" : "A wish")}</h2>
          <div className="wd-meta">
            {item.price && <span className="price">{item.surprise ? "Budget " : ""}{item.price}</span>}
            {!item.surprise && <span className="wd-want"><span className="wd-stars" aria-hidden="true">{"★".repeat(p)}<i>{"★".repeat(5 - p)}</i></span> {prioWord}</span>}
            {item.surprise && <span className="sp-tag">Happy to be surprised</span>}
          </div>
          {item.description
            ? <div className="wd-notes"><b>{item.surprise ? "Hints" : "Notes"}</b><p>{item.description}</p></div>
            : !item.surprise && <p className="hint">No notes on this one.</p>}
          {item.url && <a className="btn red wd-shop" href={item.url} target="_blank" rel="noopener noreferrer">Open in {host || "the shop"} ↗</a>}
          {extra && <div className="wd-extra" onClick={e => { if (e.target.closest && e.target.closest("[data-close]")) onClose(); }}>{extra}</div>}
        </div>
      </div>
    </div>
  );
}
