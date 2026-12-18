import { ImageResponse } from "next/og";
import { giftIcon } from "@/lib/iconArt";

// Pictures for phone notifications, drawn as shapes on the app's night-green background (no image files).
const ART = {
  gift: null,
  tree: <g><path d="M24 5 L36 21 H30 L39 32 H9 L18 21 H12 Z" fill="#2E8A64" /><rect x="21" y="32" width="6" height="7" rx="1" fill="#8A5A2B" /><circle cx="24" cy="5" r="3" fill="#F7D774" /><circle cx="19" cy="25" r="1.8" fill="#C0283C" /><circle cx="29" cy="28" r="1.8" fill="#E3B95A" /><circle cx="25" cy="17" r="1.6" fill="#C0283C" /></g>,
  bell: <g><path d="M24 7 C16 7 14 14 14 20 V28 L10 33 H38 L34 28 V20 C34 14 32 7 24 7 Z" fill="#E3B95A" /><circle cx="24" cy="36" r="3.6" fill="#C0283C" /><path d="M17 33 H31" stroke="#B8892B" strokeWidth="1.5" /></g>,
  chat: <g><path d="M8 11 a5 5 0 0 1 5-5 h22 a5 5 0 0 1 5 5 v14 a5 5 0 0 1 -5 5 h-13 l-8 7 v-7 h-1 a5 5 0 0 1 -5-5 z" fill="#FFFBF3" /><circle cx="17" cy="18" r="2.2" fill="#C0283C" /><circle cx="24" cy="18" r="2.2" fill="#1F5A44" /><circle cx="31" cy="18" r="2.2" fill="#E3B95A" /></g>,
  cake: <g><rect x="10" y="24" width="28" height="14" rx="3" fill="#FFFBF3" /><path d="M10 28 q3.5 3 7 0 t7 0 t7 0 t7 0" fill="none" stroke="#C0283C" strokeWidth="2.4" /><rect x="15" y="15" width="3" height="9" rx="1" fill="#E3B95A" /><rect x="22.5" y="15" width="3" height="9" rx="1" fill="#2E8A64" /><rect x="30" y="15" width="3" height="9" rx="1" fill="#C0283C" /><path d="M16.5 9 q2 3 0 5 q-2-2 0-5 M24 9 q2 3 0 5 q-2-2 0-5 M31.5 9 q2 3 0 5 q-2-2 0-5" fill="#F7D774" /></g>,
  star: <g><path d="M24 5 l5.6 11.6 12.6 1.8 -9.1 8.9 2.2 12.6 -11.3-6 -11.3 6 2.2-12.6 -9.1-8.9 12.6-1.8z" fill="#F7D774" /><circle cx="38" cy="8" r="1.6" fill="#FFFBF3" /><circle cx="9" cy="35" r="1.3" fill="#FFFBF3" /></g>,
  santa: <g><path d="M10 31 C12 15 22 8 32 10 C37 11 39 16 38 22 L34 20 C33 26 31 29 30 31 Z" fill="#C0283C" /><rect x="7" y="29" width="30" height="8" rx="4" fill="#FFFBF3" /><circle cx="38" cy="23" r="4" fill="#FFFBF3" /></g>
};

export function GET(request, { params }) {
  return params.then(({ name }) => {
    const size = 192;
    if (!ART[name]) return new ImageResponse(giftIcon(size, 0.07), { width: size, height: size });
    const pad = size * 0.12, g = size - 2 * pad;
    return new ImageResponse(
      <div style={{ width: size, height: size, display: "flex", position: "relative", background: "radial-gradient(circle at 50% 35%, #1B4D3B 0%, #0B231C 80%)" }}>
        <svg style={{ position: "absolute", left: pad, top: pad }} width={g} height={g} viewBox="4 4 40 40">{ART[name]}</svg>
      </div>, { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400" } });
  });
}
