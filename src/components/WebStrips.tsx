import Image from "next/image";
import { licenseUrl, WEB_STRIP_GROUPS, WEB_STRIPS, type WebStrip } from "@/content/webStrips";

function shapeOf(strip: WebStrip): "strip" | "photo" | "wide" {
  const ratio = strip.height / strip.width;
  if (ratio >= 2.2) return "strip";
  if (ratio < 0.8) return "wide";
  return "photo";
}

const SIZES = { strip: "130px", photo: "240px", wide: "(max-width: 760px) 92vw, 720px" };

function StripCard({ strip }: { strip: WebStrip }) {
  const shape = shapeOf(strip);
  return (
    <figure className={`web-strip ${shape}`}>
      <a href={strip.source} target="_blank" rel="noopener noreferrer" className="web-strip-img">
        <Image src={strip.file} alt={strip.alt} width={strip.width} height={strip.height} sizes={SIZES[shape]} />
      </a>
      <figcaption>
        <span>{strip.caption}</span>
        <small>
          {strip.author} ·{" "}
          <a href={licenseUrl(strip.license)} target="_blank" rel="noopener noreferrer">
            {strip.license}
          </a>
        </small>
      </figcaption>
    </figure>
  );
}

export function WebStrips() {
  return (
    <section className="web-strips" aria-labelledby="web-strips-title">
      <header className="section-head">
        <span className="eyebrow">Booth photos through the years</span>
        <h2 id="web-strips-title">Couples, friends and families, squeezing in for a hundred years</h2>
        <p className="muted">
          Real booth photos from old arcades and street booths, shared openly on Wikimedia Commons. They weren&apos;t made
          with Side by Side; they&apos;re here for inspiration. Tap one to see where it came from.
        </p>
      </header>
      {WEB_STRIP_GROUPS.map((group) => {
        const items = WEB_STRIPS.filter((s) => s.group === group.id);
        if (items.length === 0) return null;
        return (
          <section key={group.id} className="web-strip-group" aria-labelledby={`web-strips-${group.id}`}>
            <h3 id={`web-strips-${group.id}`}>{group.title}</h3>
            <div className="web-strip-row">
              {items.map((s) => (
                <StripCard key={s.file} strip={s} />
              ))}
            </div>
          </section>
        );
      })}
    </section>
  );
}
