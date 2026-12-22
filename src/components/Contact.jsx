import { useState, useEffect, useCallback } from 'react';
import { Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { siteConfig, getWhatsAppUrl } from '../config/siteConfig.js';
import { SocialBrandIcon } from './SocialLinks.jsx';
import CaptchaWidget from './CaptchaWidget.jsx';

export default function Contact({ initialSubject = '', headingLevel = 'section' }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot spam protection
  const [captchaState, setCaptchaState] = useState({
    captchaToken: '',
    captchaAnswer: '',
    isLocalPreview: false,
    isLocalValid: false,
  });
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success' | 'error' | 'info', text: string }

  const handleCaptchaChange = useCallback((next) => {
    setCaptchaState(next);
    setErrors((prev) => ({ ...prev, captcha: undefined }));
  }, []);

  useEffect(() => {
    if (initialSubject) {
      setSubject(initialSubject);
    }
  }, [initialSubject]);

  function validate() {
    const next = {};
    if (fullName.trim().length < 2) {
      next.fullName = 'Please enter your full name.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (subject.trim().length < 2) {
      next.subject = 'Please add a short subject.';
    }
    if (message.trim().length < 10) {
      next.message = 'Please enter a message of at least 10 characters.';
    }
    if (!captchaState.captchaAnswer || captchaState.captchaAnswer.length < 4) {
      next.captcha = 'Please enter the characters shown in the CAPTCHA image.';
    } else if (captchaState.isLocalPreview && !captchaState.isLocalValid) {
      next.captcha = 'Incorrect CAPTCHA code. Please try again.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          website, // honeypot
          captchaToken: captchaState.captchaToken,
          captchaAnswer: captchaState.captchaAnswer,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setStatus({
          type: 'info',
          text: 'Your message passed validation. Deploy with /api/contact and Supabase environment variables to store submissions in the database.',
        });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setStatus({
          type: 'error',
          text: data?.error || 'Could not send your message. Please try again.',
        });
        return;
      }

      setStatus({
        type: 'success',
        text: 'Thank you for reaching out! Your message has been received and I will respond shortly.',
      });
      setFullName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setWebsite('');
      setErrors({});
    } catch {
      setStatus({
        type: 'info',
        text: 'Unable to reach the contact endpoint in this preview. Deploy on Vercel with Supabase configured to receive messages directly.',
      });
    } finally {
      setSubmitting(false);
      setCaptchaState({
        captchaToken: '',
        captchaAnswer: '',
        isLocalPreview: false,
        isLocalValid: false,
      });
      setCaptchaResetKey((k) => k + 1);
    }
  }

  const whatsAppUrl = getWhatsAppUrl();

  return (
    <section id="contact" className="py-20 sm:py-24 bg-slate-50/60 border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left column */}
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-blue-600">Contact</p>
            {headingLevel === 'page' ? (
              <h1 className="mt-2 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
                Let&apos;s build something useful together
              </h1>
            ) : (
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Let&apos;s work together
              </h2>
            )}
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              Have a website, custom web application, API integration, or Paystack checkout in mind? Share a quick overview and I will get back to you.
            </p>

            <div className="mt-8 pt-6 border-t border-slate-200 space-y-4">
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="flex items-center gap-3 text-sm font-medium text-slate-800 hover:text-blue-600 transition-colors"
              >
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white border border-slate-200">
                  <SocialBrandIcon id="email" className="w-5 h-5" />
                </span>
                <span>{siteConfig.contactEmail}</span>
              </a>

              {whatsAppUrl ? (
                <a
                  href={whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-sm font-medium text-slate-800 hover:text-emerald-700 transition-colors"
                >
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white border border-slate-200">
                    <SocialBrandIcon id="whatsapp" className="w-5 h-5" />
                  </span>
                  <span>Chat directly on WhatsApp</span>
                </a>
              ) : (
                <div className="flex items-center gap-3 text-sm text-slate-500">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white border border-slate-200">
                    <SocialBrandIcon id="whatsapp" className="w-5 h-5" />
                  </span>
                  <span>Add whatsappPhone in siteConfig.js for direct WhatsApp chat</span>
                </div>
              )}
            </div>
          </div>

          {/* Right form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="vt-card p-6 sm:p-8 space-y-5"
            >
              {/* Hidden honeypot field for spam bots */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Leave this field empty</label>
                <input
                  id="contact-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Full name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="vt-input mt-1.5"
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-red-600">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="vt-input mt-1.5"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-sm font-medium text-slate-700"
                >
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  maxLength={160}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Project inquiry or question"
                  className="vt-input mt-1.5"
                />
                {errors.subject && (
                  <p className="mt-1 text-xs text-red-600">{errors.subject}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-sm font-medium text-slate-700"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  maxLength={4000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell me about your goals, timeline, and what you need built..."
                  className="vt-input mt-1.5 resize-y"
                />
                {errors.message && (
                  <p className="mt-1 text-xs text-red-600">{errors.message}</p>
                )}
              </div>

              <div className="pt-1">
                <CaptchaWidget
                  resetKey={captchaResetKey}
                  disabled={submitting}
                  onChange={handleCaptchaChange}
                />
                {errors.captcha && (
                  <p className="mt-1.5 text-xs text-red-600">{errors.captcha}</p>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Protected with CAPTCHA, rate limiting, and server-side validation.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="vt-btn-primary px-6 py-3 text-sm cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </div>

              {status && (
                <div
                  role={status.type === 'error' ? 'alert' : 'status'}
                  className={`px-4 py-3 rounded-xl border text-sm flex items-start gap-2.5 ${
                    status.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : status.type === 'error'
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-blue-200 bg-blue-50 text-blue-900'
                  }`}
                >
                  {status.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        status.type === 'error' ? 'text-red-600' : 'text-blue-600'
                      }`}
                    />
                  )}
                  <span>{status.text}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
