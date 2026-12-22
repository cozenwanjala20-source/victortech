import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
  verifyCaptchaChallenge,
  parseCookies,
  GATE_COOKIE_NAME,
  createGateToken,
  verifyGateToken,
  setGateCookie,
} from './_lib/security.js';

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method === 'GET') {
    const cookies = parseCookies(req);
    const verified = verifyGateToken(cookies[GATE_COOKIE_NAME]);
    return res.status(200).json({ verified });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ verified: false, error: 'Method not allowed.' });
  }

  if (!isSameOriginAllowed(req)) {
    return res.status(403).json({ verified: false, error: 'Cross-origin request rejected.' });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`site-gate:${clientIp}`, 15, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      verified: false,
      error: 'Too many verification attempts. Please wait a minute and try again.',
    });
  }

  try {
    const body = parseJsonBody(req, 4_096);
    const check = verifyCaptchaChallenge({
      challengeToken: body.captchaToken,
      answer: body.captchaAnswer,
    });

    if (!check.ok) {
      return res.status(check.status).json({ verified: false, error: check.error });
    }

    const token = createGateToken();
    setGateCookie(res, token);
    return res.status(200).json({ verified: true });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ verified: false, error: err.message });
    }
    console.error('verify-site-access error:', err?.message || err);
    return res.status(500).json({
      verified: false,
      error: 'Unexpected error during security verification.',
    });
  }
}
