import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { setApiSecurityHeaders } from './_lib/security.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_WEBHOOK_BYTES = 256 * 1024;
const ALLOWED_CURRENCIES = new Set(['KES', 'NGN', 'GHS', 'ZAR', 'USD']);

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

function isValidPaystackSignature(rawBodyBuffer, signatureHeader, secretKey) {
  if (!signatureHeader || typeof signatureHeader !== 'string') return false;
  const expected = crypto
    .createHmac('sha512', secretKey)
    .update(rawBodyBuffer)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader.trim().toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return res.status(503).json({ error: 'Paystack secret key is not configured.' });
  }

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return res.status(503).json({ error: 'Payment records are not configured.' });
  }

  try {
    const rawBody = await readRawBody(req);
    const signature = req.headers['x-paystack-signature'];

    if (!isValidPaystackSignature(rawBody, signature, secretKey)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const event = JSON.parse(rawBody.toString('utf8'));
    if (event?.event !== 'charge.success' || !event?.data?.reference) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const tx = event.data;
    const reference = String(tx.reference).trim();
    const amountMajor = Number(tx.amount) / 100;
    const currency = String(tx.currency || 'KES').toUpperCase();

    if (
      reference.length < 6 ||
      reference.length > 120 ||
      !Number.isFinite(amountMajor) ||
      amountMajor <= 0 ||
      !ALLOWED_CURRENCIES.has(currency)
    ) {
      return res.status(400).json({ error: 'Invalid webhook transaction payload.' });
    }

    // Prevent duplicate processing of already-verified payments
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from('support_payments')
      .select('amount, currency, payment_status, payment_provider')
      .eq('reference', reference)
      .maybeSingle();
    if (lookupError) throw lookupError;

    if (existing?.payment_status === 'success') {
      return res.status(200).json({ received: true, duplicate: true });
    }
    if (!existing) {
      return res.status(404).json({ error: 'Payment reference was not found.' });
    }
    if (
      existing.payment_provider !== 'paystack' ||
      Math.round(Number(existing.amount) * 100) !== Number(tx.amount) ||
      String(existing.currency).toUpperCase() !== currency
    ) {
      return res.status(400).json({ error: 'Webhook transaction does not match the original payment.' });
    }

    const meta = tx.metadata && typeof tx.metadata === 'object' ? tx.metadata : {};

    const { error: updateError } = await supabaseAdmin
      .from('support_payments')
      .update({
        contributor_name: meta.contributor_name ? String(meta.contributor_name).slice(0, 120) : null,
        contributor_email: meta.contributor_email
          ? String(meta.contributor_email).slice(0, 254)
          : null,
        message: meta.message ? String(meta.message).slice(0, 600) : null,
        amount: amountMajor,
        currency,
        payment_status: 'success',
        channel: tx.channel ? String(tx.channel).slice(0, 40) : null,
        paystack_transaction_id: Number.isFinite(Number(tx.id)) ? Number(tx.id) : null,
        raw_event: 'charge.success',
        verified_at: new Date().toISOString(),
      })
      .eq('reference', reference);
    if (updateError) throw updateError;

    return res.status(200).json({ received: true, processed: true });
  } catch (err) {
    if (err?.statusCode === 413) {
      return res.status(413).json({ error: err.message });
    }
    console.error('paystack-webhook error:', err?.message || err);
    return res.status(500).json({ error: 'Webhook processing failed.' });
  }
}
