import { ImageResponse } from "next/og";

const VARIANTS = { "192": { size: 192, pad: 0.14 }, "512": { size: 512, pad: 0.14 }, maskable: { size: 512, pad: 0.26 } } as const;
type Variant = keyof typeof VARIANTS;

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

/** App icon drawn in code: two tilted photo strips on warm paper. */
export async function GET(_req: Request, { params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  const v = VARIANTS[(variant in VARIANTS ? variant : "512") as Variant];
  const s = v.size;
  const inner = s * (1 - v.pad * 2);
  const stripW = inner * 0.36;
  const stripH = inner * 0.78;
  const frame = (bg: string, rot: number, color: string) => (
    <div
      style={{
        width: stripW,
        height: stripH,
        background: bg,
        borderRadius: s * 0.02,
        transform: `rotate(${rot}deg)`,
        display: "flex",
        flexDirection: "column",
        padding: stripW * 0.1,
        gap: stripW * 0.08,
        boxShadow: "0 6px 14px rgba(0,0,0,0.25)",
        border: `${Math.max(2, s * 0.008)}px solid #2e2420`,
      }}
    >
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ flex: 1, background: i === 1 ? color : "#e9dcc8", borderRadius: s * 0.01 }} />
      ))}
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: s, height: s, background: "#f5ede0", display: "flex", alignItems: "center", justifyContent: "center", gap: inner * 0.04 }}>
        {frame("#fffaf1", -7, "#e2a93b")}
        {frame("#c8452f", 6, "#fffaf1")}
      </div>
    ),
    { width: s, height: s },
  );
}
