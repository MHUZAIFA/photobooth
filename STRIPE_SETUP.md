# Stripe setup for Side by Side

This is everything **you** need to do in Stripe so the one-time **Pro unlock** works. The code is already done.
Set aside about 20 minutes. Do it in test mode first, then repeat the key steps for live mode.

> Stripe's dashboard moves things around now and then. If a menu name below doesn't match exactly, use the
> search bar at the top of the dashboard: it finds every page by name.

---

## How payments work in this app (the short version)

1. A visitor taps **Unlock Pro**. Our server creates a **Stripe Checkout** session and sends them to Stripe's hosted payment page.
2. They pay on Stripe. **Card details never touch our server.**
3. Stripe sends them back to `/api/pro/claim`. Our server asks Stripe directly whether the payment went through, then:
   - creates a **restore code** (like `SBS-7K2Q-M9XD-4TRA`)
   - saves it in Redis
   - sets a signed, httpOnly cookie that unlocks Pro on that device
4. Stripe also calls our **webhook** (`/api/stripe/webhook`) as a backup, in case the visitor closes the tab before step 3.
5. If you **fully refund** a payment, the webhook switches that restore code off.

No accounts and no emails are stored by us. Stripe keeps the receipt and email.

---

## Step 1: Create and activate your Stripe account

1. Go to <https://dashboard.stripe.com/register> and sign up.
2. Confirm your email.
3. Under **Settings → Business**, fill in your business details:
   - business type (an individual / sole proprietor is fine)
   - your address
   - the bank account for payouts
   - identity verification

   You can build and test before this is approved, but you can't take real money until it is.
4. **Settings → Business → Public details**:
   - **Public business name**: `Side by Side` (or your own name)
   - **Statement descriptor**: what appears on card statements, e.g. `SIDEBYSIDE PHOTO`. Keep it recognisable; unfamiliar descriptors cause chargebacks.
   - **Support email / URL**: where buyers can reach you.

## Step 2: Work in test mode (sandbox) first

Make sure the dashboard is in **Test mode** (toggle top-right) or a **Sandbox**. Everything in steps 3–5 must be done
in test mode first. You'll redo steps 3–5 in live mode at the end. Test and live keys, prices and webhooks are
completely separate.

## Step 3: Create the product and price

1. Open **Product catalog → + Add product**.
2. Fill in:
   - **Name:** `Side by Side Pro`
   - **Description:** `Every layout and frame, forever. One-time unlock.`
   - **Image:** optional; a screenshot of a strip works nicely.
3. Under pricing choose **One-off** (not recurring) and enter the amount, e.g. **4.99 USD**.
4. Save. Open the price you just created and copy its **Price ID**. It starts with `price_...`.

   → This is your `STRIPE_PRO_PRICE_ID`.

5. If you choose a different amount, also set `NEXT_PUBLIC_PRO_PRICE_LABEL` (e.g. `€4.99`) so the website shows the same price.

## Step 4: Create an API key

You can use the standard **secret key**, but a **restricted key** is safer: if it ever leaked, it could only create checkouts.

1. Go to **Developers → API keys → + Create restricted key**.
2. **Name:** `side-by-side-web`.
3. Set **Checkout Sessions** to **Write**. That lets the app create sessions and read them back. Leave everything else as **None**.
4. Create it and copy the key. It starts with `rk_test_...`; in live mode it will be `rk_live_...`.

   → This is your `STRIPE_SECRET_KEY`.

> Never paste this key into front-end code, a chat, or a GitHub issue. It only goes into Vercel's environment variables
> and your local `.env.local` file (which git ignores).

## Step 5: Add the webhook endpoint

1. Go to **Developers → Webhooks → + Add endpoint** (in newer dashboards: **Workbench → Webhooks → Create an event destination**).
2. **Endpoint URL:** `https://YOUR-DOMAIN/api/stripe/webhook`
   - For example, `https://side-by-side.vercel.app/api/stripe/webhook`.
   - Use your real production domain once you have one.
