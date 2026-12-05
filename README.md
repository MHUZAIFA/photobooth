# Side by Side

**A little photo booth, wherever you are.** Make photo-booth strips in the browser, either together on one device
or from far apart (you fill the left, they fill the right). Then download them or print at true size.
Installable as a PWA. Built with Next.js 16 and TypeScript.

- **Together mode:** everything happens in the browser. Photos are never uploaded.
- **Apart mode:** a private shared booth.
  - Each person fills their half from their own phone.
  - Photos live for at most 24 hours and can be deleted instantly.
- **Opt-in public gallery:**
  - Every person in the strip must agree.
  - A moderator approves each strip before it shows.
  - Anyone in it can take it down at any time.
- **Text step:**
  - Free: caption, a second line, three sizes, and date styles (`05 · 12 · 26`, `5 December 2026`, or custom).
  - Pro: extra fonts, text colours, and words on photos (bubble, tag or marker; 9 positions; 3 sizes).
  - In a shared booth, each person labels only their own squares. The server enforces this.
- **Site wording** for the home page and footer lives in `src/content/site.ts`, so it can be edited without touching layout code.
- **Look:** a "real booth machine" design (velvet curtain, chrome, marquee bulbs, sign lettering) with four themes: Chrome, Velvet, Midnight, Daylight.
- **14 layouts** (including arch and circle windows, a film roll and a contact sheet) and **20 frames**, with monthly frame "drops" managed in `src/lib/drops.ts`.
- **Pose guide** with 30 code-drawn illustrations; the camera shows them during the countdown.
- **Pro boosts:** a small "made with" line on free strips, Pro shared with your partner inside a shared booth, "New" badges for each month's drop, an optional launch-price anchor, and a "this is your strip with Pro" preview.
- **QR codes:**
  - A scan-for-digital-copy QR printed on strips.
  - "Send to my phone", an invite-a-friend QR, a Pro restore QR, and an "open on your phone" QR in the footer.
- **Optional accounts (Clerk):** signed-in people keep strips in an album until they delete them. Guest copies and Apart booths are deleted after 24 hours.
- **Rate us:** a widget bottom-left. Feedback is emailed with Resend and stored for `/admin`.
- **Free plus a one-time Pro unlock** through Stripe Checkout.
- **Extras:**
  - 4 app themes (Cream, Darkroom, Bubblegum, Sage)
  - a pose guide with "pose roulette"
  - pose prompts in the camera

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: the app runs without any of it
npm run dev                  # http://localhost:3000
```

With no storage variables set, the app uses **in-memory** Redis and Blob stores, so everything (including shared
booths and the gallery) works locally with zero accounts. Data resets when the dev server restarts.

The camera needs a secure context: `localhost` is fine; for testing on your phone over Wi-Fi use
`npx next dev --experimental-https`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build && npm start` | Production build and server |
| `npm test` | Unit and component tests (Vitest) |
| `npm run lint` | ESLint (Next + React compiler rules) |
| `npm run typecheck` | `tsc --noEmit` |

## Deploy to Vercel

1. Push this repo to GitHub and **Import** it in Vercel. The framework is detected automatically.
2. **Storage → Create → Blob**, then connect it to the project. This sets `BLOB_READ_WRITE_TOKEN`.
3. **Marketplace → Upstash → Redis**, then connect it to the project. This sets `KV_REST_API_URL` / `KV_REST_API_TOKEN`; both naming styles are supported.
4. Add the remaining environment variables (see `.env.example`):
   - `NEXT_PUBLIC_APP_URL`: your site URL
   - `LICENSE_SECRET`, `ADMIN_PASSWORD`, `CRON_SECRET`: run `openssl rand -base64 48` for each
   - Stripe values: follow **[STRIPE_SETUP.md](STRIPE_SETUP.md)**
   - `NEXT_PUBLIC_CONTACT_EMAIL`: shown on the Terms page for removal requests
5. Deploy. `vercel.json` registers a nightly cron (`/api/cron/cleanup`) that deletes expired shared-booth photos.
   Vercel sends `CRON_SECRET` automatically.

In production the app **refuses to start** risky paths with missing configuration, rather than quietly falling back.
For example:

- Without `LICENSE_SECRET`, cookies can't be signed.
- Without Redis or Blob configured, the app won't use memory stores on Vercel.

## Architecture

```text
src/
  app/                 Routes (App Router). Pages are static; data loads client-side or via API routes.
    api/
      sessions/…       Shared booths: create, read, settings, per-square upload/crop/delete, gallery consent
      gallery/…        Public list, one-device submission, manage/withdraw, image streaming
      admin/…          Moderator login + review queue
      checkout, pro/…  Stripe Checkout, claim, restore, status
      stripe/webhook   Payment + refund events
      cron/cleanup     Nightly deletion of expired photos
  components/booth/    The booth UI: preview canvas, pickers, camera, finish/print, sharing
  lib/                 Pure, shared domain logic (layouts, frames, poses, geometry, filters, render)
  server/              Server-only services (sessions, gallery, licences, crypto, rate limiting, storage adapters)
```

