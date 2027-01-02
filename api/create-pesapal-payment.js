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

function getPesapalBaseUrl() {
  const environment = String(process.env.PESAPAL_ENVIRONMENT || 'sandbox').trim().toLowerCase();
  return environment === 'live'
    ? 'https://pay.pesapal.com/v3'
    : 'https://cybqa.pesapal.com/pesapalv3';
}

function getSupabaseAdmin() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function pesapalRequest(baseUrl, token, path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
    signal: AbortSignal.timeout(10_000),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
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
  const rate = checkRateLimit(`pesapal-init:${clientIp}`, 8, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many payment attempts. Please wait a minute.' });
  }

  const consumerKey = process.env.PESAPAL_CONSUMER_KEY;
  const consumerSecret = process.env.PESAPAL_CONSUMER_SECRET;
  if (!consumerKey || !consumerSecret) {
    return res.status(503).json({
      error: 'Pesapal is not configured on this server yet.',
    });
  }

  try {
    const body = parseJsonBody(req, 12_288);
    const rawAmount = Number(body.amount);
    const currency = String(body.currency || 'KES').trim().toUpperCase();
    if (currency !== 'KES' && currency !== 'USD' && currency !== 'UGX' && currency !== 'TZS') {
      return res.status(400).json({ error: 'Unsupported Pesapal currency.' });
    }
    if (!Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 10_000_000) {
      return res.status(400).json({ error: 'Please enter a valid positive Pesapal amount.' });
    }

    const contributorName = body.name ? String(body.name).trim().slice(0, 120) : '';
    const rawEmail = body.email ? String(body.email).trim().toLowerCase() : '';
    const rawPhone = body.phone ? String(body.phone).trim() : '';
    const smsConsent = body.smsConsent === true;
    const message = body.message ? String(body.message).trim().slice(0, 600) : '';
    if (rawEmail && !isValidEmail(rawEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if ((rawPhone && !/^\+[1-9]\d{7,14}$/.test(rawPhone)) || (smsConsent && !rawPhone)) {
      return res.status(400).json({
        error: 'Provide a valid international phone number to receive the thank-you SMS.',
      });
    }

    const turnstileCheck = await verifyTurnstile({
      token: body.turnstileToken,
      expectedAction: 'payment',
    });
    if (!turnstileCheck.ok) {
      return res.status(turnstileCheck.status).json({ error: turnstileCheck.error });
    }

    const baseUrl = getPesapalBaseUrl();
    const auth = await pesapalRequest(baseUrl, '', '/api/Auth/RequestToken', {
      method: 'POST',
      body: JSON.stringify({
        consumer_key: consumerKey,
        consumer_secret: consumerSecret,
      }),
    });
    const token = auth.data?.token;
    if (!auth.response.ok || !token) {
      return res.status(502).json({
        error: auth.data?.message || auth.data?.error || 'Unable to authenticate with Pesapal.',
      });
    }

    const ipnUrl = String(process.env.PESAPAL_IPN_URL || '').trim();
    let notificationId = String(process.env.PESAPAL_IPN_ID || '').trim();
    if (!notificationId) {
      if (!ipnUrl) {
        return res.status(503).json({
          error: 'Pesapal IPN URL is not configured on this server.',
        });
      }
      const ipn = await pesapalRequest(baseUrl, token, '/api/URLSetup/RegisterIPN', {
        method: 'POST',
        body: JSON.stringify({
          url: ipnUrl,
          ipn_notification_type: 1,
        }),
      });
      notificationId = ipn.data?.ipn_id || '';
      if (!ipn.response.ok || !notificationId) {
        return res.status(502).json({
          error: ipn.data?.message || ipn.data?.error || 'Unable to register the Pesapal IPN URL.',
        });
      }
    }

    const siteUrl = getCanonicalSiteUrl();
    if (!siteUrl) {
      return res.status(503).json({
        error: 'SITE_URL or APP_URL must be configured for Pesapal callbacks.',
      });
    }
    const reference = `VTS-PESAPAL-${Date.now()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const callbackUrl = `${siteUrl}/payment-success?provider=pesapal&reference=${encodeURIComponent(reference)}`;
    const nameParts = contributorName.split(/\s+/).filter(Boolean);

    const submit = await pesapalRequest(baseUrl, token, '/api/Transactions/SubmitOrderRequest', {
      method: 'POST',
      body: JSON.stringify({
        id: reference,
        currency,
        amount: Number(rawAmount.toFixed(2)),
        description: message || 'Contribution to Victor Tech Solution',
        callback_url: callbackUrl,
        notification_id: notificationId,
        billing_address: {
          email_address: rawEmail || 'supporter@victortechsolution.example',
          phone_number: rawPhone,
          country_code: '',
          first_name: nameParts[0] || 'Victor',
          last_name: nameParts.slice(1).join(' ') || 'Supporter',
          line_1: '',
          line_2: '',
          city: '',
          state: '',
          postal_code: '',
          zip_code: '',
        },
      }),
    });

    const redirectUrl = submit.data?.redirect_url;
    const orderTrackingId = submit.data?.order_tracking_id;
    if (
      !submit.response.ok ||
      typeof redirectUrl !== 'string' ||
      !/^https:\/\/(pay\.pesapal\.com|cybqa\.pesapal\.com)\//.test(redirectUrl)
    ) {
      return res.status(502).json({
        error: submit.data?.message || submit.data?.error || 'Unable to initialize Pesapal checkout.',
      });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (supabaseAdmin) {
      await supabaseAdmin.from('support_payments').upsert(
        {
          reference,
          contributor_name: contributorName || null,
          contributor_email: rawEmail || null,
          contributor_phone: smsConsent ? rawPhone : null,
          sms_consent: smsConsent,
          message: message || null,
          amount: Number(rawAmount.toFixed(2)),
          currency,
          payment_status: 'pending',
          payment_provider: 'pesapal',
          external_payment_id: orderTrackingId || null,
          channel: 'pesapal',
          raw_event: 'order.submit',
        },
        { onConflict: 'reference' }
      );
    }

    return res.status(200).json({
      redirect_url: redirectUrl,
      order_tracking_id: orderTrackingId,
      reference,
      amount: rawAmount,
      currency,
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('create-pesapal-payment error:', err?.message || err);
    return res.status(500).json({ error: 'Unexpected server error while creating Pesapal payment.' });
  }
}
