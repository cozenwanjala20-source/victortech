import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { setApiSecurityHeaders } from './_lib/security.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_WEBHOOK_BYTES = 256 * 1024;

function getSupabaseAdmin() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function readRawBody(req, maxBytes = MAX_WEBHOOK_BYTES) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    total += buf.length;
    if (total > maxBytes) {
      throw Object.assign(new Error('Webhook payload exceeds size limit.'), { statusCode: 413 });
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

// NOWPayments signs the JSON payload after recursively sorting object keys alphabetically
function sortObjectDeep(value) {
  if (Array.isArray(value)) return value.map(sortObjectDeep);
  if (value !== null && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortObjectDeep(value[key]);
        return acc;
      }, {});
  }
  return value;
}

function isValidNowPaymentsSignature(payload, signatureHeader, ipnSecret) {
  if (!signatureHeader || typeof signatureHeader !== 'string') return false;
  const sorted = sortObjectDeep(payload);
  const expected = crypto
    .createHmac('sha512', ipnSecret)
    .update(JSON.stringify(sorted))
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader.trim().toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function mapNowPaymentsStatus(status) {
  switch (String(status || '').toLowerCase()) {
    case 'finished':
      return 'success';
    case 'failed':
    case 'refunded':
      return 'failed';
    case 'expired':
      return 'abandoned';
    default:
      return 'pending';
  }
}

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!ipnSecret) {
    return res.status(503).json({ error: 'NOWPayments IPN secret is not configured.' });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Crypto payment records are not configured.' });
  }

  try {
    const rawBody = await readRawBody(req);
    const payload = JSON.parse(rawBody.toString('utf8'));
    const signature = req.headers['x-nowpayments-sig'];

    if (!isValidNowPaymentsSignature(payload, signature, ipnSecret)) {
      return res.status(401).json({ error: 'Invalid IPN signature.' });
    }

    const orderId = String(payload?.order_id || '').trim();
    if (!orderId || orderId.length < 6 || orderId.length > 120) {
      return res.status(400).json({ error: 'Invalid order_id in IPN payload.' });
    }

    const mappedStatus = mapNowPaymentsStatus(payload?.payment_status);
    const priceAmount = Number(payload?.price_amount);
    const priceCurrency = String(payload?.price_currency || 'USD').toUpperCase();
    const payCurrency = payload?.pay_currency ? String(payload.pay_currency).toLowerCase() : null;
    const externalPaymentId = payload?.payment_id ? String(payload.payment_id) : null;

    if (!Number.isFinite(priceAmount) || priceAmount <= 0 || priceCurrency.length !== 3) {
      return res.status(400).json({ error: 'Invalid payment amount or currency.' });
    }

    // Prevent duplicate overwrite once already confirmed as success
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from('support_payments')
      .select('amount, currency, payment_status, payment_provider')
      .eq('reference', orderId)
      .maybeSingle();
    if (lookupError) throw lookupError;

    if (existing?.payment_status === 'success') {
      return res.status(200).json({ received: true, duplicate: true });
    }
    if (!existing) {
      return res.status(404).json({ error: 'Crypto payment reference was not found.' });
    }
    if (
      existing.payment_provider !== 'nowpayments' ||
      Number(Number(existing.amount).toFixed(2)) !== Number(priceAmount.toFixed(2)) ||
      String(existing.currency).toUpperCase() !== priceCurrency
    ) {
      return res.status(400).json({ error: 'IPN payment does not match the original invoice.' });
    }

    const { error: updateError } = await supabaseAdmin
      .from('support_payments')
      .update({
        amount: priceAmount,
        currency: priceCurrency,
        payment_status: mappedStatus,
        payment_provider: 'nowpayments',
        external_payment_id: externalPaymentId,
        crypto_currency: payCurrency,
        channel: 'crypto',
        raw_event: `nowpayments.${String(payload?.payment_status || 'unknown').slice(0, 40)}`,
        verified_at: mappedStatus === 'success' ? new Date().toISOString() : null,
      })
      .eq('reference', orderId);
    if (updateError) throw updateError;

    return res.status(200).json({ received: true, status: mappedStatus });
  } catch (err) {
    if (err?.statusCode === 413) {
      return res.status(413).json({ error: err.message });
    }
    console.error('nowpayments-webhook error:', err?.message || err);
    return res.status(500).json({ error: 'IPN webhook processing failed.' });
  }
}
