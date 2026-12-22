import { useState } from 'react';
import { ArrowUpRight, Info } from 'lucide-react';
import { siteConfig, getWhatsAppUrl, isSafeExternalUrl } from '../config/siteConfig.js';

// Authentic, recognizable brand SVG icons (crisp single-color marks on clean white surfaces)
export function SocialBrandIcon({ id, className = 'w-5 h-5' }) {
  switch (id) {
    case 'facebook':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#25D366" aria-hidden="true">
          <path d="M12.04 2C6.51 2 2.02 6.49 2.02 12.02c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34a10 10 0 0 0 4.92 1.29h.01c5.52 0 10.01-4.49 10.01-10.02C22.06 6.49 17.56 2 12.04 2zm5.82 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.37-.14-.2-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1-2.41.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.18.01.41-.07.64.49.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.45.12.62-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.95.93.29.14.48.21.55.33.07.12.07.69-.17 1.37z" />
        </svg>
      );
    case 'x':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#0F172A" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#E4405F" aria-hidden="true">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#0F172A" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
      );
    case 'github':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#181717" aria-hidden="true">
          <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
        </svg>
      );
    case 'email':
    default:
      return (
        <svg className={className} viewBox="0 0 24 24" fill="#2563EB" aria-hidden="true">
          <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4.2-8 5-8-5V6l8 5 8-5v2.2z" />
        </svg>
      );
  }
}

function resolveHref(item) {
  if (item.id === 'whatsapp') {
    return getWhatsAppUrl();
  }
  if (item.id === 'email' && siteConfig.contactEmail) {
    return `mailto:${siteConfig.contactEmail}`;
  }
  return isSafeExternalUrl(item.url) ? item.url : '';
}

export function SocialIconRow({ className = '' }) {
  const [notice, setNotice] = useState('');

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2.5">
        {siteConfig.socialLinks.map((item) => {
          const href = resolveHref(item);
          const isEmail = item.id === 'email';
          if (href) {
            return (
              <a
                key={item.id}
                href={href}
                target={isEmail ? undefined : '_blank'}
                rel={isEmail ? undefined : 'noopener noreferrer'}
                aria-label={item.name}
                title={item.name}
                onClick={() => setNotice('')}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-blue-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <SocialBrandIcon id={item.id} className="w-[18px] h-[18px]" />
              </a>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              aria-label={`${item.name} (link not configured yet)`}
              title={item.placeholder}
              onClick={() =>
                setNotice(
                  `${item.name} link is not configured yet. Update it in src/config/siteConfig.js.`
                )
              }
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white opacity-75 hover:opacity-100 hover:border-blue-300 hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-blue-600 cursor-pointer"
            >
              <SocialBrandIcon id={item.id} className="w-[18px] h-[18px]" />
            </button>
          );
        })}
      </div>
      {notice && (
        <p className="mt-2.5 text-xs text-slate-500 flex items-center gap-1.5" role="status">
          <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{notice}</span>
        </p>
      )}
    </div>
  );
}

export default function SocialLinks() {
  const [selectedNotice, setSelectedNotice] = useState('');

  return (
    <section id="connect" className="py-20 bg-white border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-600">Connect Online</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Social Media &amp; Direct Channels
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Follow my development updates, explore open-source work, or send a direct message on WhatsApp or email. All URLs are managed centrally in{' '}
            <span className="font-mono text-sm text-slate-700">siteConfig.js</span>.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {siteConfig.socialLinks.map((item) => {
            const href = resolveHref(item);
            const isEmail = item.id === 'email';
            const content = (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-slate-50 border border-slate-100">
                    <SocialBrandIcon id={item.id} className="w-5 h-5" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
                </div>
                <div className="mt-4">
                  <h3 className="text-base font-semibold text-slate-900">{item.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {href
                      ? item.id === 'email'
                        ? siteConfig.contactEmail
                        : item.id === 'whatsapp'
                          ? 'Open direct WhatsApp chat'
                          : 'Visit profile'
                      : item.placeholder}
                  </p>
                </div>
              </>
            );

            if (href) {
              return (
                <a
                  key={item.id}
                  href={href}
                  target={isEmail ? undefined : '_blank'}
                  rel={isEmail ? undefined : 'noopener noreferrer'}
                  className="vt-card group p-5 flex flex-col justify-between text-left"
                >
                  {content}
                </a>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setSelectedNotice(
                    `${item.name} is ready to connect. Set its URL${
                      item.id === 'whatsapp' ? ' via whatsappPhone' : ''
                    } inside src/config/siteConfig.js.`
                  )
                }
                className="vt-card group p-5 flex flex-col justify-between text-left cursor-pointer"
              >
                {content}
              </button>
            );
          })}
        </div>

        {selectedNotice && (
          <div
            role="status"
            className="mt-5 px-4 py-3 rounded-xl border border-blue-200 bg-blue-50/70 text-sm text-blue-900 flex items-start gap-2.5"
          >
            <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <span>{selectedNotice}</span>
          </div>
        )}
      </div>
    </section>
  );
}
