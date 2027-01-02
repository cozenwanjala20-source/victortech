import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Github, Eye, X, Info, ArrowRight, Layers, Play } from 'lucide-react';
import { siteConfig, isSafeExternalUrl } from '../config/siteConfig.js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';

function isInternalRoute(url) {
  return typeof url === 'string' && /^\/[a-zA-Z0-9/_-]+$/.test(url.trim());
}

function ProjectVisual({ project, className = 'aspect-[4/3]' }) {
  const [failed, setFailed] = useState(false);

  if (project.imageUrl && !failed) {
    return (
      <div className={`w-full ${className} overflow-hidden bg-slate-50 border-b border-slate-100`}>
        <img
          src={project.imageUrl}
          alt={`${project.title} preview screenshot`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`w-full ${className} bg-gradient-to-br from-blue-50 via-white to-slate-50 border-b border-slate-100 flex flex-col items-center justify-center p-6 text-center`}
    >
      <Layers className="w-8 h-8 text-blue-500 mb-2" />
      <p className="font-display text-base font-semibold text-slate-900">{project.title}</p>
      <p className="text-xs text-slate-500 mt-1">{project.category}</p>
    </div>
  );
}

export default function Projects({ showViewAllLink = true, headingLevel = 'section' }) {
  const [projects, setProjects] = useState(siteConfig.projects);
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedProject, setSelectedProject] = useState(null);
  const [linkNotice, setLinkNotice] = useState('');

  // Load live published projects from Supabase when configured
  useEffect(() => {
    let cancelled = false;
    async function loadProjects() {
      if (!isSupabaseConfigured || !supabase) return;
      try {
        const { data, error } = await supabase
          .from('projects')
          .select(
            'id, slug, title, category, description, long_description, image_url, technologies, live_demo_url, github_url, featured, sort_order'
          )
          .eq('is_published', true)
          .order('sort_order', { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0 && !cancelled) {
          const fallbackBySlug = Object.fromEntries(
            siteConfig.projects.map((p) => [p.slug, p.imageUrl])
          );
          setProjects(
            data.map((row) => ({
              id: row.id,
              slug: row.slug,
              title: row.title,
              category: row.category || 'Web Application',
              description: row.description,
              longDescription: row.long_description || row.description,
              imageUrl: row.image_url || fallbackBySlug[row.slug] || '',
              technologies: Array.isArray(row.technologies) ? row.technologies : [],
              liveDemoUrl: row.live_demo_url || '',
              githubUrl: row.github_url || '',
              featured: Boolean(row.featured),
            }))
          );
        }
      } catch {
        // Gracefully keep central config projects if fetch fails
      }
    }
    loadProjects();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedProject) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedProject(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.category)));
    return ['All', ...unique];
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const visibleProjects =
      showViewAllLink
        ? projects.filter((project) => project.featured).slice(0, 6)
        : projects;
    if (activeCategory === 'All') return visibleProjects;
    return visibleProjects.filter((p) => p.category === activeCategory);
  }, [projects, activeCategory, showViewAllLink]);

  function handleUnconfiguredLink(label, projectTitle) {
    setLinkNotice(
      `The ${label} link for "${projectTitle}" is not configured yet. Add it in src/config/siteConfig.js once deployed.`
    );
  }

  return (
    <section id="projects" className="py-20 sm:py-24 bg-white border-t border-slate-100">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-blue-600">Project Portfolio</p>
            {headingLevel === 'page' ? (
              <h1 className="mt-2 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
                Selected Work &amp; Builds
              </h1>
            ) : (
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Selected Work &amp; Builds
              </h2>
            )}
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Practical web platforms demonstrating full-stack development, payment gateway integration, responsive interfaces, and database engineering.
            </p>
          </div>

          {showViewAllLink && (
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Open Full Gallery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        {/* Interactive Category Filter Segmented Control */}
        <div className="mt-8 flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          {categories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setLinkNotice('');
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {linkNotice && (
          <div
            role="status"
            className="mt-5 px-4 py-3 rounded-xl border border-blue-200 bg-blue-50/70 text-sm text-blue-900 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <span>{linkNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setLinkNotice('')}
              aria-label="Dismiss notice"
              className="text-blue-700 hover:text-blue-900 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Project Cards Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-7">
          {filteredProjects.map((project) => {
            const demoSafe = isSafeExternalUrl(project.liveDemoUrl);
            const repoSafe = isSafeExternalUrl(project.githubUrl);

            return (
              <article
                key={project.id}
                className="vt-card group overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedProject(project)}
                    className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                    aria-label={`Inspect details for ${project.title}`}
                  >
                    <ProjectVisual project={project} />
                  </button>

                  <div className="p-6">
                    <p className="text-xs font-medium text-blue-600">
                      {project.category}
                    </p>
                    <h3 className="mt-1.5 text-xl font-bold text-slate-900">
                      {project.title}
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      {project.description}
                    </p>

                    {/* Clean unboxed technology metadata with middot separators */}
                    <p className="mt-4 text-xs font-medium text-slate-500">
                      {project.technologies.join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                  {isInternalRoute(project.liveDemoUrl) ? (
                    <Link
                      to={project.liveDemoUrl}
                      className="vt-btn-primary px-4 py-2 text-xs sm:text-sm"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Open App</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedProject(project)}
                      className="vt-btn-primary px-4 py-2 text-xs sm:text-sm cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>View Project</span>
                    </button>
                  )}

                  {isInternalRoute(project.liveDemoUrl) ? (
                    <button
                      type="button"
                      onClick={() => setSelectedProject(project)}
                      className="vt-btn-secondary px-3.5 py-2 text-xs sm:text-sm cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>
                  ) : demoSafe ? (
                    <a
                      href={project.liveDemoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vt-btn-secondary px-3.5 py-2 text-xs sm:text-sm"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Live Demo</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUnconfiguredLink('Live Demo', project.title)}
                      className="vt-btn-secondary px-3.5 py-2 text-xs sm:text-sm cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Live Demo</span>
                    </button>
                  )}

                  {repoSafe ? (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vt-btn-secondary px-3.5 py-2 text-xs sm:text-sm"
                    >
                      <Github className="w-3.5 h-3.5" />
                      <span>GitHub</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUnconfiguredLink('GitHub', project.title)}
                      className="vt-btn-secondary px-3.5 py-2 text-xs sm:text-sm cursor-pointer"
                    >
                      <Github className="w-3.5 h-3.5" />
                      <span>GitHub</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Project Detail Modal / Lightbox */}
      {selectedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 backdrop-blur-[2px]"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 backdrop-blur-sm border-b border-slate-100">
              <p className="text-xs font-semibold text-blue-600">{selectedProject.category}</p>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                aria-label="Close project details"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ProjectVisual project={selectedProject} className="aspect-[16/10]" />

            <div className="p-6 sm:p-8">
              <h3
                id="project-modal-title"
                className="text-2xl font-bold tracking-tight text-slate-900"
              >
                {selectedProject.title}
              </h3>

              <p className="mt-2 text-sm font-medium text-slate-500">
                {selectedProject.technologies.join(' · ')}
              </p>

              <p className="mt-5 text-base text-slate-700 leading-relaxed">
                {selectedProject.longDescription || selectedProject.description}
              </p>

              <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
                {isInternalRoute(selectedProject.liveDemoUrl) ? (
                  <Link
                    to={selectedProject.liveDemoUrl}
                    onClick={() => setSelectedProject(null)}
                    className="vt-btn-primary px-5 py-2.5 text-sm"
                  >
                    <Play className="w-4 h-4" />
                    <span>Launch Live App</span>
                  </Link>
                ) : isSafeExternalUrl(selectedProject.liveDemoUrl) ? (
                  <a
                    href={selectedProject.liveDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vt-btn-primary px-5 py-2.5 text-sm"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Live Demo</span>
                  </a>
                ) : (
                  <span className="text-xs text-slate-500">
                    Live demo URL: configure in <span className="font-mono text-slate-700">siteConfig.js</span>
                  </span>
                )}

                {isSafeExternalUrl(selectedProject.githubUrl) ? (
                  <a
                    href={selectedProject.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vt-btn-secondary px-5 py-2.5 text-sm"
                  >
                    <Github className="w-4 h-4" />
                    <span>View on GitHub</span>
                  </a>
                ) : null}

                <Link
                  to={`/contact?service=${encodeURIComponent(`Similar project to ${selectedProject.title}`)}`}
                  onClick={() => setSelectedProject(null)}
                  className="vt-btn-secondary px-5 py-2.5 text-sm ml-auto"
                >
                  Request Similar Build
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
