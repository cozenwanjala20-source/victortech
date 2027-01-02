import crypto from 'node:crypto';

const RATE_BUCKETS = new Map();
const USED_CHALLENGES = new Map();
const MAX_BUCKETS = 2000;
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getSigningSecret() {
  const configured = process.env.CAPTCHA_SECRET || process.env.SESSION_SECRET || '';
  if (configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

export function setApiSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json');
}

export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function isSameOriginAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    if (requestHost && originHost === requestHost) return true;

    const configuredSite = process.env.SITE_URL || process.env.APP_URL || '';
    if (configuredSite) {
      const siteHost = new URL(configuredSite).host.toLowerCase();
      if (originHost === siteHost) return true;
    }
    return false;
  } catch {
    return false;
  }
}

// Lightweight per-instance sliding-window rate limiter to slow down bursts.
export function checkRateLimit(key, limit = 10, windowMs = 60_000) {
  const now = Date.now();

  if (RATE_BUCKETS.size > MAX_BUCKETS) {
    for (const [bucketKey, timestamps] of RATE_BUCKETS.entries()) {
      const active = timestamps.filter((t) => now - t < windowMs);
      if (active.length === 0) RATE_BUCKETS.delete(bucketKey);
      else RATE_BUCKETS.set(bucketKey, active);
    }
  }

  const existing = (RATE_BUCKETS.get(key) || []).filter((t) => now - t < windowMs);
  if (existing.length >= limit) {
    RATE_BUCKETS.set(key, existing);
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - existing[0])) / 1000) };
  }

  existing.push(now);
  RATE_BUCKETS.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

export function parseJsonBody(req, maxBytes = 16_384) {
  if (req.body && typeof req.body === 'object') {
    const size = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (size > maxBytes) {
      throw Object.assign(new Error('Request payload is too large.'), { statusCode: 413 });
    }
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      throw Object.assign(new Error('Request payload is too large.'), { statusCode: 413 });
    }
    try {
      return JSON.parse(req.body || '{}');
    } catch {
      throw Object.assign(new Error('Invalid JSON request body.'), { statusCode: 400 });
    }
  }
  return {};
}

export function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  );
}

// ---------------------------------------------------------------------------
// Self-hosted HMAC-signed visual SVG CAPTCHA (zero third-party API keys)
// ---------------------------------------------------------------------------
const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CAPTCHA_TTL_SECONDS = 5 * 60; // 5 minutes

function hashCaptchaAnswer(answer, nonce) {
  const key = crypto
    .createHmac('sha256', getSigningSecret())
    .update('vts-captcha-answer-v1')
    .digest();
  return crypto
    .createHmac('sha256', key)
    .update(`${nonce}:${answer.trim().toUpperCase()}`)
    .digest('hex');
}

function escapeXml(str) {
  return String(str).replace(/[<>&'"]/g, (ch) => {
    switch (ch) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      default: return '&quot;';
    }
  });
}

function buildCaptchaSvgDataUrl(code) {
  const width = 200;
  const height = 64;
  const lines = [];
  for (let i = 0; i < 6; i += 1) {
    const x1 = crypto.randomInt(0, width);
    const y1 = crypto.randomInt(0, height);
    const x2 = crypto.randomInt(0, width);
    const y2 = crypto.randomInt(0, height);
    const opacity = (0.18 + crypto.randomInt(0, 22) / 100).toFixed(2);
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2563EB" stroke-opacity="${opacity}" stroke-width="1.5"/>`
    );
  }

  const dots = [];
  for (let i = 0; i < 24; i += 1) {
    const cx = crypto.randomInt(4, width - 4);
    const cy = crypto.randomInt(4, height - 4);
    const r = (0.8 + crypto.randomInt(0, 12) / 10).toFixed(1);
    dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#94A3B8" fill-opacity="0.45"/>`);
  }

  const letters = code.split('').map((ch, idx) => {
    const x = 28 + idx * 34 + crypto.randomInt(-3, 4);
    const y = 40 + crypto.randomInt(-6, 7);
    const rot = crypto.randomInt(-18, 19);
    const color = idx % 2 === 0 ? '#0F172A' : '#1D4ED8';
    return `<text x="${x}" y="${y}" fill="${color}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="28" font-weight="700" text-anchor="middle" transform="rotate(${rot} ${x} ${y})">${escapeXml(ch)}</text>`;
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" rx="10" fill="#F8FAFC"/>
    ${lines.join('')}
    ${dots.join('')}
    ${letters.join('')}
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export function createCaptchaChallenge() {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CAPTCHA_ALPHABET[crypto.randomInt(0, CAPTCHA_ALPHABET.length)];
  }
  const exp = Math.floor(Date.now() / 1000) + CAPTCHA_TTL_SECONDS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const answerHash = hashCaptchaAnswer(code, nonce);
  const payload = `${exp}.${nonce}.${answerHash}`;
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`vts-captcha-v1:${payload}`)
    .digest('base64url');

  return {
    challengeToken: `${payload}.${sig}`,
    imageUrl: buildCaptchaSvgDataUrl(code),
    expiresIn: CAPTCHA_TTL_SECONDS,
  };
}

