import { ImageResponse } from "next/og";
import { BRAND, logoDataUrl } from "@/lib/brand";

const VARIANTS = { "192": { size: 192, pad: 0.17 }, "512": { size: 512, pad: 0.17 }, maskable: { size: 512, pad: 0.27 } } as const;
type Variant = keyof typeof VARIANTS;

export function generateStaticParams() {
  return Object.keys(VARIANTS).map((variant) => ({ variant }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ variant: string }> }) {
  const { variant } = await params;
  const v = VARIANTS[(variant in VARIANTS ? variant : "512") as Variant];
  const s = v.size;
  return new ImageResponse(
    (
      <div style={{ width: s, height: s, background: BRAND.ink, display: "flex" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain img */}
        <img src={logoDataUrl({ size: s, fg: BRAND.paper, bg: null, pad: v.pad })} width={s} height={s} alt="" />
      </div>
    ),
    { width: s, height: s },
  );
}
