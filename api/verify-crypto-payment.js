import { createClient } from '@supabase/supabase-js';
import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
} from './_lib/security.js';

const ORDER_ID_PATTERN = /^VTS-NP-[A-Za-z0-9_-]{6,64}$/;
const NP_ID_PATTERN = /^[0-9]{4,24}$/;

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
  const rate = checkRateLimit(`crypto-verify:${clientIp}`, 15, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      verified: false,
      error: 'Too many verification attempts. Please wait a moment and try again.',
    });
  }

  try {
    const body = parseJsonBody(req, 4_096);
    const orderId = body.orderId ? String(body.orderId).trim() : '';
    const npPaymentId = body.paymentId ? String(body.paymentId).trim() : '';

    if (!orderId || !ORDER_ID_PATTERN.test(orderId)) {
      return res.status(400).json({ verified: false, error: 'Invalid crypto order reference.' });
    }
    if (npPaymentId && !NP_ID_PATTERN.test(npPaymentId)) {
      return res.status(400).json({ verified: false, error: 'Invalid NOWPayments payment ID.' });
    }
    if (!orderId && !npPaymentId) {
      return res.status(400).json({ verified: false, error: 'Missing payment reference.' });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        verified: false,
        error: 'Crypto payment records are not configured on this server yet.',
      });
    }

    // First check server-verified status in Supabase (updated by signed IPN webhook)
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from('support_payments')
      .select('reference, amount, currency, payment_status, payment_provider, crypto_currency, verified_at')
      .eq('reference', orderId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!existing || existing.payment_provider !== 'nowpayments') {
      return res.status(404).json({ verified: false, error: 'Crypto payment reference was not found.' });
    }

    if (existing.payment_status === 'success') {
      return res.status(200).json({
        verified: true,
        provider: 'nowpayments',
        payment: {
          reference: existing.reference,
          amount: Number(existing.amount),
          currency: existing.currency,
          cryptoCurrency: existing.crypto_currency,
          verifiedAt: existing.verified_at,
        },
      });
    }

    if (existing.payment_status === 'failed' || existing.payment_status === 'abandoned') {
      return res.status(200).json({
        verified: false,
        status: existing.payment_status,
        error: 'This crypto payment expired or did not complete.',
      });
    }

    // Optional live status lookup via NOWPayments API when paymentId & API key are available
    const apiKey = process.env.NOWPAYMENTS_API_KEY;
    if (apiKey && npPaymentId) {
      const npRes = await fetch(
        `https://api.nowpayments.io/v1/payment/${encodeURIComponent(npPaymentId)}`,
        {
          method: 'GET',
          headers: { 'x-api-key': apiKey },
          signal: AbortSignal.timeout(10_000),
        }
      );

      if (npRes.ok) {
        const tx = await npRes.json();
        const txStatus = String(tx?.payment_status || '').toLowerCase();
        const ref = String(tx?.order_id || '');
        const amount = Number(tx?.price_amount);
        const currency = String(tx?.price_currency || 'USD').toUpperCase();
        const payCurrency = tx?.pay_currency ? String(tx.pay_currency).toLowerCase() : null;

        if (ref !== orderId) {
          return res.status(400).json({
            verified: false,
            error: 'NOWPayments transaction does not match the requested order.',
          });
        }

        if (
          txStatus === 'finished' &&
          Number.isFinite(amount) &&
          amount > 0 &&
          Number(amount.toFixed(2)) === Number(Number(existing.amount).toFixed(2)) &&
          currency === String(existing.currency).toUpperCase()
        ) {
          const verifiedAt = new Date().toISOString();
          const { error: updateError } = await supabaseAdmin
            .from('support_payments')
            .update({
              amount,
              currency,
              payment_status: 'success',
              external_payment_id: String(tx.payment_id || npPaymentId),
              crypto_currency: payCurrency,
              channel: 'crypto',
              raw_event: 'nowpayments.verify',
              verified_at: verifiedAt,
            })
            .eq('reference', orderId);
          if (updateError) {
            throw updateError;
          }
          return res.status(200).json({
            verified: true,
            provider: 'nowpayments',
            payment: {
              reference: ref,
              amount,
              currency,
              cryptoCurrency: payCurrency,
              verifiedAt,
            },
          });
        }
        if (txStatus === 'finished') {
          return res.status(400).json({
            verified: false,
            error: 'NOWPayments transaction amount or currency does not match the invoice.',
          });
        }

        if (['waiting', 'confirming', 'confirmed', 'sending', 'partially_paid'].includes(txStatus)) {
          return res.status(200).json({
            verified: false,
            pending: true,
            status: txStatus,
            error: `Your crypto payment is currently "${txStatus}". It will be confirmed automatically once network confirmations complete.`,
          });
        }
      }
    }

    return res.status(200).json({
      verified: false,
      pending: true,
      error:
        'Your crypto transaction is still awaiting blockchain confirmation. Once confirmed by NOWPayments IPN, it will be recorded automatically.',
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ verified: false, error: err.message });
    }
    console.error('verify-crypto-payment error:', err?.message || err);
    return res.status(500).json({
      verified: false,
      error: 'Unexpected server error while checking crypto payment status.',
    });
  }
}
