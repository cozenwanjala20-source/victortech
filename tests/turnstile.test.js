import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveTurnstileToken,
  wasTurnstileConsumed,
} from '../src/utils/turnstile.js';

test('uses the token submitted by the Turnstile form field', () => {
  assert.equal(resolveTurnstileToken('stale-callback-token', 'form-token'), 'form-token');
});

test('falls back to the callback token when the form field is unavailable', () => {
  assert.equal(resolveTurnstileToken('callback-token', null), 'callback-token');
});

test('rejects empty verification tokens', () => {
  assert.equal(resolveTurnstileToken('', '  '), '');
  assert.equal(resolveTurnstileToken(null, null), '');
});

test('resets Turnstile only when the server reports the token was consumed', () => {
  assert.equal(
    wasTurnstileConsumed(new Response(null, { headers: { 'X-Turnstile-Consumed': 'true' } })),
    true
  );
  assert.equal(wasTurnstileConsumed(new Response(null)), false);
});
