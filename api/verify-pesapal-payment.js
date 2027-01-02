import { createClient } from '@supabase/supabase-js';
import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
  getCanonicalSiteUrl,
} from './_lib/security.js';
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
    return res.status(405).json({ verified: false, error: 'Method not allowed.' });
  }
  if (!isSameOriginAllowed(req)) {
    return res.status(403).json({ verified: false, error: 'Cross-origin request rejected.' });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`pesapal-verify:${clientIp}`, 15, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ verified: false, error: 'Too many verification attempts.' });
  }

  const consumerKey = process.env.PESAPAL_CONSUMER_KEY;
  const consumerSecret = process.env.PESAPAL_CONSUMER_SECRET;
  if (!consumerKey || !consumerSecret) {
    return res.status(503).json({
      verified: false,
      error: 'Pesapal verification is not configured on this server.',
    });
  }

  try {
    const body = parseJsonBody(req, 4_096);
    const reference = String(body.reference || '').trim();
    const orderTrackingId = String(body.orderTrackingId || '').trim();
    if (!/^VTS-PESAPAL-[A-Z0-9_-]{6,120}$/.test(reference) && !orderTrackingId) {
      return res.status(400).json({ verified: false, error: 'Invalid Pesapal payment reference.' });
    }

    const supabaseAdmin = getSupabaseAdmin();
    let trackingId = orderTrackingId;
    if (supabaseAdmin && reference) {
      const { data: existing } = await supabaseAdmin
        .from('support_payments')
        .select('reference, external_payment_id, amount, currency, payment_status, verified_at')
        .eq('reference', reference)
        .maybeSingle();
      if (existing?.payment_status === 'success') {
        await sendSupportThankYouSms(supabaseAdmin, reference);
        return res.status(200).json({
          verified: true,
          alreadyVerified: true,
          payment: {
            reference: existing.reference,
            amount: Number(existing.amount),
            currency: existing.currency,
            verifiedAt: existing.verified_at,
          },
        });
      }
      trackingId = trackingId || existing?.external_payment_id || '';
    }
    if (!trackingId) {
      return res.status(400).json({
        verified: false,
        pending: true,
        error: 'Pesapal is still creating this transaction. Please try again shortly.',
      });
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
      return res.status(502).json({ verified: false, error: 'Unable to authenticate with Pesapal.' });
    }

    const statusRes = await fetch(
      `${baseUrl}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(trackingId)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${auth.token}`,
        },
        signal: AbortSignal.timeout(10_000),
      }
    );
    const tx = await statusRes.json();
    if (!statusRes.ok) {
      return res.status(502).json({
        verified: false,
        error: tx?.message || 'Unable to verify this Pesapal transaction.',
      });
    }

    const statusCode = Number(tx?.status_code);
    const merchantReference = String(tx?.merchant_reference || reference).trim();
    const amount = Number(tx?.amount);
    const currency = String(tx?.currency || 'KES').toUpperCase();
    const isSuccess = statusCode === 1;
    const isPending = statusCode === 0;
    const isFailed = statusCode === 2 || statusCode === 3;

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(502).json({
        verified: false,
        error: 'Pesapal returned an invalid transaction amount.',
      });
    }

    if (supabaseAdmin && merchantReference) {
      await supabaseAdmin.from('support_payments').upsert(
        {
          reference: merchantReference,
          amount,
          currency,
          payment_status: isSuccess ? 'success' : isFailed ? 'failed' : 'pending',
          payment_provider: 'pesapal',
          external_payment_id: trackingId,
          channel: 'pesapal',
          raw_event: 'transaction.status',
          verified_at: isSuccess ? new Date().toISOString() : null,
        },
        { onConflict: 'reference' }
      );
    }

    if (isSuccess) {
      if (supabaseAdmin) {
        await sendSupportThankYouSms(supabaseAdmin, merchantReference);
      }
      return res.status(200).json({
        verified: true,
        payment: {
          reference: merchantReference,
          amount,
          currency,
          verifiedAt: new Date().toISOString(),
        },
      });
    }
    if (isPending) {
      return res.status(200).json({
        verified: false,
        pending: true,
        error: 'Pesapal has received this payment and is still confirming it.',
      });
    }
    return res.status(200).json({
      verified: false,
      failed: true,
      error: 'This Pesapal payment was not completed successfully.',
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ verified: false, error: err.message });
    }
    console.error('verify-pesapal-payment error:', err?.message || err);
    return res.status(500).json({ verified: false, error: 'Unexpected server error verifying Pesapal.' });
  }
}
