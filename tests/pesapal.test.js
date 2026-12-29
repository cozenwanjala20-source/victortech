import assert from 'node:assert/strict';
import test from 'node:test';
import createPesapalPayment from '../api/create-pesapal-payment.js';
import pesapalIpn from '../api/pesapal-ipn.js';
import verifyPesapalPayment from '../api/verify-pesapal-payment.js';

const environmentKeys = [
  'PESAPAL_CONSUMER_KEY',
  'PESAPAL_CONSUMER_SECRET',
  'PESAPAL_IPN_ID',
  'PESAPAL_ENVIRONMENT',
  'PESAPAL_CURRENCY',
  'SITE_URL',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'TURNSTILE_SECRET_KEY',
];

function setup(t, overrides = {}) {
  const previousEnvironment = Object.fromEntries(
    environmentKeys.map((key) => [key, process.env[key]])
  );
  const previousFetch = globalThis.fetch;
  Object.assign(process.env, {
    PESAPAL_CONSUMER_KEY: 'test-consumer-key',
    PESAPAL_CONSUMER_SECRET: 'test-consumer-secret',
    PESAPAL_IPN_ID: 'test-ipn-id',
    PESAPAL_ENVIRONMENT: 'sandbox',
    PESAPAL_CURRENCY: 'KES',
    SITE_URL: 'https://example.com',
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    TURNSTILE_SECRET_KEY: 'test-turnstile-secret',
  });

  const state = {
    payment: null,
    transaction: null,
    orderRequest: null,
    trackingId: '12345678-1234-1234-1234-123456789012',
  };

  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(String(input));
    if (url.hostname === 'challenges.cloudflare.com') {
      return Response.json({ success: true, action: 'payment' });
    }
    if (url.hostname === 'supabase.test') {
      if (options.method === 'POST') {
        state.payment = JSON.parse(options.body);
        return new Response(null, { status: 201 });
      }
      if (options.method === 'PATCH') {
        Object.assign(state.payment, JSON.parse(options.body));
        return new Response(null, { status: 204 });
      }
      return Response.json(state.payment);
    }
    if (url.pathname.endsWith('/Auth/RequestToken')) {
      return Response.json({ token: 'test-access-token' });
    }
    if (url.pathname.endsWith('/Transactions/SubmitOrderRequest')) {
      state.orderRequest = JSON.parse(options.body);
      state.transaction = {
        amount: state.orderRequest.amount,
        currency: state.orderRequest.currency,
        merchant_reference: state.orderRequest.id,
        status_code: 0,
        payment_status_description: 'Invalid',
      };
      return Response.json({
        merchant_reference: state.orderRequest.id,
        order_tracking_id: state.trackingId,
        redirect_url: `https://cybqa.pesapal.com/pesapalv3/iframe/${state.trackingId}`,
      });
    }
    if (url.pathname.endsWith('/Transactions/GetTransactionStatus')) {
      assert.equal(url.searchParams.get('orderTrackingId'), state.trackingId);
      return Response.json(state.transaction);
    }
    throw new Error(`Unexpected request to ${url}`);
  };

  t.after(() => {
    globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  return state;
}

function makeRequest(body = {}) {
  return {
    method: 'POST',
    headers: { origin: 'https://example.com', host: 'example.com' },
    socket: {},
    body,
  };
}

function makeResponse() {
  return {
    headers: {},
    setHeader(key, value) {
      this.headers[key] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function createPendingPayment(state) {
  const response = makeResponse();
  await createPesapalPayment(
    makeRequest({
      amount: 75,
      currency: 'KES',
      name: 'Test Supporter',
      email: 'supporter@example.com',
      turnstileToken: 'valid-turnstile-token',
    }),
    response
  );
  assert.equal(response.statusCode, 200, JSON.stringify(response.body));
  assert.equal(state.payment.payment_provider, 'pesapal');
  assert.equal(state.payment.payment_status, 'pending');
  return response.body;
}

test('creates Pesapal checkout and verifies a matching completed payment', async (t) => {
  const state = setup(t);
  const checkout = await createPendingPayment(state);

  assert.equal(checkout.authorization_url, `https://cybqa.pesapal.com/pesapalv3/iframe/${state.trackingId}`);
  assert.equal(state.orderRequest.notification_id, 'test-ipn-id');
  assert.equal(state.orderRequest.callback_url, 'https://example.com/payment-success?provider=pesapal');
  assert.equal(state.payment.external_payment_id, state.trackingId);

  state.transaction.status_code = 1;
  state.transaction.payment_status_description = 'Completed';
  state.transaction.payment_method = 'GOOGLEPAY';
  const response = makeResponse();
  await verifyPesapalPayment(
    makeRequest({
      orderTrackingId: checkout.orderTrackingId,
      merchantReference: checkout.reference,
    }),
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.verified, true);
  assert.equal(response.body.payment.paymentMethod, 'GOOGLEPAY');
  assert.equal(state.payment.payment_status, 'success');
});

test('uses verified Pesapal status for IPN acknowledgement and persistence', async (t) => {
  const state = setup(t);
  const checkout = await createPendingPayment(state);
  state.transaction.status_code = 1;
  state.transaction.payment_status_description = 'Completed';

  const request = {
    method: 'GET',
    headers: {},
    query: {
      OrderTrackingId: checkout.orderTrackingId,
      OrderMerchantReference: checkout.reference,
      OrderNotificationType: 'IPNCHANGE',
    },
    url: '/',
  };
  const response = makeResponse();
  await pesapalIpn(request, response);

  assert.equal(response.statusCode, 200, JSON.stringify(response.body));
  assert.equal(response.body.orderTrackingId, state.trackingId);
  assert.equal(state.payment.payment_status, 'success');
});

test('does not confirm a Pesapal transaction with a mismatched amount', async (t) => {
  const state = setup(t);
  const checkout = await createPendingPayment(state);
  state.transaction.amount = 1;
  state.transaction.status_code = 1;
  state.transaction.payment_status_description = 'Completed';

  const response = makeResponse();
  await verifyPesapalPayment(
    makeRequest({
      orderTrackingId: checkout.orderTrackingId,
      merchantReference: checkout.reference,
    }),
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.verified, false);
  assert.equal(state.payment.payment_status, 'pending');
});

test('does not verify a tracking ID belonging to a different Pesapal order', async (t) => {
  const state = setup(t);
  const checkout = await createPendingPayment(state);

  const response = makeResponse();
  await verifyPesapalPayment(
    makeRequest({
      orderTrackingId: '87654321-1234-1234-1234-123456789012',
      merchantReference: checkout.reference,
    }),
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.verified, false);
  assert.equal(state.payment.payment_status, 'pending');
});
