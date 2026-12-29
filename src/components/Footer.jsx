import { Link } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { siteConfig } from '../config/siteConfig.js';
import { SocialIconRow } from './SocialLinks.jsx';

export default function Footer() {
  const year = new Date().getFullYear();

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <footer className="bg-white border-t border-slate-200">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand column */}
          <div className="md:col-span-5">
            <Link
              to="/"
              className="font-display text-lg font-bold tracking-tight text-slate-900"
            >
              {siteConfig.brandName}
            </Link>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-sm">
              Full-stack web development, responsive interfaces, Supabase databases, and Paystack, Pesapal, and crypto payment integrations built with clarity and precision.
            </p>
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="mt-4 inline-block text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
            >
              {siteConfig.contactEmail}
            </a>
            <SocialIconRow className="mt-5" />
          </div>

          {/* Quick links */}
          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-slate-900">Quick Links</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/" className="hover:text-blue-600 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/projects" className="hover:text-blue-600 transition-colors">
                  Projects
                </Link>
              </li>
              <li>
                <Link to="/#about" className="hover:text-blue-600 transition-colors">
                  About Me
                </Link>
              </li>
              <li>
                <Link to="/#support" className="hover:text-blue-600 transition-colors">
                  Gift Me
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-blue-600 transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Services links */}
          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold text-slate-900">Services</h3>
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2.5 text-sm text-slate-600">
              {siteConfig.services.slice(0, 6).map((service) => (
                <li key={service.id}>
                  <Link
                    to={`/contact?service=${encodeURIComponent(service.title)}`}
                    className="hover:text-blue-600 transition-colors"
                  >
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-xs text-slate-500">
            &copy; {year} {siteConfig.brandName}. All rights reserved.
          </p>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
