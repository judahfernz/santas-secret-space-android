import { ImageResponse } from "next/og";
import { giftIcon } from "@/lib/iconArt";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(giftIcon(180, 0.12), size);
}
