import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ShieldCheck } from 'lucide-react';

const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let turnstileScriptPromise;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        turnstileScriptPromise = undefined;
        reject(new Error('Cloudflare Turnstile did not load correctly.'));
      }
    };
    script.onerror = () => {
      turnstileScriptPromise = undefined;
      script.remove();
      reject(new Error('Cloudflare Turnstile could not be loaded.'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export default function TurnstileWidget({ resetKey = 0, disabled = false, onChange }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [status, setStatus] = useState('Loading verification…');
  const [error, setError] = useState('');
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => {
    let active = true;
    onChange('');
    setError('');

    if (!siteKey) {
      setStatus('Turnstile is not configured.');
      setError('Payment verification is unavailable. Please try again later.');
      return () => {
        active = false;
      };
    }

    setStatus('Loading verification…');
    loadTurnstile()
      .then((turnstile) => {
        if (!active || !containerRef.current) return;

        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action: 'payment',
          theme: 'light',
          callback: (token) => {
            if (!active) return;
            setError('');
            setStatus('Verification complete.');
            onChange(token);
          },
          'expired-callback': () => {
            if (!active) return;
            onChange('');
            setStatus('Verification expired. Please complete it again.');
          },
          'error-callback': () => {
            if (!active) return;
            onChange('');
            setError('Turnstile could not verify this request. Please try again.');
          },
        });
      })
      .catch(() => {
        if (!active) return;
        setStatus('Verification unavailable.');
        setError('Unable to load payment verification. Check your connection and retry.');
      });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [onChange, resetKey, siteKey]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
        <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
        <span>Payment security verification</span>
      </div>

      <div
        ref={containerRef}
        aria-label="Cloudflare Turnstile verification"
        aria-live="polite"
        className={disabled ? 'pointer-events-none opacity-60' : ''}
      />

      {!error && <p className="text-xs text-slate-500">{status}</p>}

      {error && (
        <div
          role="alert"
          className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 text-red-600 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
