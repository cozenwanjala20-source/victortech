import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  createCaptchaChallenge,
} from './_lib/security.js';

export default async function handler(req, res) {
  setApiSecurityHeaders(res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  if (!isSameOriginAllowed(req)) {
    return res.status(403).json({ error: 'Cross-origin request rejected.' });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`captcha-gen:${clientIp}`, 30, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: 'Too many CAPTCHA requests. Please wait a moment and try again.',
    });
  }

  const challenge = createCaptchaChallenge();
  return res.status(200).json(challenge);
}
