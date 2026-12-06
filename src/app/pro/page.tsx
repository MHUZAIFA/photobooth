import type { Metadata } from "next";
import { FrameSwatch } from "@/components/booth/FramePanel";
import { LayoutThumb } from "@/components/booth/LayoutPicker";
import { Icon } from "@/components/Icon";
import { PlanTable } from "@/components/PlanTable";
import { PriceTag } from "@/components/PriceTag";
import { ProCompare } from "@/components/ProCompare";
import { ProGate } from "@/components/ProUnlocked";
import { BuyButton, MyCode, RestoreForm } from "@/components/ProPanel";
import { isNewFrame } from "@/lib/drops";
import { FILTERS } from "@/lib/filters";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { isFreeGuide, POSES } from "@/lib/poses";
import { FREE_ALBUM_STRIPS, PRO_PRICE } from "@/lib/pricing";
import { TEXT_FONTS } from "@/lib/text";

export const metadata: Metadata = {
  title: "Pro unlock",
  description: `Every layout, frame and font for ${PRO_PRICE}, paid once. No subscription, nothing renews.`,
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
const proLayouts = LAYOUTS.filter((l) => l.pro);
const proFrames = [...FRAMES.filter((f) => f.pro)].sort((a, b) => Number(isNewFrame(b)) - Number(isNewFrame(a)));

const BENEFITS: { icon: Parameters<typeof Icon>[0]["name"]; title: string; body: string }[] = [
  { icon: "grid", title: `All ${LAYOUTS.length} layouts`, body: "Strips, grids, panoramas and more, for two people or a whole group." },
  { icon: "image", title: `All ${FRAMES.length} frames`, body: "Plus the new frames added every month, at no extra cost." },
  { icon: "check", title: "No “made with” line", body: "Your strips are just yours. Nothing printed along the bottom." },
  {
    icon: "bookmark",
    title: "Unlimited album",
    body: `Keep every strip you save, not just ${FREE_ALBUM_STRIPS}. They stay in My album until you delete them.`,
  },
  { icon: "ring", title: `${FILTERS.filter((f) => f.pro).length} trend filters`, body: "Digicam, disposable, night flash, film and more." },
  { icon: "star", title: `${TEXT_FONTS.filter((f) => f.pro).length} more fonts`, body: "Text colours, and words right on your photos." },
  {
    icon: "poses",
    title: `${POSES.filter((p) => !isFreeGuide(p.id)).length} pose guides`,
    body: "Line up with a silhouette in the camera, every pose included.",
  },
  { icon: "users", title: "Share it with your person", body: "Start a booth together and one other person gets Pro on their account too." },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "Is it really a one-time payment?",
    a: `Yes. You pay ${PRO_PRICE} once. There's no subscription, no trial that turns into a charge, and nothing renews.`,
  },
  { q: "Do I need an account?", a: "No. Pro works on this device right away. Sign in if you'd like it on every device you use, or use your restore code." },
  { q: "Do future frames cost extra?", a: "No. New frames arrive every month and they're all included." },
  {
    q: "How many strips can I keep?",
    a: `Signed in for free, your album keeps ${FREE_ALBUM_STRIPS} strips; after that, new ones last 24 hours. With Pro there's no limit, and they stay until you delete them.`,
  },
  {
    q: "Does the person I share a booth with have to pay?",
    a: "No. When you make a strip together, one other person gets Pro on their account too, for good.",
  },
  {
    q: "What if I change my mind?",
    a: CONTACT ? (
      <>
        Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and we&apos;ll sort it out. If a payment is refunded, Pro switches off.
      </>
    ) : (
      "Tell us with the feedback button and we'll sort it out. If a payment is refunded, Pro switches off."
    ),
  },
  { q: "Is checkout safe?", a: "Checkout runs on Stripe. We never see or store your card." },
];

export default function ProPage() {
  return (
    <ProGate>
      <div className="page section pro-page">
        <section className="pro-hero" aria-labelledby="pro-title">
          <div className="pro-hero-copy">
            <p className="pro-once-badge">One-time unlock</p>
            <h1 id="pro-title">Pay once. Keep Pro forever.</h1>
            <p className="lede">Every layout, frame, filter and font, an album with no limit, and nothing printed on your strips. No subscription, ever.</p>
            <div className="pro-buy">
              <PriceTag size="lg" />
              <BuyButton />
            </div>
            <ul className="pro-trust">
              <li>
                <Icon name="check" size={18} /> Charged once, never renews
              </li>
              <li>
                <Icon name="phone" size={18} /> Works on all your devices
              </li>
              <li>
                <Icon name="check" size={18} /> Secure checkout by Stripe
              </li>
            </ul>
          </div>
          <ProCompare />
        </section>

        <section className="pro-once" aria-label="How the price works">
          <div>
            <strong>{PRO_PRICE}</strong>
            <span>one payment</span>
          </div>
          <div>
            <strong>Never</strong>
            <span>renews or rebills</span>
          </div>
          <div>
            <strong>Every</strong>
            <span>new frame included</span>
          </div>
        </section>

        <section className="section" aria-labelledby="pro-get">
          <h2 id="pro-get">What you get</h2>
          <ul className="pro-benefits">
            {BENEFITS.map((b) => (
              <li key={b.title}>
                <span className="pro-benefit-icon">
                  <Icon name={b.icon} size={22} />
                </span>
                <strong>{b.title}</strong>
                <span>{b.body}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="pro-peek">
          <h2 id="pro-peek">A peek inside</h2>
          <div className="pro-peek" role="list">
            {proLayouts.map((l) => (
              <div key={l.id} className="pro-peek-item" role="listitem">
                <LayoutThumb layout={l} height={64} maxWidth={72} />
                <span>{l.name}</span>
              </div>
            ))}
            {proFrames.map((f) => (
              <div key={f.id} className="pro-peek-item" role="listitem">
                <FrameSwatch frame={f} />
                <span>
                  {f.name}
                  {isNewFrame(f) && <span className="new-tag"> (New)</span>}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="compare-plans">
          <h2 id="compare-plans">Free and Pro</h2>
          <PlanTable />
        </section>

        <section aria-labelledby="pro-faq">
          <h2 id="pro-faq">Questions</h2>
          <div className="pro-faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="section pro-final" aria-labelledby="pro-final-title">
          <h2 id="pro-final-title">Everything, for {PRO_PRICE}. Once.</h2>
          <p>No subscription. No renewals. Yours on every device.</p>
          <BuyButton />
        </section>

        <MyCode />

        <section id="restore" className="section pro-restore" aria-labelledby="restore-title" style={{ scrollMarginTop: "6rem" }}>
          <h2 id="restore-title">Already paid? Unlock this device</h2>
          <RestoreForm />
        </section>
      </div>
    </ProGate>
  );
}
