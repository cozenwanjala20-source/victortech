import { useCallback, useState } from 'react';
import {
  Heart,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Lock,
  CreditCard,
  Coins,
  Landmark,
} from 'lucide-react';
import { siteConfig, formatCurrency } from '../config/siteConfig.js';
import TurnstileWidget from './TurnstileWidget.jsx';

export default function Support() {
  const { currency, minAmount, presetAmounts, title, description, crypto } = siteConfig.support;

  const [method, setMethod] = useState('paystack'); // 'paystack' | 'pesapal' | 'crypto'
  const [amountInput, setAmountInput] = useState(String(presetAmounts[1] || 100));
  const [payCurrency, setPayCurrency] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [smsConsent, setSmsConsent] = useState(false);
  const [message, setMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleTurnstileChange = useCallback((token) => {
    setTurnstileToken(token);
    setError('');
  }, []);

  const activeCurrency = method === 'crypto' ? crypto.currency : currency;
  const activePresets = method === 'crypto' ? crypto.presetAmounts : presetAmounts;

  const numericAmount = Number(amountInput);
  const isValidAmount = Number.isFinite(numericAmount) && numericAmount > 0;

  function handleMethodSwitch(nextMethod) {
    if (nextMethod === method) return;
    setMethod(nextMethod);
    setError('');
    setInfoMessage('');
    const nextPresets = nextMethod === 'crypto' ? crypto.presetAmounts : presetAmounts;
    setAmountInput(String(nextPresets[1] || nextPresets[0]));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address or leave the field blank.');
      return;
    }

    if (phone.trim() && !/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
      setError('Enter your phone number in international format, such as +254712345678.');
      return;
    }
    if (smsConsent && !phone.trim()) {
      setError('Add your phone number to receive a thank-you SMS.');
      return;
    }

    if (!turnstileToken) {
      setError('Please complete the payment security verification before proceeding.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        method === 'crypto'
          ? '/api/create-crypto-payment'
          : method === 'pesapal'
            ? '/api/create-pesapal-payment'
            : '/api/create-support-payment';

      const payload =
        method === 'crypto'
          ? {
              amount: numericAmount,
              currency: activeCurrency,
              payCurrency,
              name: name.trim(),
              email: email.trim(),
              phone: phone.trim(),
              smsConsent,
              message: message.trim(),
              turnstileToken,
            }
          : {
              amount: numericAmount,
              currency: activeCurrency,
              name: name.trim(),
              email: email.trim(),
              phone: phone.trim(),
              smsConsent,
              message: message.trim(),
              turnstileToken,
            };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setInfoMessage(
          method === 'crypto'
            ? `NOWPayments crypto checkout endpoint (${endpoint}) is ready for deployment. To activate live crypto gifts for ${formatCurrency(
                numericAmount,
                activeCurrency
              )}, deploy to Vercel with NOWPAYMENTS_API_KEY, NOWPAYMENTS_IPN_SECRET, and Supabase credentials.`
            : method === 'pesapal'
              ? `Pesapal checkout endpoint (${endpoint}) is ready for deployment. Configure PESAPAL_CONSUMER_KEY, PESAPAL_CONSUMER_SECRET, PESAPAL_IPN_URL, and SITE_URL on Vercel.`
            : `Paystack checkout endpoint (${endpoint}) is ready for deployment. To activate live payments for ${formatCurrency(
                numericAmount,
                activeCurrency
              )}, deploy to Vercel with PAYSTACK_SECRET_KEY, VITE_SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY configured.`
        );
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || 'Unable to start checkout right now.');
        return;
      }

      if (method === 'crypto') {
        if (
          data?.invoice_url &&
          /^https:\/\/nowpayments\.io\//.test(data.invoice_url)
        ) {
          window.location.assign(data.invoice_url);
        } else {
          setError('NOWPayments did not return a valid invoice URL.');
        }
      } else if (
        method === 'pesapal' &&
        data?.redirect_url &&
        /^https:\/\/(pay\.pesapal\.com|cybqa\.pesapal\.com)\//.test(data.redirect_url)
      ) {
        window.location.assign(data.redirect_url);
      } else if (
        data?.authorization_url &&
        /^https:\/\/checkout\.paystack\.com\//.test(data.authorization_url)
      ) {
        window.location.assign(data.authorization_url);
      } else {
        setError(
          method === 'pesapal'
            ? 'Pesapal did not return a valid checkout URL.'
            : 'Paystack did not return a valid checkout URL.'
        );
      }
    } catch {
      setInfoMessage(
        method === 'crypto'
          ? 'Crypto payment server is not reachable in this static preview. Deploy on Vercel with NOWPAYMENTS_API_KEY to launch live crypto checkout.'
          : method === 'pesapal'
            ? 'Pesapal payment server is not reachable in this preview. Deploy on Vercel with your Pesapal consumer credentials and IPN URL.'
          : 'Payment server is not reachable in this static preview. Deploy on Vercel with your Paystack secret key to launch live checkout.'
      );
    } finally {
      setSubmitting(false);
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    }
  }

  return (
    <section id="support" className="py-20 sm:py-24 bg-slate-50/60 border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left explanation */}
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-blue-600">Support Victor</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              {title}
            </h2>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              {description}
            </p>

            <div className="mt-8 space-y-4 pt-6 border-t border-slate-200">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Paystack, Pesapal &amp; Crypto
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Contribute using card/M-Pesa/bank via Paystack or Pesapal, or popular cryptocurrencies via NOWPayments. Checkout status is verified server-side.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Private contributor records
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Optional names, emails, and notes are protected with Supabase Row Level Security and never exposed publicly.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right interactive form */}
          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} noValidate className="vt-card p-6 sm:p-8">
              {/* Payment Method Segmented Control */}
              <div
                role="tablist"
                aria-label="Payment method"
                className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'pesapal'}
                  onClick={() => handleMethodSwitch('pesapal')}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 px-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    method === 'pesapal'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  <span>Pesapal</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'paystack'}
                  onClick={() => handleMethodSwitch('paystack')}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    method === 'paystack'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Paystack</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'crypto'}
                  onClick={() => handleMethodSwitch('crypto')}
                  className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    method === 'crypto'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Coins className="w-4 h-4" />
                  <span>Crypto</span>
                </button>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-900">
                  Choose an amount ({activeCurrency})
                </label>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {activePresets.map((preset) => {
                    const selected = Number(amountInput) === preset;
                    return (
                      <button
                        key={`${method}-${preset}`}
                        type="button"
                        onClick={() => {
                          setAmountInput(String(preset));
                          setError('');
                        }}
                        className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors tabular-nums cursor-pointer ${
                          selected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-blue-400 hover:text-blue-700'
                        }`}
                      >
                        {formatCurrency(preset, activeCurrency)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={method === 'crypto' ? '' : 'sm:col-span-2'}>
                  <label
                    htmlFor="support-amount"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Enter any amount ({activeCurrency})
                  </label>
                  <input
                    id="support-amount"
                    type="number"
                    min={minAmount}
                    step="any"
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder={`Any amount in ${activeCurrency}`}
                    className="vt-input mt-1.5 font-mono tabular-nums"
                  />
                </div>

                {method === 'crypto' && (
                  <div>
                    <label
                      htmlFor="support-coin"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Cryptocurrency <span className="text-slate-400 font-normal">(optional)</span>
                    </label>
                    <select
                      id="support-coin"
                      value={payCurrency}
                      onChange={(e) => setPayCurrency(e.target.value)}
                      className="vt-input mt-1.5 text-sm"
                    >
                      {crypto.coins.map((coin) => (
                        <option key={coin.code || 'any'} value={coin.code}>
                          {coin.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="support-name"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Your name <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id="support-name"
                    type="text"
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mwangi"
                    className="vt-input mt-1.5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-email"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Email address <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    id="support-email"
                    type="email"
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="For receipt notification"
                    className="vt-input mt-1.5"
                  />
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="support-phone"
                  className="block text-sm font-medium text-slate-700"
                >
                  Phone number <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="support-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={16}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254712345678"
                  className="vt-input mt-1.5"
                />
                <label className="mt-3 flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
                  <input
                    type="checkbox"
                    checked={smsConsent}
                    onChange={(e) => setSmsConsent(e.target.checked)}
                    className="mt-0.5 accent-blue-600"
                  />
                  <span>
                    Send me one SMS thank-you after my payment is confirmed. Standard message rates may apply.
                  </span>
                </label>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="support-message"
                  className="block text-sm font-medium text-slate-700"
                >
                  Short message <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  id="support-message"
                  rows={3}
                  maxLength={600}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Keep building great work!"
                  className="vt-input mt-1.5 resize-y"
                />
              </div>

              <div className="mt-5">
                <TurnstileWidget
                  resetKey={turnstileResetKey}
                  disabled={submitting}
                  onChange={handleTurnstileChange}
                />
              </div>

              {/* Selected amount summary */}
              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Selected contribution</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums">
                    {isValidAmount
                      ? formatCurrency(numericAmount, activeCurrency)
                      : formatCurrency(0, activeCurrency)}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !turnstileToken}
                  className="vt-btn-primary px-6 py-3 text-sm sm:text-base cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Redirecting…</span>
                    </>
                  ) : method === 'crypto' ? (
                    <>
                      <Coins className="w-4 h-4" />
                      <span>Pay with Crypto</span>
                    </>
                  ) : (
                    <>
                      <Heart className="w-4 h-4" />
                      <span>Send Gift</span>
                    </>
                  )}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  className="mt-4 px-4 py-3 rounded-xl border border-blue-200 bg-blue-50 text-sm text-blue-900 flex items-start gap-2.5"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <p className="mt-4 text-xs text-slate-500">
                {method === 'crypto'
                  ? 'Crypto payments are processed securely by NOWPayments. You will be redirected to their hosted invoice page to send your chosen coin.'
                  : 'Payments are processed securely by Paystack. You will be redirected to Paystack Checkout to complete your contribution.'}
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
