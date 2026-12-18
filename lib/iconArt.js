// The app icon: the Santa’s Secret Space gift box, lid on and still, on a night-green background.
// Drawn as shapes so no image files are needed. `pad` is the share of the canvas kept clear around the box;
// maskable icons need about 20%.
export function giftIcon(size, pad = 0.08) {
  const g = size * (1 - 2 * pad), o = size * pad;
  const x = v => o + (v * g) / 100;
  const abs = { position: "absolute", display: "flex" };
  return (
    <div style={{ width: size, height: size, display: "flex", position: "relative",
      background: "radial-gradient(circle at 50% 35%, #1B4D3B 0%, #0B231C 80%)" }}>
      <div style={{ ...abs, left: x(8), top: x(12), width: g * 0.035, height: g * 0.035, borderRadius: 999, background: "rgba(255,255,255,.25)" }} />
      <div style={{ ...abs, left: x(88), top: x(22), width: g * 0.045, height: g * 0.045, borderRadius: 999, background: "rgba(255,255,255,.22)" }} />
      <div style={{ ...abs, left: x(80), top: x(5), width: g * 0.025, height: g * 0.025, borderRadius: 999, background: "rgba(255,255,255,.22)" }} />
      <svg style={{ position: "absolute", left: o, top: o }} width={g} height={g} viewBox="4 4 40 40">
        <rect x="9" y="23" width="30" height="19" rx="3" fill="#C0283C" />
        <rect x="21" y="23" width="6" height="19" fill="#E3B95A" />
        <rect x="9" y="23" width="30" height="3" fill="#000" opacity=".15" />
        <rect x="6" y="15" width="36" height="8" rx="2.5" fill="#D8344A" />
        <rect x="21" y="15" width="6" height="8" fill="#E3B95A" />
        <path d="M24 15 C18 6 11 9 15 14 C17 16 21 15.5 24 15 Z M24 15 C30 6 37 9 33 14 C31 16 27 15.5 24 15 Z" fill="#E3B95A" />
        <circle cx="24" cy="14.5" r="2.6" fill="#F0C96A" />
      </svg>
    </div>
  );
}
