import { PRO_PRICE, PRO_REGULAR_PRICE } from "@/lib/pricing";

/** Price with an optional launch anchor: "$7.99 → $4.99 launch price". */
export function PriceTag({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`price-tag price-tag-${size}`}>
      {PRO_REGULAR_PRICE && (
        <s className="price-was" aria-label={`Regular price ${PRO_REGULAR_PRICE}`}>
          {PRO_REGULAR_PRICE}
        </s>
      )}
      <span className="price-now">{PRO_PRICE}</span>
      <span className="price-note">{PRO_REGULAR_PRICE ? "launch price · once" : "once, forever"}</span>
    </span>
  );
}
