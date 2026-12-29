import { createClient } from '@supabase/supabase-js';
import { getCanonicalSiteUrl } from './security.js';

export const PESAPAL_REFERENCE_PATTERN = /^VTS-PS-[A-Za-z0-9_-]{6,64}$/;

function createError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

export function getPesapalConfig() {
  const consumerKey = process.env.PESAPAL_CONSUMER_KEY;
  const consumerSecret = process.env.PESAPAL_CONSUMER_SECRET;
  const ipnId = process.env.PESAPAL_IPN_ID;
  const environment = String(process.env.PESAPAL_ENVIRONMENT || 'sandbox')
    .trim()
    .toLowerCase();
  const siteUrl = getCanonicalSiteUrl();

  if (!consumerKey || !consumerSecret || !ipnId || !siteUrl) {
    throw createError(
      'Pesapal requires consumer credentials, an IPN ID, and SITE_URL to be configured.',
      503
    );
  }

  if (environment !== 'sandbox' && environment !== 'live') {
    throw createError('PESAPAL_ENVIRONMENT must be either "sandbox" or "live".', 503);
  }

  const apiBaseUrl =
    environment === 'live'
      ? 'https://pay.pesapal.com/v3/api'
      : 'https://cybqa.pesapal.com/pesapalv3/api';

  return { apiBaseUrl, consumerKey, consumerSecret, ipnId, siteUrl, environment };
}

export function getSupabaseAdmin() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function requestJson(url, options) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(10_000),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw createError('Pesapal returned an invalid response.', 502);
  }
  if (!response.ok || data?.error) {
    throw createError(data?.message || data?.error?.message || 'Pesapal request failed.', 502);
  }
  return data;
}

export async function getPesapalAccessToken(config = getPesapalConfig()) {
  const data = await requestJson(`${config.apiBaseUrl}/Auth/RequestToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      consumer_key: config.consumerKey,
      consumer_secret: config.consumerSecret,
    }),
  });
  if (typeof data?.token !== 'string' || !data.token) {
    throw createError('Pesapal did not return an access token.', 502);
  }
  return data.token;
}

export async function submitPesapalOrder(token, payload, config = getPesapalConfig()) {
  return requestJson(`${config.apiBaseUrl}/Transactions/SubmitOrderRequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

export function mapPesapalStatus(statusCode) {
  switch (Number(statusCode)) {
    case 1:
      return 'success';
    case 0:
    case 2:
    case 3:
      return 'failed';
    default:
      return 'pending';
  }
}

export async function syncPesapalPayment({
  admin,
  orderTrackingId,
  merchantReference,
  config = getPesapalConfig(),
}) {
  if (!PESAPAL_REFERENCE_PATTERN.test(merchantReference)) {
    throw createError('Invalid Pesapal merchant reference.', 400);
  }
  if (typeof orderTrackingId !== 'string' || !/^[A-Za-z0-9-]{8,80}$/.test(orderTrackingId)) {
    throw createError('Invalid Pesapal order tracking ID.', 400);
  }

  const { data: existing, error: lookupError } = await admin
    .from('support_payments')
    .select('reference, amount, currency, payment_status, payment_provider, external_payment_id')
    .eq('reference', merchantReference)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (!existing || existing.payment_provider !== 'pesapal') {
    throw createError('Pesapal payment reference was not found.', 404);
  }
  if (String(existing.external_payment_id || '') !== orderTrackingId) {
    throw createError('Pesapal tracking ID does not match the original payment.', 400);
  }

  const token = await getPesapalAccessToken(config);
  const statusUrl = new URL(`${config.apiBaseUrl}/Transactions/GetTransactionStatus`);
  statusUrl.searchParams.set('orderTrackingId', orderTrackingId);
  const transaction = await requestJson(statusUrl, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });

  const amount = Number(transaction?.amount);
  const currency = String(transaction?.currency || '').toUpperCase();
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    Number(amount.toFixed(2)) !== Number(Number(existing.amount).toFixed(2)) ||
    currency !== String(existing.currency).toUpperCase() ||
    (transaction?.merchant_reference &&
      String(transaction.merchant_reference) !== merchantReference)
  ) {
    throw createError('Pesapal transaction does not match the original payment.', 400);
  }

  const paymentStatus = mapPesapalStatus(transaction.status_code);
  const verifiedAt = paymentStatus === 'success' ? new Date().toISOString() : null;
  const { error: updateError } = await admin
    .from('support_payments')
    .update({
      payment_status: paymentStatus,
      channel: transaction.payment_method ? String(transaction.payment_method).slice(0, 40) : null,
      raw_event: `pesapal.${String(transaction.payment_status_description || paymentStatus).slice(0, 40)}`,
      verified_at: verifiedAt,
    })
    .eq('reference', merchantReference);
  if (updateError) throw updateError;

  return {
    reference: merchantReference,
    orderTrackingId,
    amount: Number(existing.amount),
    currency: existing.currency,
    paymentMethod: transaction.payment_method
      ? String(transaction.payment_method).slice(0, 40)
      : null,
    paymentStatus,
    verifiedAt,
  };
}
