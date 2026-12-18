"use client";
import { useState } from "react";
import { api, WishItem } from "./ui";
import "./claims.css";

// One wish on someone else's list, with Reserve / I bought this. A reservation shows everywhere this wishlist is seen
// (every group and Secret Santa), greyed out for everyone else. The person whose wish it is never sees it.
// `endpoint` and `extra` say where to save: a group (action "claim") or a Secret Santa (/claim).
export default function ClaimWish({ w, endpoint, extra = {}, reload }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const c = w.claim;
  const set = async status => {
    setBusy(true); setErr("");
    try { await api(endpoint, { body: { ...extra, wishId: w.id, status } }); await reload(); }
    catch (e) { setErr(e.message); await reload(); }
    finally { setBusy(false); }
  };
  const label = c ? (c.status === "bought" ? "Bought" : "Reserved") + (c.mine ? " by you" : c.by !== "someone" ? ` by ${c.by}` : "") : "";
  return (
    <WishItem item={w} className={c ? (c.mine ? "gc-mine " : "gc-taken ") + "gc-" + c.status : ""}>
      <div className="gc-row">
        {c && <span className={"gc-tag " + c.status}>{c.status === "bought" ? "✓ " : "🔒 "}{label}</span>}
        {!c && <><button type="button" className="btn sm" disabled={busy} onClick={() => set("reserved")}>Reserve</button>
          <button type="button" className="btn sm" disabled={busy} onClick={() => set("bought")}>I bought this</button></>}
        {c && c.mine && c.status === "reserved" && <button type="button" className="btn sm" disabled={busy} onClick={() => set("bought")}>Mark bought</button>}
        {c && c.mine && <button type="button" className="linkbtn" disabled={busy} onClick={() => set("release")}>{c.status === "bought" ? "Undo" : "Un-reserve"}</button>}
      </div>
      {err && <p className="msg err" role="alert">{err}</p>}
    </WishItem>
  );
}
