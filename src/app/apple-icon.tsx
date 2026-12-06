import { ImageResponse } from "next/og";
import { BRAND, logoDataUrl } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, background: BRAND.ink, display: "flex" }}>
        <img src={logoDataUrl({ size: 180, fg: BRAND.paper, bg: null, pad: 0.17 })} width={180} height={180} alt="" />
      </div>
    ),
    size,
  );
}
