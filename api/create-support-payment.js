import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
  isValidEmail,
  verifyTurnstile,
  getCanonicalSiteUrl,
} from './_lib/security.js';

const DEFAULT_MIN_AMOUNT = 0.01;
const ALLOWED_CURRENCIES = new Set(['KES', 'NGN', 'GHS', 'ZAR', 'USD']);

function getSupabaseAdmin() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!isSameOriginAllowed(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`pay-init:${clientIp}`, 8, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: 'Too many payment attempts. Please wait a minute and try again.',
    });
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return res.status(503).json({
      error:
        'Paystack is not configured on this server yet. Add PAYSTACK_SECRET_KEY in your deployment environment variables.',
    });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({
      error: 'Payment records are not configured. Add Supabase URL and service-role credentials.',
    });
  }

  try {
    const body = parseJsonBody(req, 12_288);
    const rawAmount = Number(body.amount);
    const currency = String(body.currency || 'KES').trim().toUpperCase();
    const configuredCurrency = String(process.env.PAYSTACK_CURRENCY || currency)
      .trim()
      .toUpperCase();

    if (!ALLOWED_CURRENCIES.has(currency)) {
      return res.status(400).json({ error: 'Unsupported currency.' });
    }
    if (configuredCurrency !== currency) {
      return res.status(503).json({
        error: 'The configured Paystack currency does not match the selected checkout currency.',
      });
    }

    const amountInMinorUnits = Math.round(rawAmount * 100);
    const minAmount = process.env.PAYSTACK_MIN_AMOUNT
      ? Number(process.env.PAYSTACK_MIN_AMOUNT)
      : DEFAULT_MIN_AMOUNT;
    if (
      !Number.isFinite(rawAmount) ||
      rawAmount < minAmount ||
      Math.abs(rawAmount * 100 - amountInMinorUnits) > 1e-7 ||
      amountInMinorUnits < 1 ||
      rawAmount > 10_000_000
    ) {
      return res.status(400).json({
        error: `Please enter a valid positive amount in ${currency}.`,
      });
    }

    const contributorName = body.name ? String(body.name).trim().slice(0, 120) : '';
    const rawEmail = body.email ? String(body.email).trim().toLowerCase() : '';
    const message = body.message ? String(body.message).trim().slice(0, 600) : '';

    if (rawEmail && !isValidEmail(rawEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const turnstileCheck = await verifyTurnstile({
      token: body.turnstileToken,
      expectedAction: 'payment',
    });
    if (!turnstileCheck.ok) {
      return res.status(turnstileCheck.status).json({ error: turnstileCheck.error });
    }
    res.setHeader('X-Turnstile-Consumed', 'true');

    // Paystack requires an email field to initialize checkout
    const paystackEmail = rawEmail || 'supporter@victortechsolution.example';

    // Generate cryptographically unique transaction reference
    const reference = `VTS-${Date.now()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

    // Derive canonical callback base strictly from validated SITE_URL/APP_URL
    const siteUrl = getCanonicalSiteUrl();
    const callbackUrl = siteUrl
      ? `${siteUrl}/payment-success?reference=${encodeURIComponent(reference)}`
      : undefined;

    const payload = {
      email: paystackEmail,
      amount: amountInMinorUnits,
      currency,
      reference,
      ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      metadata: {
        contributor_name: contributorName || null,
        contributor_email: rawEmail || null,
        message: message || null,
        source: 'victor-tech-solution-support',
      },
    };

    const paystackResponse = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    const data = await paystackResponse.json();
    const authUrl = data?.data?.authorization_url;
    if (
      !paystackResponse.ok ||
      !data?.status ||
      typeof authUrl !== 'string' ||
      !/^https:\/\/checkout\.paystack\.com\//.test(authUrl)
    ) {
      return res.status(502).json({
        error: data?.message || 'Unable to initialize Paystack transaction right now.',
      });
    }

    // Persist the pending transaction before returning the checkout URL.
    const { error: recordError } = await supabaseAdmin.from('support_payments').insert({
      reference,
      contributor_name: contributorName || null,
      contributor_email: rawEmail || null,
      message: message || null,
      amount: rawAmount,
      currency,
      payment_status: 'pending',
      raw_event: 'transaction.initialize',
    });
    if (recordError) {
      console.error('create-support-payment record error:', recordError.message);
      return res.status(503).json({
        error: 'Unable to save this payment before checkout. Please try again shortly.',
      });
    }

    return res.status(200).json({
      authorization_url: authUrl,
      reference: data.data.reference,
      amount: rawAmount,
      currency,
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('create-support-payment error:', err?.message || err);
    return res.status(500).json({ error: 'Unexpected server error while creating payment.' });
  }
}
