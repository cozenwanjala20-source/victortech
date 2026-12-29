import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Heart, ArrowRight, CreditCard, Coins, WalletCards } from 'lucide-react';

export function FloatingGiftButton() {
  const location = useLocation();
  const navigate = useNavigate();

  function handleClick(e) {
    e.preventDefault();
    if (location.pathname === '/') {
      const target = document.querySelector('#support');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate('/#support');
  }

  return (
    <a
      href="/#support"
      onClick={handleClick}
      aria-label="Gift Me via Paystack, Pesapal, Google Pay, or Crypto"
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-blue-600 text-white text-sm font-semibold shadow-[0_10px_28px_-8px_rgba(37,99,235,0.55)] hover:bg-blue-700 hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap"
    >
      <Heart className="w-4 h-4 fill-current" />
      <span>Gift Me</span>
    </a>
  );
}

export function GiftMeBanner() {
  return (
    <section
      aria-label="Support Victor Tech Solution"
      className="bg-slate-50/70 border-t border-slate-200"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-10 sm:py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-sm font-semibold text-blue-600">Support My Work</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Enjoying my work? Gift me any amount.
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-blue-600" />
              <span>Paystack (Card, M-Pesa, Bank)</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <WalletCards className="w-3.5 h-3.5 text-blue-600" />
              <span>Pesapal (Google Pay when enabled)</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-blue-600" />
              <span>Crypto (NOWPayments)</span>
            </span>
          </p>
        </div>

        <Link
          to="/#support"
          className="vt-btn-primary px-6 py-3 text-sm self-start md:self-auto shrink-0"
        >
          <Heart className="w-4 h-4" />
          <span>Gift Me</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
