import { createClient } from '@supabase/supabase-js';
import {
  setApiSecurityHeaders,
  getClientIp,
  isSameOriginAllowed,
  checkRateLimit,
  parseJsonBody,
  isValidEmail,
  verifyCaptchaChallenge,
} from './_lib/security.js';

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
    return res.status(403).json({ error: 'Cross-origin request rejected.' });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`contact:${clientIp}`, 6, 60_000);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: 'Too many requests. Please wait a minute before sending another message.',
    });
  }

  try {
    const body = parseJsonBody(req, 16_384);

    // Honeypot spam protection: silently succeed if hidden trap field is filled
    if (body.website && String(body.website).trim().length > 0) {
      return res.status(200).json({ ok: true });
    }

    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();

    if (fullName.length < 2 || fullName.length > 120) {
      return res.status(400).json({ error: 'Please enter your full name (2–120 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (subject.length < 2 || subject.length > 160) {
      return res.status(400).json({ error: 'Please enter a subject (2–160 characters).' });
    }
    if (message.length < 10 || message.length > 4000) {
      return res.status(400).json({ error: 'Please enter a message between 10 and 4,000 characters.' });
    }

    // Server-side HMAC-signed CAPTCHA verification
    const captchaCheck = verifyCaptchaChallenge({
      challengeToken: body.captchaToken,
      answer: body.captchaAnswer,
    });
    if (!captchaCheck.ok) {
      return res.status(captchaCheck.status).json({ error: captchaCheck.error });
    }

    const supabaseAdmin = getSupabaseAdmin();
    if (!supabaseAdmin) {
      return res.status(503).json({
        error:
          'Contact storage is not configured on this server yet. Add VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment settings.',
      });
    }

    const { error } = await supabaseAdmin.from('contact_messages').insert({
      full_name: fullName,
      email,
      subject,
      message,
      status: 'new',
    });

    if (error) {
      console.error('contact insert error:', error.message);
      return res.status(500).json({ error: 'Unable to save your message right now. Please try again.' });
    }

    return res.status(200).json({ ok: true, message: 'Message received successfully.' });
  } catch (err) {
    if (err?.statusCode === 400 || err?.statusCode === 413) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('contact handler error:', err?.message || err);
    return res.status(500).json({ error: 'Unexpected error while sending message.' });
  }
}