3. Choose these events (only these):
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `charge.refunded`
4. Save, then open the endpoint and reveal its **Signing secret**. It starts with `whsec_...`.

   → This is your `STRIPE_WEBHOOK_SECRET`.

## Step 6: Put the values into Vercel

In your Vercel project, open **Settings → Environment Variables** and add these. Use test values for **Preview** and
live values for **Production**.

| Variable | Value |
| --- | --- |
| `STRIPE_SECRET_KEY` | `rk_test_...` or `sk_test_...` (live: `rk_live_...`) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` from step 5 |
| `STRIPE_PRO_PRICE_ID` | `price_...` from step 3 |
| `NEXT_PUBLIC_PRO_PRICE_LABEL` | e.g. `$4.99` |
| `NEXT_PUBLIC_APP_URL` | e.g. `https://side-by-side.vercel.app` (no trailing slash) |
| `LICENSE_SECRET` | output of `openssl rand -base64 48` |

Redeploy after changing variables. Vercel only reads them at build and start time.

## Step 7: Test the whole flow

1. Open your preview deployment and go to **/pro → Unlock Pro**.
2. On Stripe's page, use the test card:
   - **Card:** `4242 4242 4242 4242`
   - **Expiry:** any future date
   - **CVC:** any 3 digits
   - **Postcode:** any
3. You should land on **/pro/success** with a restore code, and Pro frames should now be unlocked in the booth.
4. In Stripe → **Developers → Webhooks → your endpoint**, the events should show **200** responses.
5. **Restore test:** open the site in a private window, go to **/pro → Already paid?**, paste the code, and Pro unlocks.
6. **Refund test:** in Stripe → **Payments**, open the test payment and click **Refund** (full amount). Reload **/pro** and Pro switches off.

Other useful test cards:

| Card | What it does |
| --- | --- |
| `4000 0025 0000 3155` | Requires 3-D Secure authentication |
| `4000 0000 0000 9995` | Declined (insufficient funds) |

### Testing on your own computer (optional)

Install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run:

```bash
stripe login
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

It prints a `whsec_...` secret just for local testing; put that into `.env.local` as `STRIPE_WEBHOOK_SECRET`.
Then run `npm run dev` in another terminal.

## Step 8: Go live

Once Stripe has activated your account:

1. Switch the dashboard to **Live mode**.
2. Repeat **step 3** (product and price), **step 4** (restricted key) and **step 5** (webhook pointing at your production domain).
3. Put the **live** values into Vercel's **Production** environment variables and redeploy.
4. Make one real purchase yourself, then refund it, to confirm everything is wired up.

## Nice extras in the dashboard (recommended)

- **Settings → Branding:** upload a logo and pick the accent colour `#c8452f`, so Checkout feels like part of the site.
- **Settings → Customer emails:** turn on **Successful payments**, so buyers get a receipt. Their receipt is their proof of purchase if they lose the restore code.
- **Settings → Payment methods:** turn on Apple Pay, Google Pay and Link for faster checkout on phones.
- **Stripe Tax** (optional): if you need to collect VAT or sales tax, enable it, then add `automatic_tax: { enabled: true }` in `src/app/api/checkout/route.ts`.
- **Promotion codes:** already allowed at checkout. Create codes under **Product catalog → Coupons**.

## Support playbook

- **"I lost my restore code":** ask for their Stripe receipt or the email they paid with. In Stripe → **Payments**, search by email and open the payment.
  - Copy the **Checkout Session ID** (`cs_...`).
  - In your Upstash Redis console, run `GET sbs:lic:sid:cs_...`. It returns their code.
- **Refund requests:** refund the **full amount** from the payment page and the code switches off automatically. Partial refunds leave Pro on.
- **Decide and publish your refund policy.** The site currently promises nothing specific. Add it to the Terms page (`src/app/terms/page.tsx`).
