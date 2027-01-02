# Victor Tech Solution — Developer Portfolio

A clean, responsive developer portfolio built with **React (JSX)**, **Vite**, **React Router**, **Tailwind CSS**, **Supabase**, **Paystack**, and **Vercel serverless functions**.

## Key Features

- Crisp white background, dark slate typography, and cobalt blue accents (light theme throughout).
- Prominent hero portrait slot ready for your uploaded photo at `public/images/victor-profile.jpg`.
- Editable central configuration file at `src/config/siteConfig.js` for stats, social links, WhatsApp number, services, skills, projects, and public business coordinates.
- Interactive project gallery with category filters, detail modal, and safe URL validation.
- Paystack support checkout wired to server-side endpoints:
  - `POST /api/create-support-payment`
  - `POST /api/verify-support-payment`
  - `POST /api/paystack-webhook` (HMAC-SHA512 signature verification + idempotent storage)
- Browser Geolocation distance calculator (**Find Victor**) using the Haversine formula with explicit user consent and Google Maps directions link.
- Validated contact form with honeypot spam protection (`POST /api/contact`).

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```
3. Add your real profile photograph at:
   ```
   public/images/victor-profile.jpg
   ```
4. Start the local dev server:
   ```bash
   npm run dev
   ```
   *(To run `/api/*` serverless functions locally, use `vercel dev`.)*

## Supabase Setup

1. Create a Supabase project.
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. View contact inquiries and verified support payments anytime directly in the Supabase Table Editor.

## Built-in CAPTCHA Protection

For the site-entry gate and contact form, the portfolio generates and verifies HMAC-SHA256 signed SVG CAPTCHA challenges on the server with single-use nonce replay protection. Payment checkout uses Cloudflare Turnstile instead; see [Turnstile Payment Verification](#turnstile-payment-verification).

1. For production on Vercel, set `CAPTCHA_SECRET` to a random 32+ character secret in **Project Settings → Environment Variables** so all serverless instances share the same signing key. Never prefix `CAPTCHA_SECRET` with `VITE_`.
2. Protected endpoints:
   - `GET /api/captcha-challenge` (issues short-lived 5-minute signed SVG challenge)
   - `GET/POST /api/verify-site-access` (pre-entry security gate issuing a signed `HttpOnly` cookie valid for 12 hours)
   - `POST /api/contact`

## Turnstile Payment Verification

Payment checkout uses Cloudflare Turnstile and validates each token server-side before creating a Paystack checkout or NOWPayments invoice.

1. Create a Turnstile widget in Cloudflare and allow the domains where the site is deployed.
2. Set `VITE_TURNSTILE_SITE_KEY` to the widget's site key and `TURNSTILE_SECRET_KEY` to its secret in your local environment and Vercel deployment settings. The site key is public; never prefix the secret with `VITE_`.
3. Restart the Vite dev server after setting the local site key. Payment creation is blocked until Turnstile is configured and completed.

## Paystack Setup

1. Create a Paystack account and obtain your **Secret Key** and **Public Key** (start with test keys).
2. Add `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_CURRENCY`, and `SITE_URL` in your Vercel project environment variables. Never prefix `PAYSTACK_SECRET_KEY` with `VITE_`.
3. Configure your Paystack webhook URL to:
   ```
   https://your-domain.com/api/paystack-webhook
   ```

## NOWPayments Crypto Setup

1. Create a NOWPayments account and generate an **API Key** and an **IPN Secret Key** in **Store Settings**.
2. Add `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, and `NOWPAYMENTS_PRICE_CURRENCY` (e.g. `USD`) in your Vercel project environment variables. Keep them strictly server-side (never prefix with `VITE_`).
3. Set your NOWPayments IPN callback URL to:
   ```
   https://your-domain.com/api/nowpayments-webhook
   ```
4. Payments are confirmed only after HMAC-SHA512 IPN signature verification (on recursively sorted payload keys) or server-side status verification.

## Twilio Thank-You SMS

1. Run the updated `supabase/schema.sql` in the Supabase SQL Editor to add SMS consent, phone, and delivery-status columns to `support_payments`.
2. Add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and either `TWILIO_MESSAGING_SERVICE_SID` or `TWILIO_FROM_NUMBER` to Vercel Environment Variables. Keep all Twilio credentials server-side; never use a `VITE_` prefix.
3. Supporters can optionally enter an international E.164 phone number (for example, `+254712345678`) and opt in to one thank-you SMS. SMS is sent only after the payment provider confirms success.
4. Delivery is claimed per payment to prevent duplicate messages from provider callbacks. Twilio delivery errors are logged and do not undo or fail an already confirmed payment.

## Vercel Deployment

1. Push this repository to GitHub.
2. Import the repository into Vercel.
3. Add all variables from `.env.example` in **Project Settings → Environment Variables**.
4. Deploy. `vercel.json` configures SPA routing, strict security headers (CSP, HSTS, Permissions-Policy), and keeps `/api/*` mapped to serverless functions with `Cache-Control: no-store`.
