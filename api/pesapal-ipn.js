import {
  setApiSecurityHeaders,
  getClientIp,
  checkRateLimit,
} from './_lib/security.js';
import {
  getPesapalConfig,
  getSupabaseAdmin,
  syncPesapalPayment,
} from './_lib/pesapal.js';

function getQueryValue(req, key) {
  const value = req.query?.[key];
  if (typeof value === 'string') return value;
  const requestUrl = new URL(req.url || '/', 'https://localhost');
  return requestUrl.searchParams.get(key) || '';
}

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const rate = checkRateLimit(`pesapal-ipn:${getClientIp(req)}`, 60, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many Pesapal notifications. Try again shortly.' });
  }

  let config;
  try {
    config = getPesapalConfig();
  } catch (err) {
    return res.status(err?.statusCode || 503).json({ error: err.message });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({ error: 'Payment records are not configured.' });
  }

  const orderTrackingId = getQueryValue(req, 'OrderTrackingId');
  const merchantReference = getQueryValue(req, 'OrderMerchantReference');
  const orderNotificationType = getQueryValue(req, 'OrderNotificationType') || 'IPNCHANGE';

  try {
    await syncPesapalPayment({ admin, orderTrackingId, merchantReference, config });
    return res.status(200).json({
      orderNotificationType,
      orderTrackingId,
      orderMerchantReference: merchantReference,
      status: 200,
    });
  } catch (err) {
    console.error('pesapal-ipn error:', err?.message || err);
    return res.status(err?.statusCode || 500).json({
      error: err?.statusCode === 502 ? err.message : 'Pesapal IPN processing failed.',
    });
  }
}
