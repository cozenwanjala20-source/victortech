import { createClient } from '@supabase/supabase-js';
import { setApiSecurityHeaders, getClientIp, checkRateLimit } from './_lib/security.js';
import { sendSupportThankYouSms } from './_lib/twilio.js';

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

export default async function handler(req, res) {
  setApiSecurityHeaders(res);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed.' });
  }

  const ipnIp = getClientIp(req);
  const rate = checkRateLimit(`pesapal-ipn:${ipnIp}`, 30, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ success: false, error: 'Rate limit exceeded.' });
  }

  try {
    const notification =
      req.body && typeof req.body === 'object'
        ? req.body
        : {};
    const trackingId = String(
      notification.order_tracking_id ||
      notification.OrderTrackingId ||
      req.query?.orderTrackingId ||
      ''
    ).trim();
    const merchantReference = String(
      notification.order_merchant_reference ||
      notification.OrderMerchantReference ||
      req.query?.orderMerchantReference ||
      ''
    ).trim();
    if (!trackingId) {
      return res.status(400).json({ success: false, error: 'Missing Pesapal tracking ID.' });
    }

    const consumerKey = process.env.PESAPAL_CONSUMER_KEY;
    const consumerSecret = process.env.PESAPAL_CONSUMER_SECRET;
    if (!consumerKey || !consumerSecret) {
      return res.status(503).json({ success: false, error: 'Pesapal is not configured.' });
    }

    const baseUrl = getPesapalBaseUrl();
    const authRes = await fetch(`${baseUrl}/api/Auth/RequestToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        consumer_key: consumerKey,
        consumer_secret: consumerSecret,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const auth = await authRes.json();
    if (!authRes.ok || !auth?.token) {
      return res.status(502).json({ success: false, error: 'Unable to authenticate with Pesapal.' });
    }

    const statusRes = await fetch(
      `${baseUrl}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(trackingId)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: `Bearer ${auth.token}` },
        signal: AbortSignal.timeout(10_000),
      }
    );
    const tx = await statusRes.json();
    if (!statusRes.ok) {
      return res.status(502).json({ success: false, error: 'Unable to retrieve Pesapal status.' });
    }

    const reference = String(tx?.merchant_reference || merchantReference).trim();
    const amount = Number(tx?.amount);
    const currency = String(tx?.currency || 'KES').toUpperCase();
    const statusCode = Number(tx?.status_code);
    const supabaseAdmin = getSupabaseAdmin();
    if (supabaseAdmin && reference && Number.isFinite(amount) && amount > 0) {
      await supabaseAdmin.from('support_payments').upsert(
        {
          reference,
          amount,
          currency,
          payment_status: statusCode === 1 ? 'success' : statusCode === 2 || statusCode === 3 ? 'failed' : 'pending',
          payment_provider: 'pesapal',
          external_payment_id: trackingId,
          channel: 'pesapal',
          raw_event: 'ipn.notification',
          verified_at: statusCode === 1 ? new Date().toISOString() : null,
        },
        { onConflict: 'reference' }
      );
      if (statusCode === 1) {
        await sendSupportThankYouSms(supabaseAdmin, reference);
      }
    }

    return res.status(200).json({ success: true, order_tracking_id: trackingId });
  } catch (err) {
    console.error('pesapal-ipn error:', err?.message || err);
    return res.status(500).json({ success: false, error: 'Unexpected Pesapal IPN error.' });
  }
}
