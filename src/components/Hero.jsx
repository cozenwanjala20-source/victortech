import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, CheckCircle2 } from 'lucide-react';
import { siteConfig } from '../config/siteConfig.js';
import { SocialIconRow } from './SocialLinks.jsx';

export function VictorPortraitFrame({ className = '', showCaption = false }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className={`relative ${className}`}>
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-blue-100 bg-slate-50 shadow-[0_18px_45px_-22px_rgba(37,99,235,0.28)]">
        {!imageFailed ? (
          <img
            src={siteConfig.profileImage}
            alt={siteConfig.profileImageAlt}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-top scale-[1.08] origin-top"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-blue-50/70 via-white to-slate-50">
            <div className="w-24 h-24 rounded-full border-2 border-blue-200 bg-white flex items-center justify-center shadow-xs">
              <span className="font-display text-4xl font-bold text-blue-600">V</span>
            </div>
            <p className="mt-6 font-display text-lg font-semibold text-slate-900">
              {siteConfig.founderName}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Founder, {siteConfig.brandName}
            </p>
            <div className="mt-6 pt-5 border-t border-slate-200/80 max-w-xs">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Ready for your portrait photo</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Upload your photograph to{' '}
                <span className="font-mono text-slate-700">public/images/victor-profile.jpg</span>{' '}
                to display it here.
              </p>
            </div>
          </div>
        )}
      </div>

      {showCaption && (
        <p className="mt-3 text-xs text-slate-500 text-center">
          Update <span className="font-mono text-slate-700">profileImage</span> in <span className="font-mono text-slate-700">siteConfig.js</span> anytime to change this photo.
        </p>
      )}
    </div>
  );
}

export default function Hero() {
  function scrollToProjects(e) {
    e.preventDefault();
    const el = document.querySelector('#projects');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <section id="home" className="vt-hero-glow overflow-hidden bg-white pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-12 items-center">
          {/* Portrait on top for mobile, right side for desktop */}
          <div className="order-1 lg:order-2 lg:col-span-5 flex justify-center lg:justify-end animate-fade-up">
            <VictorPortraitFrame className="w-full max-w-[320px] sm:max-w-[360px] lg:max-w-[400px]" />
          </div>

          {/* Left introduction & CTA */}
          <div className="order-2 lg:order-1 lg:col-span-7 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Available for new projects</span>
            </div>
            <p className="mt-5 text-sm font-semibold text-blue-700">
              Hello, I&apos;m {siteConfig.founderName} · {siteConfig.roleLine}
            </p>

            <h1 className="mt-4 text-[clamp(2.25rem,4.4vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-slate-900">
              {siteConfig.heroHeadline}
            </h1>

            <p className="mt-5 text-lg font-medium text-slate-800 max-w-xl leading-relaxed">
              &ldquo;{siteConfig.heroSubline}&rdquo;
            </p>

            <p className="mt-3 text-base text-slate-600 max-w-xl leading-relaxed">
              {siteConfig.heroDescription}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#projects"
                onClick={scrollToProjects}
                className="vt-btn-primary px-6 py-3 text-sm sm:text-base"
              >
                <span>Explore My Work</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                to="/contact"
                className="vt-btn-secondary px-6 py-3 text-sm sm:text-base"
              >
                Let&apos;s Work Together
              </Link>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100">
              <SocialIconRow />
            </div>
          </div>
        </div>

        {/* Full-width configurable statistics strip below hero split */}
        <div className="mt-16 pt-10 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {siteConfig.stats.map((stat) => (
            <div key={stat.id} className="min-w-0">
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 tabular-nums">
                {stat.value}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {stat.label}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {stat.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
