import { createClient } from '@supabase/supabase-js';
import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
} from './_lib/security.js';

const REFERENCE_PATTERN = /^VTS-[A-Za-z0-9_-]{8,64}$/;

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
    return res.status(403).json({ verified: false, error: 'Cross-origin request rejected.' });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`pay-verify:${clientIp}`, 15, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      verified: false,
      error: 'Too many verification attempts. Please wait a moment and refresh.',
    });
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return res.status(503).json({
      verified: false,
      error: 'Paystack verification is not configured on this server yet.',
    });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({
      verified: false,
      error: 'Payment records are not configured on this server yet.',
    });
  }

  try {
    const body = parseJsonBody(req, 4_096);
    const reference = String(body.reference || '').trim();

    if (!REFERENCE_PATTERN.test(reference)) {
      return res.status(400).json({
        verified: false,
        error: 'Invalid transaction reference format.',
      });
    }

    // Fast idempotency check: return already-verified record without double processing
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from('support_payments')
      .select('reference, amount, currency, payment_status, verified_at')
      .eq('reference', reference)
      .maybeSingle();

    if (lookupError) {
      throw lookupError;
    }

    if (!existing) {
      return res.status(404).json({ verified: false, error: 'Payment reference was not found.' });
    }

    if (existing.payment_status === 'success') {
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

    // Verify directly with Paystack server-side API (never trust client query params)
    const verifyRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
        signal: AbortSignal.timeout(10_000),
      }
    );

    const payload = await verifyRes.json();
    if (!verifyRes.ok || !payload?.status || !payload?.data) {
      return res.status(400).json({
        verified: false,
        error: payload?.message || 'Unable to verify this transaction with Paystack.',
      });
    }

    const tx = payload.data;
    const isSuccess = tx.status === 'success';
    const amountMajor = Number(tx.amount) / 100;
    const currency = String(tx.currency || 'KES').toUpperCase();
    const verifiedAt = new Date().toISOString();
    const meta = tx.metadata && typeof tx.metadata === 'object' ? tx.metadata : {};

    if (!Number.isFinite(amountMajor) || amountMajor <= 0) {
      return res.status(400).json({
        verified: false,
        error: 'Transaction amount could not be validated.',
      });
    }

    if (
      String(tx.reference || '') !== reference ||
      Math.round(Number(existing.amount) * 100) !== Number(tx.amount) ||
      String(existing.currency).toUpperCase() !== currency
    ) {
      return res.status(400).json({
        verified: false,
        error: 'Transaction details do not match the original payment.',
      });
    }

    const recordStatus =
      tx.status === 'success'
        ? 'success'
        : tx.status === 'abandoned'
          ? 'abandoned'
          : 'failed';

    const { error: updateError } = await supabaseAdmin.from('support_payments').upsert(
      {
        reference,
        contributor_name: meta.contributor_name ? String(meta.contributor_name).slice(0, 120) : null,
        contributor_email: meta.contributor_email
          ? String(meta.contributor_email).slice(0, 254)
          : null,
        message: meta.message ? String(meta.message).slice(0, 600) : null,
        amount: amountMajor,
        currency,
        payment_status: recordStatus,
        channel: tx.channel ? String(tx.channel).slice(0, 40) : null,
        paystack_transaction_id: Number.isFinite(Number(tx.id)) ? Number(tx.id) : null,
        raw_event: 'transaction.verify',
        verified_at: isSuccess ? verifiedAt : null,
      },
      { onConflict: 'reference' }
    );
    if (updateError) {
      throw updateError;
    }

    if (!isSuccess) {
      return res.status(200).json({
        verified: false,
        status: tx.status,
        error: `Transaction status is ${tx.status}. Payment has not been confirmed.`,
      });
    }

    // Do not echo private contributor email or messages back to public responses
    return res.status(200).json({
      verified: true,
      payment: {
        reference,
        amount: amountMajor,
        currency,
        verifiedAt,
      },
    });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ verified: false, error: err.message });
    }
    console.error('verify-support-payment error:', err?.message || err);
    return res.status(500).json({
      verified: false,
      error: 'Unexpected server error while verifying transaction.',
    });
  }
}
