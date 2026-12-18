import { ImageResponse } from "next/og";
import { giftIcon } from "@/lib/iconArt";

export const contentType = "image/png";

export function generateImageMetadata() {
  return [
    { id: "48", size: { width: 48, height: 48 }, contentType },
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
    { id: "maskable", size: { width: 512, height: 512 }, contentType }
  ];
}

export default async function Icon({ id }) {
  const key = await id;
  const size = key === "48" ? 48 : key === "192" ? 192 : 512;
  return new ImageResponse(giftIcon(size, key === "maskable" ? 0.2 : key === "48" ? 0.03 : 0.07), { width: size, height: size });
}
