import { Link, useSearchParams } from 'react-router-dom';
import { XCircle, ArrowLeft, RefreshCw } from 'lucide-react';

export default function PaymentFailed() {
  const [searchParams] = useSearchParams();
  const reference =
    searchParams.get('reference') || searchParams.get('OrderMerchantReference') || '';
  const provider = (searchParams.get('provider') || '').toLowerCase();
  const providerName =
    provider === 'nowpayments' ? 'crypto (NOWPayments)' : provider === 'pesapal' ? 'Pesapal' : 'Paystack';

  return (
    <section className="py-20 sm:py-28 bg-white">
      <div className="mx-auto max-w-xl px-5 sm:px-8">
        <div className="vt-card p-8 sm:p-10 text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>

          <h1 className="mt-6 text-2xl sm:text-3xl font-bold text-slate-900">
            Payment cancelled or failed
          </h1>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            Your {providerName} transaction was not completed and no verified payment has been recorded. You are welcome to try again whenever you are ready.
          </p>

          {reference && (
            <p className="mt-4 text-xs text-slate-500">
              Reference: <span className="font-mono text-slate-700">{reference}</span>
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/#support" className="vt-btn-primary px-5 py-2.5 text-sm">
              <RefreshCw className="w-4 h-4" />
              <span>Try Again</span>
            </Link>
            <Link to="/" className="vt-btn-secondary px-5 py-2.5 text-sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Back Home</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
