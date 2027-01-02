import { useCallback, useEffect, useId, useState } from 'react';
import { RefreshCw, ShieldCheck, AlertCircle } from 'lucide-react';

const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function escapeXml(str) {
  return String(str).replace(/[<>&'"]/g, (ch) => {
    switch (ch) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      default:
        return '&quot;';
    }
  });
}

function secureRandomInt(min, maxExclusive) {
  const range = maxExclusive - min;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return min + (arr[0] % range);
  }
  return min + Math.floor(Math.random() * range);
}

// Local preview fallback SVG generator (used ONLY when /api/captcha-challenge is unreachable in static preview).
// Production Vercel deployments always fetch HMAC-signed challenges from /api/captcha-challenge.
function createPreviewCaptcha() {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CAPTCHA_ALPHABET[secureRandomInt(0, CAPTCHA_ALPHABET.length)];
  }

  const width = 200;
  const height = 64;
  const lines = [];
  for (let i = 0; i < 6; i += 1) {
    const x1 = secureRandomInt(0, width);
    const y1 = secureRandomInt(0, height);
    const x2 = secureRandomInt(0, width);
    const y2 = secureRandomInt(0, height);
    const opacity = (0.18 + secureRandomInt(0, 22) / 100).toFixed(2);
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2563EB" stroke-opacity="${opacity}" stroke-width="1.5"/>`
    );
  }

  const dots = [];
  for (let i = 0; i < 24; i += 1) {
    const cx = secureRandomInt(4, width - 4);
    const cy = secureRandomInt(4, height - 4);
    const r = (0.8 + secureRandomInt(0, 12) / 10).toFixed(1);
    dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#94A3B8" fill-opacity="0.45"/>`);
  }

  const letters = code.split('').map((ch, idx) => {
    const x = 28 + idx * 34 + secureRandomInt(-3, 4);
    const y = 40 + secureRandomInt(-6, 7);
    const rot = secureRandomInt(-18, 19);
    const color = idx % 2 === 0 ? '#0F172A' : '#1D4ED8';
    return `<text x="${x}" y="${y}" fill="${color}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="28" font-weight="700" text-anchor="middle" transform="rotate(${rot} ${x} ${y})">${escapeXml(ch)}</text>`;
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" rx="10" fill="#F8FAFC"/>
    ${lines.join('')}
    ${dots.join('')}
    ${letters.join('')}
  </svg>`;

  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }

  return {
    imageUrl: `data:image/svg+xml;base64,${window.btoa(binary)}`,
    previewCode: code,
  };
}

export default function CaptchaWidget({
  resetKey = 0,
  label = 'Security verification',
  disabled = false,
  onChange,
}) {
  const inputId = useId();
  const [imageUrl, setImageUrl] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [answer, setAnswer] = useState('');
  const [isLocalPreview, setIsLocalPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const emitChange = useCallback(
    (nextToken, nextAnswer, nextIsLocal, nextPreviewCode) => {
      if (!onChange) return;
      const normalized = nextAnswer.trim().toUpperCase();
      onChange({
        captchaToken: nextIsLocal ? '' : nextToken,
        captchaAnswer: normalized,
        isLocalPreview: nextIsLocal,
        isLocalValid: nextIsLocal && normalized.length > 0 && normalized === nextPreviewCode,
      });
    },
    [onChange]
  );

  const loadChallenge = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setAnswer('');

    try {
      const res = await fetch('/api/captcha-challenge', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';

      if (!contentType.includes('application/json')) {
        // Static Vite preview (no serverless /api runtime available)
        const local = createPreviewCaptcha();
        setIsLocalPreview(true);
        setChallengeToken('');
        setPreviewCode(local.previewCode);
        setImageUrl(local.imageUrl);
        emitChange('', '', true, local.previewCode);
        return;
      }

      const data = await res.json();
      if (!res.ok || !data?.challengeToken || !data?.imageUrl) {
        setLoadError(data?.error || 'Could not load CAPTCHA challenge. Please refresh.');
        setImageUrl('');
        setChallengeToken('');
        setPreviewCode('');
        setIsLocalPreview(false);
        emitChange('', '', false, '');
        return;
      }

      setIsLocalPreview(false);
      setPreviewCode('');
      setChallengeToken(data.challengeToken);
      setImageUrl(data.imageUrl);
      emitChange(data.challengeToken, '', false, '');
    } catch {
      // Network/preview fallback when serverless API is unreachable
      const local = createPreviewCaptcha();
      setIsLocalPreview(true);
      setChallengeToken('');
      setPreviewCode(local.previewCode);
      setImageUrl(local.imageUrl);
      emitChange('', '', true, local.previewCode);
    } finally {
      setLoading(false);
    }
  }, [emitChange]);

  useEffect(() => {
    loadChallenge();
  }, [loadChallenge, resetKey]);

  function handleAnswerChange(e) {
    const nextValue = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    setAnswer(nextValue);
    emitChange(challengeToken, nextValue, isLocalPreview, previewCode);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
        >
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span>{label}</span>
        </label>
        <button
          type="button"
          onClick={loadChallenge}
          disabled={loading || disabled}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50 cursor-pointer"
          aria-label="Refresh CAPTCHA code"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>New code</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="w-[200px] h-[64px] shrink-0 rounded-[10px] border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
          {loading ? (
            <span className="text-xs text-slate-400">Loading…</span>
          ) : imageUrl ? (
            <img
              src={imageUrl}
              alt="Security CAPTCHA characters"
              width={200}
              height={64}
              draggable={false}
              className="w-[200px] h-[64px] select-none object-contain"
            />
          ) : (
            <span className="text-xs text-red-600 px-2 text-center">Unavailable</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <input
            id={inputId}
            type="text"
            value={answer}
            onChange={handleAnswerChange}
            disabled={loading || disabled || !imageUrl}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={8}
            placeholder="Enter the 5 characters"
            className="vt-input font-mono text-base tracking-[0.22em] uppercase text-center sm:text-left"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Type the letters and numbers shown (not case-sensitive).
          </p>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 text-red-600 mt-0.5 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}
    </div>
  );
}
