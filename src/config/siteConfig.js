// Central configuration file for Victor Tech Solution.
// Update your personal details, links, statistics, coordinates, and project info here.

export const siteConfig = {
  brandName: 'Victor Tech Solution',
  founderName: 'Victor',
  roleLine: 'Full-Stack Developer | Web Developer | Digital Solutions Specialist',
  heroHeadline: 'Building Digital Experiences That Make a Difference.',
  heroSubline:
    'Building modern digital experiences through technology, creativity and innovation.',
  heroDescription:
    'I partner with founders, growing businesses, and teams to design and engineer fast, dependable web applications—from responsive interfaces to Supabase databases and Paystack payment workflows.',
  profileImage: '/src/assets/images/victor-profile.jpeg',
  profileImageAlt: 'Victor – Founder of Victor Tech Solution',
  contactEmail: 'victortech035@gmail.com', // Replace with your real email address
  whatsappPhone:"254745223602", // Replace with digits in international format, e.g. '254712345678'

  // Editable placeholder statistics — replace these with your actual figures
  stats: [
    {
      id: 'projects',
      value: '—',
      label: 'Projects Completed',
      note: 'Editable placeholder',
    },
    {
      id: 'technologies',
      value: '16+',
      label: 'Technologies Used',
      note: 'Listed in Skills below',
    },
    {
      id: 'clients',
      value: '—',
      label: 'Clients Served',
      note: 'Editable placeholder',
    },
    {
      id: 'experience',
      value: '—',
      label: 'Years of Experience',
      note: 'Editable placeholder',
    },
  ],

  // About section copy (editable)
  about: {
    intro:
      'I am Victor, founder of Victor Tech Solution—a software developer focused on turning real business requirements into clean, reliable, and scalable web products.',
    interests:
      'My development work centers on modern full-stack web architecture, interactive frontend interfaces, database modeling with PostgreSQL and Supabase, and secure online payment systems.',
    mission:
      'To build practical digital tools that simplify everyday workflows, strengthen online credibility for businesses, and deliver measurable value for the people using them.',
    approach:
      'I favor clarity over complexity: thoughtful structure, responsive layouts for every screen, clean maintainable code, strict security practices, and honest communication from discovery to launch.',
    commitment:
      'Every project is built with long-term maintainability in mind—well-organized repositories, documented environment setup, accessible interfaces, and dependable post-launch support.',
  },

  // Paystack support settings (server also validates these values)
  support: {
    title: 'Support My Work',
    description:
      'If you appreciate my work and want to support my development journey, you can send a gift of any amount. Every contribution helps me continue building useful digital solutions.',
    currency: 'KES',
    currencySymbol: 'KES ',
    minAmount: 0.01,
    presetAmounts: [50, 100, 500, 1000],
    crypto: {
      currency: 'USD',
      presetAmounts: [5, 10, 25, 50],
      coins: [
        { code: '', label: 'Choose coin on checkout' },
        { code: 'usdttrc20', label: 'USDT (TRC20)' },
        { code: 'usdterc20', label: 'USDT (ERC20)' },
        { code: 'btc', label: 'Bitcoin (BTC)' },
        { code: 'eth', label: 'Ethereum (ETH)' },
        { code: 'sol', label: 'Solana (SOL)' },
        { code: 'ltc', label: 'Litecoin (LTC)' },
        { code: 'trx', label: 'TRON (TRX)' },
      ],
    },
  },

  // Public business landmark coordinates (NEVER enter a private home address)
  location: {
    title: 'Find Victor',
    publicLabel: 'Configure your public office or city landmark in siteConfig.js',
    cityRegion: 'Public Business Location (Placeholder: Nairobi CBD)',
    latitude: -1.286389,
    longitude: 36.817223,
    // Optional Google Maps link fallback
    googleMapsBaseUrl: 'https://www.google.com/maps/dir/?api=1',
  },

  // Social media profiles — leave empty '' until ready, never invent URLs
  socialLinks: [
    { id: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61580763238831', placeholder: 'Add Facebook URL' },
    { id: 'whatsapp', name: 'WhatsApp', url: 'https://wa.me/0745223602', placeholder: 'Configure whatsappPhone' },
    { id: 'x', name: 'X (Twitter)', url: 'https://x.com/VictorTech030', placeholder: 'Add X profile URL' },
    { id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/victortech035?lqvp=Z2Q3dDlwbjVqMzMy', placeholder: 'Add Instagram URL' },
    { id: 'tiktok', name: 'TikTok', url: 'https://www.tiktok.com/@victortech354', placeholder: 'Add TikTok URL' },
    { id: 'linkedin', name: 'LinkedIn', url: '', placeholder: 'Add LinkedIn URL' },
    { id: 'github', name: 'GitHub', url: 'https://github.com/victortech-coder', placeholder: 'Add GitHub URL' },
    { id: 'email', name: 'Email', url: 'mailto:victortech035@gmail.com', placeholder: 'Configure contactEmail' },
  ],

  // Technical skills — set `level` to a genuine string (e.g. 'Proficient') only when configured
  skillGroups: [
    {
      id: 'frontend',
      title: 'Frontend',
      summary: 'Accessible, responsive user interfaces engineered for speed and clarity.',
      items: [
        { name: 'HTML5', level: null },
        { name: 'CSS3', level: null },
        { name: 'JavaScript', level: null },
        { name: 'React.js', level: null },
        { name: 'Responsive Web Design', level: null },
      ],
    },
    {
      id: 'backend',
      title: 'Backend',
      summary: 'Clean API endpoints, server-side validation, and secure integrations.',
      items: [
        { name: 'Node.js', level: null },
        { name: 'REST APIs', level: null },
        { name: 'Express.js', level: null },
      ],
    },
    {
      id: 'database',
      title: 'Database',
      summary: 'Structured relational schemas, Row Level Security, and reliable queries.',
      items: [
        { name: 'Supabase', level: null },
        { name: 'PostgreSQL', level: null },
        { name: 'SQL', level: null },
      ],
    },
    {
      id: 'tools',
      title: 'Tools and Platforms',
      summary: 'Modern deployment, version control, payment, and communication tooling.',
      items: [
        { name: 'GitHub', level: null },
        { name: 'VS Code', level: null },
        { name: 'Vercel', level: null },
        { name: 'Paystack', level: null },
        { name: 'EmailJS', level: null },
      ],
    },
  ],

  // Services catalog
  services: [
    {
      id: 'website-development',
      index: '01',
      title: 'Website Development',
      icon: 'Globe',
      description:
        'Complete business and portfolio websites built for fast load times, mobile responsiveness, and search visibility.',
    },
    {
      id: 'frontend-development',
      index: '02',
      title: 'Frontend Development',
      icon: 'Layout',
      description:
        'Clean React interfaces with structured component architecture, smooth transitions, and crisp visual hierarchy.',
    },
    {
      id: 'backend-development',
      index: '03',
      title: 'Backend Development',
      icon: 'Server',
      description:
        'Dependable Node.js and Express APIs with thorough server-side validation and secure environment handling.',
    },
    {
      id: 'api-integration',
      index: '04',
      title: 'API Integration',
      icon: 'Plug',
      description:
        'Connecting third-party REST APIs, webhooks, email delivery tools, and automated workflows smoothly.',
    },
    {
      id: 'database-design',
      index: '05',
      title: 'Database Design',
      icon: 'Database',
      description:
        'Normalized PostgreSQL and Supabase schemas, indexing, migrations, and Row Level Security access policies.',
    },
    {
      id: 'payment-gateway',
      index: '06',
      title: 'Payment Gateway Integration',
      icon: 'CreditCard',
      description:
        'End-to-end Paystack checkout integration with server-side verification, HMAC webhooks, and duplicate protection.',
    },
    {
      id: 'website-maintenance',
      index: '07',
      title: 'Website Maintenance',
      icon: 'Wrench',
      description:
        'Ongoing updates, performance tuning, security audits, dependency upgrades, and responsive bug fixes.',
    },
    {
      id: 'custom-web-apps',
      index: '08',
      title: 'Custom Web Applications',
      icon: 'Layers',
      description:
        'Tailored dashboards, portals, CRUD systems, and client-specific digital products built around your workflow.',
    },
  ],

  // Editable project showcase — do NOT invent live demo URLs or GitHub repos
  projects: [
    {
      id: 'proxyhub',
      slug: 'proxyhub',
      title: 'ProxyHub',
      category: 'Full-Stack Platform',
      description:
        'A proxy management platform where customers can explore proxy packages, place orders and manage purchased proxies.',
      longDescription:
        'ProxyHub provides a streamlined customer experience for browsing proxy tiers, submitting verified orders, and managing active credentials from a clean dashboard. Designed with React, Supabase persistence, and Paystack checkout architecture.',
      imageUrl: '/src/assets/images/project_proxyhub_1797926903472.jpg',
      technologies: ['React', 'JavaScript', 'Supabase', 'Paystack'],
      liveDemoUrl: '',
      githubUrl: '',
      featured: true,
    },
    {
      id: 'payment-integration-platform',
      slug: 'payment-integration-platform',
      title: 'Payment Integration Platform',
      category: 'Fintech & APIs',
      description:
        'A payment-focused application demonstrating online payment integration and transaction management.',
      longDescription:
        'Built to demonstrate production-grade online payment lifecycles: initiating checkouts on the server, redirecting securely to Paystack, validating signed webhooks, preventing duplicate processing, and recording verified transactions.',
      imageUrl: '/src/assets/images/project_payment_platform_1797926904323.jpg',
      technologies: ['React', 'JavaScript', 'APIs', 'Paystack'],
      liveDemoUrl: '',
      githubUrl: '',
      featured: true,
    },
    {
      id: 'business-website',
      slug: 'business-website',
      title: 'Business Website',
      category: 'Frontend & Web',
      description:
        'A modern business website with responsive pages, contact forms and professional presentation.',
      longDescription:
        'A crisp, conversion-focused corporate web presence structured with semantic HTML5, responsive CSS layout grids, validated inquiry forms, and clear service hierarchy optimized across mobile, tablet, and desktop screens.',
      imageUrl: '/src/assets/images/project_business_website_1797926904834.jpg',
      technologies: ['HTML', 'CSS', 'JavaScript'],
      liveDemoUrl: '',
      githubUrl: '',
      featured: false,
    },
    {
      id: 'database-management-system',
      slug: 'database-management-system',
      title: 'Database Management System',
      category: 'Full-Stack Platform',
      description:
        'A web application demonstrating database operations, records management and CRUD functionality.',
      longDescription:
        'An administrative workspace engineered for creating, inspecting, filtering, updating, and archiving structured records with SQL validation, clean pagination patterns, and role-aware Supabase access controls.',
      imageUrl: '/src/assets/images/project_database_system_1797926905702.jpg',
      technologies: ['React', 'Node.js', 'Supabase', 'SQL'],
      liveDemoUrl: '',
      githubUrl: '',
      featured: true,
    },
    {
      id: 'calculator-app',
      slug: 'calculator-app',
      title: 'Calculator',
      category: 'Interactive Apps',
      description:
        'A clean, keyboard-ready calculator with memory controls, quick math functions, and clickable history.',
      longDescription:
        'Fully functional arithmetic calculator built in React JSX featuring keyboard shortcuts, percentage and square-root functions, memory storage (MC/MR/M+/M−), safe division-by-zero handling, and reusable calculation history.',
      imageUrl: '/src/assets/images/project_calculator_app_1797927664798.jpg',
      technologies: ['React', 'JavaScript', 'Tailwind CSS'],
      liveDemoUrl: '/apps/calculator',
      githubUrl: '',
      featured: true,
    },
    {
      id: 'todo-app',
      slug: 'todo-app',
      title: 'To-Do Task Manager',
      category: 'Interactive Apps',
      description:
        'A responsive task manager with priorities, due dates, inline editing, filtering, and local persistence.',
      longDescription:
        'Organize daily work with priority levels, optional due dates, instant search, status filters, sorting controls, and inline task editing—automatically saved inside your browser storage.',
      imageUrl: '/src/assets/images/project_todo_app_1797927663151.jpg',
      technologies: ['React', 'JavaScript', 'LocalStorage'],
      liveDemoUrl: '/apps/todo',
      githubUrl: '',
      featured: true,
    },
    {
      id: 'tetris-game',
      slug: 'tetris-game',
      title: 'Tetris Game',
      category: 'Interactive Apps',
      description:
        'A classic playable Tetris game featuring 7-bag randomization, ghost preview, hold slot, and high scores.',
      longDescription:
        'Built from scratch in React JSX with responsive keyboard and mobile touch controls, wall-kick rotation, progressive level speed, Web Audio sound effects (mutable), and persistent best score tracking.',
      imageUrl: '/src/assets/images/project_tetris_app_1797927663724.jpg',
      technologies: ['React', 'JavaScript', 'Web Audio API'],
      liveDemoUrl: '/apps/tetris',
      githubUrl: '',
      featured: true,
    },
  ],
};

// Build direct WhatsApp chat URL only when a valid numeric phone is configured
export function getWhatsAppUrl(customMessage = 'Hello Victor, I would like to discuss a project.') {
  const digits = (siteConfig.whatsappPhone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(customMessage)}`;
}

// Restrict dynamic external links to safe schemes
export function isSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('mailto:')) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Format currency amounts consistently with tabular precision
export function formatCurrency(amount, currency = siteConfig.support.currency) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return `${currency} 0`;
  try {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency,
      minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toLocaleString('en-US', {
      minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

// Haversine great-circle distance calculation
export function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R_KM = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const km = R_KM * c;
  const miles = km * 0.621371;
  return { km, miles };
}
