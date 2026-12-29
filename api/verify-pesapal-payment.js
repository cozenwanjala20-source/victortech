import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
} from './_lib/security.js';
import {
  getPesapalConfig,
  getSupabaseAdmin,
  syncPesapalPayment,
} from './_lib/pesapal.js';

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ verified: false, error: 'Method not allowed.' });
  }
  if (!isSameOriginAllowed(req)) {
    return res.status(403).json({ verified: false, error: 'Cross-origin request rejected.' });
  }

  const rate = checkRateLimit(`pesapal-verify:${getClientIp(req)}`, 15, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      verified: false,
      error: 'Too many verification attempts. Please wait a moment and try again.',
    });
  }

  let config;
  try {
    config = getPesapalConfig();
  } catch (err) {
    return res.status(err?.statusCode || 503).json({
      verified: false,
      error: err.message,
    });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return res.status(503).json({
      verified: false,
      error: 'Payment records are not configured on this server yet.',
    });
  }

  try {
    const body = parseJsonBody(req, 4_096);
    const result = await syncPesapalPayment({
      admin,
      orderTrackingId: String(body.orderTrackingId || '').trim(),
      merchantReference: String(body.merchantReference || '').trim(),
      config,
    });

    if (result.paymentStatus === 'success') {
      return res.status(200).json({
        verified: true,
        provider: 'pesapal',
        payment: {
          reference: result.reference,
          amount: result.amount,
          currency: result.currency,
          paymentMethod: result.paymentMethod,
          verifiedAt: result.verifiedAt,
        },
      });
    }

    if (result.paymentStatus === 'pending') {
      return res.status(200).json({
        verified: false,
        pending: true,
        status: result.paymentStatus,
        error: 'Pesapal is still processing this transaction. Please check again shortly.',
      });
    }

    return res.status(200).json({
      verified: false,
      status: result.paymentStatus,
      error: 'Pesapal did not confirm this transaction as paid.',
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ verified: false, error: err.message });
    }
    console.error('verify-pesapal-payment error:', err?.message || err);
    return res.status(err?.statusCode || 500).json({
      verified: false,
      error:
        err?.statusCode === 502
          ? err.message
          : 'Unexpected server error while verifying Pesapal payment.',
    });
  }
}
