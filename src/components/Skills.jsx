import { Layout, Server, Database, Wrench } from 'lucide-react';
import { siteConfig } from '../config/siteConfig.js';

function CategoryIcon({ id }) {
  const cls = 'w-5 h-5 text-blue-600';
  switch (id) {
    case 'frontend':
      return <Layout className={cls} />;
    case 'backend':
      return <Server className={cls} />;
    case 'database':
      return <Database className={cls} />;
    default:
      return <Wrench className={cls} />;
  }
}

export default function Skills() {
  return (
    <section id="skills" className="py-20 sm:py-24 bg-white border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-600">Technical Skills</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Tools and technologies I build with
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            A focused stack spanning frontend engineering, backend APIs, relational databases, and production deployment workflows.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {siteConfig.skillGroups.map((group) => (
            <div key={group.id} className="vt-card p-7">
              <div className="flex items-start gap-4">
                <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-blue-50 shrink-0">
                  <CategoryIcon id={group.id} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{group.title}</h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {group.summary}
                  </p>
                </div>
              </div>

              <ul className="mt-6 pt-5 border-t border-slate-100 divide-y divide-slate-100">
                {group.items.map((skill) => (
                  <li
                    key={skill.name}
                    className="py-2.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="font-medium text-slate-800">{skill.name}</span>
                    {skill.level ? (
                      <span className="text-xs font-medium text-blue-700 tabular-nums">
                        {skill.level}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
