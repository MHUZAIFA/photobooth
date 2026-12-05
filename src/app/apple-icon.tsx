import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const strip = (bg: string, rot: number, mid: string) => (
    <div
      style={{
        width: 52,
        height: 116,
        background: bg,
        border: "3px solid #2e2420",
        borderRadius: 4,
        transform: `rotate(${rot}deg)`,
        display: "flex",
        flexDirection: "column",
        padding: 5,
        gap: 4,
      }}
    >
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ flex: 1, background: i === 1 ? mid : "#e9dcc8", borderRadius: 2 }} />
      ))}
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, background: "#f5ede0", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
        {strip("#fffaf1", -7, "#e2a93b")}
        {strip("#c8452f", 6, "#fffaf1")}
      </div>
    ),
    size,
  );
}