**Rendering.**

- Every strip is drawn with a single canvas renderer (`src/lib/render.ts`). Layout geometry is in inches, so the
  same code drives the live preview (at screen density), the 300 dpi download and the true-size print page.
- Frame patterns are procedural and seeded by frame id. That means both people in a shared booth see identical
  petals and stars.
- Filters are pixel math, not `ctx.filter`, so Safari matches Chrome.

**Shared booths ("Apart").**

How access works:

- Creating a booth returns two random 192-bit tokens: one for the creator (role `a`), one for the guest (role `b`).
- Only SHA-256 hashes are stored.
- Tokens travel in the URL **fragment** (`/s/{id}#k=…`), which browsers never send to servers or in `Referer`.
- On arrival the page saves the token to `localStorage` and strips it from the address bar.
- Every API call sends it as `Authorization: Bearer …`.
- A wrong token returns the same `404` as a missing booth, so booth ids can't be probed.

How the two people work together:

- Each layout says which squares belong to which person (`owners`), and the server enforces it.
- Photos are resized and re-encoded to JPEG **in the browser**, which also strips EXIF/GPS. The server only checks
  the JPEG magic bytes and the size, then stores the bytes untouched as a **private** Vercel Blob.
- Each device polls every 4 seconds (only while the tab is visible) to pick up the other person's squares.

How it expires:

- The Redis record expires after 24 hours. After that, photos can't be fetched by anyone.
- Blob `ttlDays: 1` plus the nightly cron erase the files.
- The creator can delete everything instantly.

**Gallery.**

- Statuses run `awaiting` (one of two people agreed) → `pending` (everyone agreed, waiting for a moderator) →
  `approved`. Rejected or withdrawn strips are deleted, photo included.
- Unapproved items auto-delete after 30 days.
- Each person gets a private manage token for withdrawal, saved on their device and copyable as a link.

**Pro.**

- Stripe Checkout (hosted) → `/api/pro/claim` verifies payment with Stripe → a restore code is stored in Redis →
  an HMAC-signed, httpOnly cookie is set.
- The webhook is the idempotent backup and handles full refunds by revoking the code.
- Pro items can be *previewed* by anyone. Download, print and gallery are gated in the UI, and shared booths are
  gated on the server.

## Security notes

- **Headers:**
  - strict CSP: no third-party scripts, `frame-ancestors 'none'`, `connect-src 'self'`
  - HSTS, `X-Content-Type-Options`, `Referrer-Policy`
  - `Permissions-Policy` limiting the camera to our own origin, and disabling the microphone and geolocation
- **Requests:**
  - Every state-changing API rejects cross-site `Origin` headers.
  - Inputs are validated with zod.
  - Request bodies are size-capped by streaming, without trusting `Content-Length`.
  - All ids are format-checked.
- **Rate limits:** per hashed IP on session creation, uploads, gallery submissions, checkout, restore and admin login.
  Raw IPs are never stored.
- **Secrets:** compared in constant time. Bearer tokens and passwords are compared via hashes.
- **Admin:** password login, an 8-hour signed `SameSite=Strict` cookie, and its own rate limit.
- **Isolation:** `server-only` guards keep secrets out of client bundles.

Known trade-off: Pro gating for local downloads happens in the browser, so a determined user could bypass it with
dev tools. That's normal for client-side tools at this price point. Shared booths enforce Pro on the server.

## Accessibility

- Semantic landmarks and a skip link.
- Every control has a visible label or an `aria-label`.
- The booth tabs are a proper `tablist` with arrow-key navigation.
- Layout, frame and filter pickers are native radio groups.
- Cropping works with sliders as well as drag, so it doesn't depend on a pointer.
- The camera announces each shot and its pose to screen readers.
- `prefers-reduced-motion` turns animations off. Focus rings are clearly visible in every theme.
- Text contrast targets WCAG AA in all four themes.

## Testing

- `npm test` runs 108 unit and component tests covering:
  - layout geometry, crop maths and filters
  - id and restore-code formats
  - session ownership rules and expiry
  - gallery consent states
  - licence races and refunds
  - signed-cookie tampering, rate limits and body caps
  - reducer behaviour, the theme switcher and the layout picker
- The project was also exercised end to end against a production build:
  - 69 API checks
  - a headless-Chrome run covering upload, fake-camera capture, a 600×1800 PNG download, the Pro gate, a two-browser
    shared booth, deletion, and theme persistence

## Product notes

See [RESEARCH.md](RESEARCH.md) for the market research behind the feature set and ideas for what to build next.
