import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { siteConfig } from '../config/siteConfig.js';
import CaptchaWidget from './CaptchaWidget.jsx';

const PREVIEW_STORAGE_KEY = 'vts_preview_gate_passed';

export default function SecurityGate({ children }) {
  const [status, setStatus] = useState('checking'); // 'checking' | 'challenge' | 'verified'
  const [captchaState, setCaptchaState] = useState({
    captchaToken: '',
    captchaAnswer: '',
    isLocalPreview: false,
    isLocalValid: false,
  });
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  const handleCaptchaChange = useCallback((next) => {
    setCaptchaState(next);
    setError('');
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function checkExistingSession() {
      try {
        const res = await fetch('/api/verify-site-access', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });
        const contentType = res.headers.get('content-type') || '';

        if (!contentType.includes('application/json')) {
          // Static Vite preview (no serverless /api runtime)
          let passed = false;
          try {
            passed = sessionStorage.getItem(PREVIEW_STORAGE_KEY) === '1';
          } catch {
            passed = false;
          }
          if (!cancelled) {
            setStatus(passed ? 'verified' : 'challenge');
          }
          return;
        }

        const data = await res.json();
        if (!cancelled) {
          setStatus(res.ok && data?.verified === true ? 'verified' : 'challenge');
        }
      } catch {
        if (!cancelled) setStatus('challenge');
      }
    }

    checkExistingSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const { captchaToken, captchaAnswer, isLocalPreview, isLocalValid } = captchaState;
    if (!captchaAnswer || captchaAnswer.length < 4) {
      setError('Please enter the 5 characters shown in the CAPTCHA image.');
      return;
    }

    if (isLocalPreview) {
      if (!isLocalValid) {
        setError('Incorrect CAPTCHA code. Please try again.');
        setResetKey((k) => k + 1);
        return;
      }
      try {
        sessionStorage.setItem(PREVIEW_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setStatus('verified');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch('/api/verify-site-access', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          captchaToken,
          captchaAnswer,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError('Security verification service is unavailable. Please refresh and try again.');
        setResetKey((k) => k + 1);
        return;
      }

      const data = await res.json();
      if (!res.ok || !data?.verified) {
        setError(data?.error || 'Incorrect CAPTCHA code. Please solve the new challenge.');
        setResetKey((k) => k + 1);
        return;
      }

      setStatus('verified');
    } catch {
      setError('Network error while confirming security check. Please try again.');
      setResetKey((k) => k + 1);
    } finally {
      setVerifying(false);
    }
  }

  if (status === 'verified') {
    return children;
  }

  return (
    <div className="min-h-screen w-full bg-white flex flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md vt-card p-8 sm:p-10 text-center shadow-[0_18px_45px_-28px_rgba(15,23,42,0.18)]">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
          {status === 'checking' || verifying ? (
            <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
          ) : (
            <ShieldCheck className="w-7 h-7 text-blue-600" />
          )}
        </div>

        <p className="mt-5 font-display text-lg font-bold tracking-tight text-slate-900">
          {siteConfig.brandName}
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          {status === 'checking'
            ? 'Checking your connection'
            : verifying
              ? 'Verifying access…'
              : 'Verify you are human'}
        </h1>
        <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
          {status === 'checking'
            ? 'Please wait a moment while we confirm your security session.'
            : 'Complete the CAPTCHA below before entering the portfolio.'}
        </p>

        {status === 'challenge' && (
          <form onSubmit={handleSubmit} noValidate className="mt-6 text-left space-y-4">
            <CaptchaWidget
              resetKey={resetKey}
              disabled={verifying}
              onChange={handleCaptchaChange}
            />

            {error && (
              <div
                role="alert"
                className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2 text-left"
              >
                <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="vt-btn-primary w-full py-2.5 px-5 text-sm cursor-pointer"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying…</span>
                </>
              ) : (
                <>
                  <span>Verify &amp; Enter</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        <p className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500">
          Protected by server-verified CAPTCHA · {siteConfig.brandName}
        </p>
      </div>
    </div>
  );
}
