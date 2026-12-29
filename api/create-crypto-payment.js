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

const ALLOWED_PRICE_CURRENCIES = new Set(['USD', 'EUR', 'GBP', 'KES', 'NGN']);
const ALLOWED_PAY_CURRENCIES = new Set([
  'btc',
  'eth',
  'usdttrc20',
  'usdterc20',
  'sol',
  'ltc',
  'trx',
  'usdcerc20',
  'bnbmainnet',
]);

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
  const rate = checkRateLimit(`crypto-init:${clientIp}`, 8, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: 'Too many payment attempts. Please wait a minute and try again.',
    });
  }

  const apiKey = process.env.NOWPAYMENTS_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error:
        'NOWPayments is not configured on this server yet. Add NOWPAYMENTS_API_KEY in your deployment environment variables.',
    });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({
      error:
        'Crypto payment records are not configured. Add Supabase URL and service-role credentials before enabling checkout.',
    });
  }

  try {
    const body = parseJsonBody(req, 12_288);
    const rawAmount = Number(body.amount);
    const priceCurrency = String(body.currency || 'USD').trim().toUpperCase();
    const configuredPriceCurrency = String(
      process.env.NOWPAYMENTS_PRICE_CURRENCY || priceCurrency
    )
      .trim()
      .toUpperCase();

    if (!ALLOWED_PRICE_CURRENCIES.has(priceCurrency)) {
      return res.status(400).json({ error: 'Unsupported currency.' });
    }
    if (configuredPriceCurrency !== priceCurrency) {
      return res.status(503).json({
        error: 'The configured NOWPayments currency does not match the selected checkout currency.',
      });
    }

    if (
      !Number.isFinite(rawAmount) ||
      rawAmount <= 0 ||
      Math.abs(rawAmount * 100 - Math.round(rawAmount * 100)) > 1e-7 ||
      rawAmount > 1_000_000
    ) {
      return res.status(400).json({
        error: `Please enter a valid positive amount in ${priceCurrency}.`,
      });
    }

    const payCurrencyRaw = body.payCurrency ? String(body.payCurrency).trim().toLowerCase() : '';
    if (payCurrencyRaw && !ALLOWED_PAY_CURRENCIES.has(payCurrencyRaw)) {
      return res.status(400).json({ error: 'Unsupported cryptocurrency selected.' });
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

    const orderId = `VTS-NP-${Date.now()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const siteUrl = getCanonicalSiteUrl();

    const invoicePayload = {
      price_amount: Number(rawAmount.toFixed(2)),
      price_currency: priceCurrency.toLowerCase(),
      ...(payCurrencyRaw ? { pay_currency: payCurrencyRaw } : {}),
      order_id: orderId,
      order_description: 'Support contribution for Victor Tech Solution',
      ...(siteUrl
        ? {
            ipn_callback_url: `${siteUrl}/api/nowpayments-webhook`,
            success_url: `${siteUrl}/payment-success?provider=nowpayments&order_id=${encodeURIComponent(
              orderId
            )}`,
            cancel_url: `${siteUrl}/payment-failed?provider=nowpayments&reference=${encodeURIComponent(
              orderId
            )}`,
          }
        : {}),
    };

    const npResponse = await fetch('https://api.nowpayments.io/v1/invoice', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoicePayload),
      signal: AbortSignal.timeout(10_000),
    });

    const data = await npResponse.json();
    const invoiceUrl = data?.invoice_url;

    if (
      !npResponse.ok ||
      typeof invoiceUrl !== 'string' ||
      !/^https:\/\/nowpayments\.io\//.test(invoiceUrl)
    ) {
      return res.status(502).json({
        error: data?.message || 'Unable to create NOWPayments invoice right now.',
      });
    }

    // Store pending payment record server-side (metadata never echoed publicly)
    const { error: recordError } = await supabaseAdmin.from('support_payments').insert({
      reference: orderId,
      contributor_name: contributorName || null,
      contributor_email: rawEmail || null,
      message: message || null,
      amount: Number(rawAmount.toFixed(2)),
      currency: priceCurrency,
      payment_status: 'pending',
      payment_provider: 'nowpayments',
      external_payment_id: data?.id ? String(data.id) : null,
      crypto_currency: payCurrencyRaw || null,
      channel: 'crypto',
      raw_event: 'nowpayments.invoice.create',
    });
    if (recordError) {
      console.error('create-crypto-payment record error:', recordError.message);
      return res.status(503).json({
        error: 'Unable to save this crypto payment before checkout. Please try again shortly.',
      });
    }

    return res.status(200).json({
      invoice_url: invoiceUrl,
      order_id: orderId,
      amount: Number(rawAmount.toFixed(2)),
      currency: priceCurrency,
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('create-crypto-payment error:', err?.message || err);
    return res.status(500).json({ error: 'Unexpected server error while creating crypto invoice.' });
  }
}
