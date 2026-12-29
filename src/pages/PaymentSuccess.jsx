import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  XCircle,
  ArrowLeft,
  ShieldCheck,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '../config/siteConfig.js';

export default function PaymentSuccess() {
  const [searchParams] = useSearchParams();
  const providerParam = (searchParams.get('provider') || '').toLowerCase();
  const pesapalTrackingId =
    searchParams.get('OrderTrackingId') || searchParams.get('orderTrackingId') || '';
  const pesapalReference =
    searchParams.get('OrderMerchantReference') ||
    searchParams.get('orderMerchantReference') ||
    '';
  const orderId = searchParams.get('order_id') || '';
  const npPaymentId = searchParams.get('NP_id') || '';
  const paystackRef = searchParams.get('reference') || searchParams.get('trxref') || '';

  const isCrypto = providerParam === 'nowpayments' || Boolean(orderId || npPaymentId);
  const isPesapal = providerParam === 'pesapal';
  const displayRef = isPesapal
    ? pesapalReference || pesapalTrackingId
    : isCrypto
      ? orderId || npPaymentId
      : paystackRef;
  const providerName = isPesapal ? 'Pesapal' : isCrypto ? 'NOWPayments' : 'Paystack';

  const [state, setState] = useState(displayRef ? 'verifying' : 'missing'); // verifying | verified | pending | failed | missing
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState('');

  const verify = useCallback(async () => {
    if (!displayRef) return;
    setState('verifying');
    setError('');

    try {
      const endpoint = isPesapal
        ? '/api/verify-pesapal-payment'
        : isCrypto
          ? '/api/verify-crypto-payment'
          : '/api/verify-support-payment';
      const bodyPayload = isPesapal
        ? {
            orderTrackingId: pesapalTrackingId,
            merchantReference: pesapalReference,
          }
        : isCrypto
          ? { orderId, paymentId: npPaymentId }
          : { reference: paystackRef };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setState('failed');
        setError(
          `Payment verification endpoint (${endpoint}) is not active in this static preview. Deploy on Vercel with your server API keys to verify transactions.`
        );
        return;
      }

      const data = await res.json();
      if (res.ok && data?.verified) {
        setPayment(data.payment);
        setState('verified');
        return;
      }

      if (data?.pending) {
        setState('pending');
        setError(
          data?.error ||
            `Your ${providerName} payment is still processing. Please check again shortly.`
        );
        return;
      }

      setState('failed');
      setError(data?.error || `This transaction could not be confirmed by ${providerName}.`);
    } catch {
      setState('failed');
      setError('Unable to reach the server to verify this payment.');
    }
  }, [
    displayRef,
    isCrypto,
    isPesapal,
    orderId,
    npPaymentId,
    paystackRef,
    pesapalReference,
    pesapalTrackingId,
  ]);

  useEffect(() => {
    verify();
  }, [verify]);

  return (
    <section className="py-20 sm:py-28 bg-white">
      <div className="mx-auto max-w-xl px-5 sm:px-8">
        <div className="vt-card p-8 sm:p-10 text-center">
          {state === 'verifying' && (
            <>
              <div className="mx-auto w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
                <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
              </div>
              <h1 className="mt-6 text-2xl font-bold text-slate-900">
                Verifying your payment…
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Please wait while we confirm transaction{' '}
                <span className="font-mono text-slate-800">{displayRef}</span> directly with{' '}
                {providerName}.
              </p>
            </>
          )}

          {state === 'verified' && payment && (
            <>
              <div className="mx-auto w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              </div>
              <h1 className="mt-6 text-2xl sm:text-3xl font-bold text-slate-900">
                Thank you for your support
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Your contribution has been verified server-side with{' '}
                {providerName} and recorded securely.
              </p>

              <dl className="mt-6 pt-6 border-t border-slate-100 text-left space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Amount</dt>
                  <dd className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(payment.amount, payment.currency)}
                    {payment.cryptoCurrency
                      ? ` (${payment.cryptoCurrency.toUpperCase()})`
                      : ''}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Reference</dt>
                  <dd className="font-mono text-xs text-slate-800">{payment.reference}</dd>
                </div>
                {payment.paymentMethod && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Payment method</dt>
                    <dd className="font-medium text-slate-800">{payment.paymentMethod}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Verification</dt>
                  <dd className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirmed</span>
                  </dd>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/" className="vt-btn-primary px-6 py-2.5 text-sm">
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Portfolio</span>
                </Link>
              </div>
            </>
          )}

          {state === 'pending' && (
            <>
              <div className="mx-auto w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
                <Clock className="w-7 h-7 text-blue-600" />
              </div>
              <h1 className="mt-6 text-2xl font-bold text-slate-900">
                Awaiting confirmation
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{error}</p>
              <p className="mt-3 text-xs text-slate-500">
                Reference: <span className="font-mono text-slate-700">{displayRef}</span>
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={verify}
                  className="vt-btn-primary px-5 py-2.5 text-sm cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Check Status Again</span>
                </button>
                <Link to="/" className="vt-btn-secondary px-5 py-2.5 text-sm">
                  Home
                </Link>
              </div>
            </>
          )}

          {(state === 'failed' || state === 'missing') && (
            <>
              <div className="mx-auto w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
                <XCircle className="w-8 h-8 text-red-600" />
              </div>
              <h1 className="mt-6 text-2xl font-bold text-slate-900">
                Payment not confirmed
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                {state === 'missing'
                  ? 'No transaction reference was found in the URL. For security, contributions are only confirmed after server-side verification.'
                  : error}
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link to="/#support" className="vt-btn-primary px-5 py-2.5 text-sm">
                  Return to Support
                </Link>
                <Link to="/" className="vt-btn-secondary px-5 py-2.5 text-sm">
                  Home
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
