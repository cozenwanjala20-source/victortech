import { Link } from 'react-router-dom';
import {
  Globe,
  Layout,
  Server,
  Plug,
  Database,
  CreditCard,
  Wrench,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { siteConfig } from '../config/siteConfig.js';

const ICONS = {
  Globe,
  Layout,
  Server,
  Plug,
  Database,
  CreditCard,
  Wrench,
  Layers,
};

export default function Services() {
  return (
    <section id="services" className="py-20 sm:py-24 bg-slate-50/60 border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-blue-600">Services</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              How I can help bring your idea online
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              From business websites to full-stack platforms with Paystack, Pesapal, and Supabase integrations.
            </p>
          </div>
          <Link to="/contact" className="vt-btn-secondary px-5 py-2.5 text-sm self-start md:self-auto">
            Request a Quote
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {siteConfig.services.map((service) => {
            const IconComponent = ICONS[service.icon] || Globe;
            return (
              <div key={service.id} className="vt-card p-6 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50 text-blue-600">
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
                      {service.index}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-bold text-slate-900 leading-snug">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {service.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100">
                  <Link
                    to={`/contact?service=${encodeURIComponent(service.title)}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    <span>Inquire</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
