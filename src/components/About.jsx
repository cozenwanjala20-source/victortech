import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { siteConfig } from '../config/siteConfig.js';
import { VictorPortraitFrame } from './Hero.jsx';

export default function About() {
  const pillars = [
    { title: 'Development Interests', text: siteConfig.about.interests },
    { title: 'Mission', text: siteConfig.about.mission },
    { title: 'Technical Approach', text: siteConfig.about.approach },
    { title: 'Commitment to Quality', text: siteConfig.about.commitment },
  ];

  return (
    <section id="about" className="py-20 sm:py-24 bg-slate-50/60 border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-4">
            <VictorPortraitFrame showCaption className="max-w-[300px] sm:max-w-[340px] mx-auto lg:mx-0" />
          </div>

          <div className="lg:col-span-8">
            <p className="text-sm font-semibold text-blue-600">About Me</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Engineering practical, lasting software for the web
            </h2>
            <p className="mt-5 text-base sm:text-lg text-slate-700 leading-relaxed max-w-2xl">
              {siteConfig.about.intro}
            </p>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-8 pt-8 border-t border-slate-200">
              {pillars.map((pillar) => (
                <div key={pillar.title}>
                  <h3 className="text-base font-semibold text-slate-900">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {pillar.text}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link to="/contact" className="vt-btn-primary px-5 py-2.5 text-sm">
                <span>Discuss a Project</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/projects" className="vt-btn-secondary px-5 py-2.5 text-sm">
                View Portfolio Gallery
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
