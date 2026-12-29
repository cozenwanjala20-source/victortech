import crypto from 'node:crypto';
import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
  isValidEmail,
  verifyTurnstile,
} from './_lib/security.js';
import {
  getPesapalAccessToken,
  getPesapalConfig,
  getSupabaseAdmin,
  PESAPAL_REFERENCE_PATTERN,
  submitPesapalOrder,
} from './_lib/pesapal.js';

const ALLOWED_CURRENCIES = new Set(['KES', 'NGN', 'GHS', 'ZAR', 'USD']);

function isAllowedRedirectUrl(rawUrl, environment) {
  if (typeof rawUrl !== 'string') return false;
  try {
    const url = new URL(rawUrl);
    const expectedHost = environment === 'live' ? 'pay.pesapal.com' : 'cybqa.pesapal.com';
    return url.protocol === 'https:' && url.hostname === expectedHost;
  } catch {
    return false;
  }
}

function getBillingName(name) {
  const parts = String(name || 'Supporter').trim().split(/\s+/);
  return {
    first_name: (parts[0] || 'Supporter').slice(0, 80),
    last_name: parts.slice(1).join(' ').slice(0, 80),
  };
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

  const rate = checkRateLimit(`pesapal-init:${getClientIp(req)}`, 8, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: 'Too many payment attempts. Please wait a minute and try again.',
    });
  }

  let config;
  try {
    config = getPesapalConfig();
  } catch (err) {
    return res.status(err?.statusCode || 503).json({ error: err.message });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({
      error: 'Payment records are not configured. Add Supabase URL and service-role credentials.',
    });
  }

  try {
    const body = parseJsonBody(req, 12_288);
    const amount = Number(body.amount);
    const currency = String(body.currency || 'KES').trim().toUpperCase();
    const configuredCurrency = String(process.env.PESAPAL_CURRENCY || currency)
      .trim()
      .toUpperCase();

    if (!ALLOWED_CURRENCIES.has(currency)) {
      return res.status(400).json({ error: 'Unsupported Pesapal currency.' });
    }
    if (configuredCurrency !== currency) {
      return res.status(503).json({
        error: 'The configured Pesapal currency does not match the selected checkout currency.',
      });
    }
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7 ||
      amount > 10_000_000
    ) {
      return res.status(400).json({
        error: `Please enter a valid amount with no more than two decimal places in ${currency}.`,
      });
    }

    const email = String(body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email address is required for Pesapal checkout.' });
    }

    const turnstileCheck = await verifyTurnstile({
      token: body.turnstileToken,
      expectedAction: 'payment',
    });
    if (!turnstileCheck.ok) {
      return res.status(turnstileCheck.status).json({ error: turnstileCheck.error });
    }
    res.setHeader('X-Turnstile-Consumed', 'true');

    const reference = `VTS-PS-${Date.now()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const { first_name, last_name } = getBillingName(body.name);
    const countryCode = String(process.env.PESAPAL_COUNTRY_CODE || 'KE').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return res.status(503).json({ error: 'PESAPAL_COUNTRY_CODE must be a two-letter country code.' });
    }

    const token = await getPesapalAccessToken(config);
    const order = await submitPesapalOrder(
      token,
      {
        id: reference,
        currency,
        amount,
        description: 'Support contribution for Victor Tech Solution',
        callback_url: `${config.siteUrl}/payment-success?provider=pesapal`,
        notification_id: config.ipnId,
        billing_address: {
          email_address: email,
          phone_number: null,
          country_code: countryCode,
          first_name,
          middle_name: '',
          last_name,
          line_1: '',
          line_2: '',
          city: '',
          state: '',
          postal_code: null,
          zip_code: null,
        },
      },
      config
    );

    const trackingId = String(order?.order_tracking_id || '');
    const redirectUrl = order?.redirect_url;
    if (
      !PESAPAL_REFERENCE_PATTERN.test(String(order?.merchant_reference || '')) ||
      String(order.merchant_reference) !== reference ||
      !/^[A-Za-z0-9-]{8,80}$/.test(trackingId) ||
      !isAllowedRedirectUrl(redirectUrl, config.environment)
    ) {
      return res.status(502).json({ error: 'Pesapal returned an invalid checkout response.' });
    }

    const { error: recordError } = await admin.from('support_payments').insert({
      reference,
      contributor_name: String(body.name || '').trim().slice(0, 120) || null,
      contributor_email: email,
      message: String(body.message || '').trim().slice(0, 600) || null,
      amount,
      currency,
      payment_status: 'pending',
      payment_provider: 'pesapal',
      external_payment_id: trackingId,
      channel: 'pesapal',
      raw_event: 'pesapal.order.create',
    });
    if (recordError) {
      console.error('create-pesapal-payment record error:', recordError.message);
      return res.status(503).json({
        error: 'Unable to save this payment before checkout. Please try again shortly.',
      });
    }

    return res.status(200).json({
      authorization_url: redirectUrl,
      reference,
      orderTrackingId: trackingId,
      amount,
      currency,
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('create-pesapal-payment error:', err?.message || err);
    return res.status(err?.statusCode || 500).json({
      error:
        err?.statusCode === 502
          ? err.message
          : 'Unexpected server error while creating Pesapal checkout.',
    });
  }
}