export function verifyCaptchaChallenge({ challengeToken, answer }) {
  if (!challengeToken || typeof challengeToken !== 'string') {
    return { ok: false, status: 400, error: 'Missing CAPTCHA challenge. Please refresh and try again.' };
  }
  const cleanedAnswer = typeof answer === 'string' ? answer.trim().toUpperCase() : '';
  if (!cleanedAnswer || cleanedAnswer.length < 4 || cleanedAnswer.length > 10) {
    return { ok: false, status: 400, error: 'Please enter the characters shown in the CAPTCHA image.' };
  }

  const parts = challengeToken.split('.');
  if (parts.length !== 4) {
    return { ok: false, status: 400, error: 'Invalid CAPTCHA challenge token.' };
  }

  const [expStr, nonce, expectedHash, sig] = parts;
  const exp = Number(expStr);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(exp) || exp < nowSec) {
    return { ok: false, status: 403, error: 'CAPTCHA expired. Please complete the new challenge.' };
  }
  if (!/^[a-f0-9]{24}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(expectedHash)) {
    return { ok: false, status: 400, error: 'Malformed CAPTCHA challenge.' };
  }

  const payload = `${expStr}.${nonce}.${expectedHash}`;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`vts-captcha-v1:${payload}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expSigBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expSigBuf.length || !crypto.timingSafeEqual(sigBuf, expSigBuf)) {
    return { ok: false, status: 403, error: 'CAPTCHA signature verification failed.' };
  }

  // Single-use nonce replay protection (pruned opportunistically)
  if (USED_CHALLENGES.size > MAX_BUCKETS) {
    for (const [k, expiry] of USED_CHALLENGES.entries()) {
      if (expiry < nowSec) USED_CHALLENGES.delete(k);
    }
  }
  if (USED_CHALLENGES.has(nonce)) {
    return { ok: false, status: 403, error: 'This CAPTCHA was already used. Please solve a new one.' };
  }

  const submittedHash = hashCaptchaAnswer(cleanedAnswer, nonce);
  const hashBuf = Buffer.from(submittedHash, 'hex');
  const expHashBuf = Buffer.from(expectedHash, 'hex');
  if (hashBuf.length !== expHashBuf.length || !crypto.timingSafeEqual(hashBuf, expHashBuf)) {
    return { ok: false, status: 403, error: 'Incorrect CAPTCHA code. Please try again.' };
  }

  USED_CHALLENGES.set(nonce, exp);
  return { ok: true };
}

export async function verifyTurnstile({ token, expectedAction }) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return {
      ok: false,
      status: 503,
      error: 'Payment verification is not configured on this server.',
    };
  }
  if (typeof token !== 'string' || !token || token.length > 2048) {
    return {
      ok: false,
      status: 400,
      error: 'Please complete the payment security verification.',
    };
  }

  const body = new URLSearchParams({ secret, response: token });
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(8_000),
  });
  const result = await response.json();

  if (!response.ok || result?.success !== true || result?.action !== expectedAction) {
    return {
      ok: false,
      status: 403,
      error: 'Payment security verification failed. Please complete it again.',
    };
  }

  return { ok: true };
}

export function getCanonicalSiteUrl() {
  const raw = (process.env.SITE_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return raw;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return raw;
    }
    return '';
  } catch {
    return '';
  }
}

export const GATE_COOKIE_NAME = 'vts_gate';
export const GATE_TTL_SECONDS = 12 * 60 * 60; // 12 hours

function getGateSigningKey() {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update('vts-site-gate-signing-key-v2')
    .digest();
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function createGateToken() {
  const key = getGateSigningKey();
  const exp = Math.floor(Date.now() / 1000) + GATE_TTL_SECONDS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const sig = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyGateToken(token) {
  if (!token || typeof token !== 'string') return false;
  const key = getGateSigningKey();
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  if (!/^[a-f0-9]{24}$/.test(nonce)) return false;

  const expected = crypto
    .createHmac('sha256', key)
    .update(`${expStr}.${nonce}`)
    .digest('base64url');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const sigBuf = Buffer.from(sig, 'utf8');
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

export function setGateCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const attrs = [
    `${GATE_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${GATE_TTL_SECONDS}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(isProd ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}
