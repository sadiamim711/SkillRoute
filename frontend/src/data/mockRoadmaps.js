export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const SKILL_SUGGESTIONS = [
  'Full-Stack Engineer',
  'AI / ML Engineer',
  'Data Analyst',
  'UI/UX Designer',
  'Cloud & DevOps',
];

function computeWeeks(phases, weeklyHours) {
  const safeHours = Math.max(1, Number(weeklyHours) || 10);
  let cursor = 1;

  return phases.map((phase) => {
    const phaseHours = phase.modules.reduce((sum, m) => sum + m.hours, 0);
    const span = Math.max(1, Math.ceil(phaseHours / safeHours));
    const startWeek = cursor;
    const endWeek = cursor + span - 1;
    cursor = endWeek + 1;

    return {
      ...phase,
      startWeek,
      endWeek,
      weekLabel: startWeek === endWeek ? `Week ${startWeek}` : `Weeks ${startWeek}–${endWeek}`,
    };
  });
}

export function getRoadmapStats(roadmap) {
  if (!roadmap) {
    return {
      totalWeeks: 0,
      totalHours: 0,
      completedHours: 0,
      totalModules: 0,
      completedModules: 0,
      inProgressModules: 0,
      completionPct: 0,
      completedPhases: 0,
    };
  }

  let totalHours = 0;
  let completedHours = 0;
  let totalModules = 0;
  let completedModules = 0;
  let completedPhases = 0;

  roadmap.phases.forEach((phase) => {
    const phaseDone = phase.modules.length > 0 && phase.modules.every((m) => m.completed);
    if (phaseDone) completedPhases += 1;

    phase.modules.forEach((mod) => {
      totalModules += 1;
      totalHours += mod.hours;
      if (mod.completed) {
        completedModules += 1;
        completedHours += mod.hours;
      }
    });
  });

  const lastPhase = roadmap.phases[roadmap.phases.length - 1];
  const totalWeeks = lastPhase
    ? lastPhase.endWeek
    : Math.max(1, Math.ceil(totalHours / Math.max(1, roadmap.weeklyHours)));

  const completionPct =
    totalModules === 0 ? 0 : Math.round((completedModules / totalModules) * 100);

  return {
    totalWeeks,
    totalHours: Math.round(totalHours * 10) / 10,
    completedHours: Math.round(completedHours * 10) / 10,
    totalModules,
    completedModules,
    inProgressModules: totalModules - completedModules,
    completionPct,
    completedPhases,
  };
}

const RAW_SAMPLE_FULLSTACK = {
  id: 'route-fullstack-sample',
  targetSkill: 'Full-Stack Engineer',
  title: 'Modern Full-Stack Web Developer',
  summary:
    'A practical, project-first path from responsive frontend architecture to REST APIs, relational databases, and production deployment.',
  level: 'Beginner',
  weeklyHours: 10,
  updatedAt: 'Today, 9:15 PM',
  isSample: true,
  phases: [
    {
      id: 'fs-phase-1',
      order: 1,
      title: 'Web Foundations & Modern UI',
      objective: 'Build accessible, responsive interfaces with semantic HTML, Tailwind CSS, and core JavaScript.',
      modules: [
        {
          id: 'fs-m1',
          title: 'Semantic HTML & Responsive Grid Systems',
          description: 'Master layout hierarchy, flexbox, CSS Grid, and mobile-first breakpoints.',
          type: 'Guide',
          hours: 5,
          completed: true,
        },
        {
          id: 'fs-m2',
          title: 'Modern JavaScript (ES6+ & Async)',
          description: 'Work fluently with promises, async/await, destructuring, and array transforms.',
          type: 'Practice',
          hours: 7,
          completed: true,
        },
        {
          id: 'fs-m3',
          title: 'Mini-Project: Interactive Portfolio Landing Page',
          description: 'Ship a fast, responsive UI with dark-neutral contrast and accessible navigation.',
          type: 'Project',
          hours: 8,
          completed: false,
        },
      ],
    },
    {
      id: 'fs-phase-2',
      order: 2,
      title: 'React Architecture & State Flow',
      objective: 'Design modular component trees, clean state hooks, and resilient client-side UX states.',
      modules: [
        {
          id: 'fs-m4',
          title: 'Component Composition & Reusable Props',
          description: 'Split complex screens into maintainable, single-responsibility React components.',
          type: 'Guide',
          hours: 6,
          completed: true,
        },
        {
          id: 'fs-m5',
          title: 'Forms, Validation & Async UI States',
          description: 'Build clear loading skeletons, empty states, validation errors, and retry flows.',
          type: 'Practice',
          hours: 6,
          completed: false,
        },
        {
          id: 'fs-m6',
          title: 'Mini-Project: Task Board with Filters & Local Storage',
          description: 'Wire interactive CRUD state, status filters, and instant progress calculations.',
          type: 'Project',
          hours: 8,
          completed: false,
        },
      ],
    },
    {
      id: 'fs-phase-3',
      order: 3,
      title: 'APIs, Databases & Backend Logic',
      objective: 'Design RESTful endpoints, model relational schemas in MySQL, and handle auth safely.',
      modules: [
        {
          id: 'fs-m7',
          title: 'Flask REST API Design & CORS',
          description: 'Create clean JSON routes, input validation, and structured HTTP error responses.',
          type: 'Video',
          hours: 6,
          completed: false,
        },
        {
          id: 'fs-m8',
          title: 'Relational Schema Design & SQL Queries',
          description: 'Normalize tables, add foreign keys, and write parameterized MySQL queries.',
          type: 'Practice',
          hours: 7,
          completed: false,
        },
        {
          id: 'fs-m9',
          title: 'Authentication & Environment Secrets',
          description: 'Store API keys safely in .env files and implement session/token basics.',
          type: 'Guide',
          hours: 5,
          completed: false,
        },
      ],
    },
    {
      id: 'fs-phase-4',
      order: 4,
      title: 'Capstone Integration & Launch',
      objective: 'Connect React to Flask + MySQL, verify edge cases, and deploy a demo-ready build.',
      modules: [
        {
          id: 'fs-m10',
          title: 'Full-Stack API Integration & Error Handling',
          description: 'Replace mock state with live fetch calls, retries, and optimistic UI updates.',
          type: 'Practice',
          hours: 6,
          completed: false,
        },
        {
          id: 'fs-m11',
          title: 'Capstone: Ship SkillRoute MVP Demo',
          description: 'Deploy frontend and backend, record a walkthrough, and polish documentation.',
          type: 'Project',
          hours: 10,
          completed: false,
        },
      ],
    },
  ],
};

const RAW_SAMPLE_AIML = {
  id: 'route-aiml-sample',
  targetSkill: 'AI / ML Engineer',
  title: 'Applied AI & Machine Learning Track',
  summary:
    'Go from Python data workflows and classical ML fundamentals to LLM APIs, RAG pipelines, and evaluation.',
  level: 'Intermediate',
  weeklyHours: 12,
  updatedAt: 'Yesterday',
  isSample: true,
  phases: [
    {
      id: 'ai-phase-1',
      order: 1,
      title: 'Data Foundations & Python ML Stack',
      objective: 'Clean tabular data, explore distributions, and establish reproducible experiment notebooks.',
      modules: [
        {
          id: 'ai-m1',
          title: 'NumPy, Pandas & Exploratory Analysis',
          description: 'Vectorized operations, missing-value handling, and quick feature checks.',
          type: 'Practice',
          hours: 6,
          completed: true,
        },
        {
          id: 'ai-m2',
          title: 'Linear Algebra & Probability Refresh',
          description: 'Build intuition for vectors, dot products, loss functions, and gradients.',
          type: 'Video',
          hours: 6,
          completed: true,
        },
      ],
    },
    {
      id: 'ai-phase-2',
      order: 2,
      title: 'Supervised Models & Evaluation',
      objective: 'Train baseline models, avoid leakage, and pick metrics aligned with product goals.',
      modules: [
        {
          id: 'ai-m3',
          title: 'Scikit-learn Pipelines & Cross-Validation',
          description: 'Compare logistic regression, random forests, and gradient boosting.',
          type: 'Practice',
          hours: 8,
          completed: true,
        },
        {
          id: 'ai-m4',
          title: 'Mini-Project: Churn Prediction Baseline',
          description: 'Document precision/recall trade-offs and feature importance clearly.',
          type: 'Project',
          hours: 9,
          completed: false,
        },
      ],
    },
    {
      id: 'ai-phase-3',
      order: 3,
      title: 'Generative AI & Structured Outputs',
      objective: 'Integrate Gemini/LLM APIs reliably with JSON schemas, grounding, and prompt evaluation.',
      modules: [
        {
          id: 'ai-m5',
          title: 'Prompt Engineering & JSON Schema Outputs',
          description: 'Guarantee typed, parseable responses with defensive fallback validation.',
          type: 'Guide',
          hours: 6,
          completed: false,
        },
        {
          id: 'ai-m6',
          title: 'Embeddings & Lightweight RAG Search',
          description: 'Chunk docs, store vectors, and retrieve relevant context before generation.',
          type: 'Project',
          hours: 10,
          completed: false,
        },
        {
          id: 'ai-m7',
          title: 'Eval Harness, Latency & Cost Controls',
          description: 'Measure hallucination rates, add caching, and monitor API spend.',
          type: 'Practice',
          hours: 7,
          completed: false,
        },
      ],
    },
  ],
};

const RAW_SAMPLE_DATA = {
  id: 'route-data-sample',
  targetSkill: 'Data Analyst',
  title: 'SQL-to-Insights Data Analytics Path',
  summary:
    'Turn messy business tables into crisp KPI dashboards, cohort reports, and actionable stakeholder stories.',
  level: 'Beginner',
  weeklyHours: 8,
  updatedAt: '2 days ago',
  isSample: true,
  phases: [
    {
      id: 'da-phase-1',
      order: 1,
      title: 'SQL Fluency & Data Modeling',
      objective: 'Query multi-table datasets accurately with joins, CTEs, and window functions.',
      modules: [
        {
          id: 'da-m1',
          title: 'Joins, Aggregations & Filtering Patterns',
          description: 'Answer everyday revenue, retention, and funnel questions with clean SQL.',
          type: 'Practice',
          hours: 6,
          completed: true,
        },
        {
          id: 'da-m2',
          title: 'CTEs & Window Functions',
          description: 'Calculate running totals, rankings, and month-over-month deltas.',
          type: 'Guide',
          hours: 6,
          completed: false,
        },
      ],
    },
    {
      id: 'da-phase-2',
      order: 2,
      title: 'Dashboards & Storytelling',
      objective: 'Visualize metrics clearly without clutter and communicate decisions concisely.',
      modules: [
        {
          id: 'da-m3',
          title: 'Metric Trees & Chart Selection',
          description: 'Match the right chart type to trends, comparisons, and distributions.',
          type: 'Video',
          hours: 5,
          completed: false,
        },
        {
          id: 'da-m4',
          title: 'Mini-Project: Executive SaaS KPI Dashboard',
          description: 'Present churn, activation, and MRR insights in a 5-slide readout.',
          type: 'Project',
          hours: 8,
          completed: false,
        },
      ],
    },
  ],
};

export function createSampleRoadmaps() {
  return [RAW_SAMPLE_FULLSTACK, RAW_SAMPLE_AIML, RAW_SAMPLE_DATA].map((route) => ({
    ...route,
    phases: computeWeeks(route.phases, route.weeklyHours),
  }));
}

export function generateMockRoadmap({ targetSkill, level, weeklyHours }) {
  const cleanSkill = targetSkill.trim();
  const lower = cleanSkill.toLowerCase();
  const safeHours = Math.max(2, Math.min(40, Number(weeklyHours) || 10));

  let base;
  if (lower.includes('ai') || lower.includes('ml') || lower.includes('machine')) {
    base = RAW_SAMPLE_AIML;
  } else if (lower.includes('data') || lower.includes('sql') || lower.includes('analyst')) {
    base = RAW_SAMPLE_DATA;
  } else if (lower.includes('full') || lower.includes('web') || lower.includes('react')) {
    base = RAW_SAMPLE_FULLSTACK;
  } else {
    base = {
      id: `route-custom-${Date.now()}`,
      targetSkill: cleanSkill,
      title: `${cleanSkill} Mastery Route`,
      summary: `A structured, milestone-driven learning path tailored for ${level.toLowerCase()} pace targeting ${cleanSkill} at ${safeHours} hrs/week.`,
      level,
      weeklyHours: safeHours,
      updatedAt: 'Just now',
      isSample: false,
      phases: [
        {
          id: `c-phase-1-${Date.now()}`,
          order: 1,
          title: `Core Principles of ${cleanSkill}`,
          objective: `Lock in the foundational concepts, vocabulary, and everyday tooling used in ${cleanSkill}.`,
          modules: [
            {
              id: `c-m1-${Date.now()}`,
              title: `${cleanSkill} Mental Model & Tooling Setup`,
              description: 'Configure your local workspace and map out the essential ecosystem.',
              type: 'Guide',
              hours: 4,
              completed: false,
            },
            {
              id: `c-m2-${Date.now()}`,
              title: 'Core Fundamentals Deep Dive',
              description: 'Work through guided exercises covering the 20% of concepts used 80% of the time.',
              type: 'Video',
              hours: 6,
              completed: false,
            },
            {
              id: `c-m3-${Date.now()}`,
              title: 'Guided Starter Exercise',
              description: 'Complete a bite-sized deliverable to turn passive reading into active skill.',
              type: 'Practice',
              hours: 5,
              completed: false,
            },
          ],
        },
        {
          id: `c-phase-2-${Date.now()}`,
          order: 2,
          title: 'Applied Workflows & Real Patterns',
          objective: 'Move beyond tutorials by solving realistic problems and adopting best practices.',
          modules: [
            {
              id: `c-m4-${Date.now()}`,
              title: 'Industry Patterns & Trade-Offs',
              description: 'Compare common approaches, pitfalls, and debugging strategies.',
              type: 'Guide',
              hours: 6,
              completed: false,
            },
            {
              id: `c-m5-${Date.now()}`,
              title: `Mini-Project: Real-World ${cleanSkill} Prototype`,
              description: 'Design, build, and critique a scoped project from scratch.',
              type: 'Project',
              hours: 9,
              completed: false,
            },
          ],
        },
        {
          id: `c-phase-3-${Date.now()}`,
          order: 3,
          title: 'Portfolio Capstone & Readiness',
          objective: 'Polish a flagship case study, gather feedback, and validate your skill level.',
          modules: [
            {
              id: `c-m6-${Date.now()}`,
              title: 'Testing, Review & Performance Polish',
              description: 'Audit quality, document decisions, and sharpen your final output.',
              type: 'Practice',
              hours: 5,
              completed: false,
            },
            {
              id: `c-m7-${Date.now()}`,
              title: `Capstone: End-to-End ${cleanSkill} Showcase`,
              description: 'Publish a demo-ready deliverable with a crisp README and walkthrough.',
              type: 'Project',
              hours: 10,
              completed: false,
            },
          ],
        },
      ],
    };
  }

  // Adjust phase depth slightly by level so the mock feels responsive
  const levelFactor = level === 'Advanced' ? 0.8 : level === 'Intermediate' ? 0.95 : 1.05;
  const sourcePhases =
    level === 'Advanced' && base.phases.length > 3 ? base.phases.slice(1) : base.phases;

  const adjustedPhases = sourcePhases.map((phase, pIdx) => ({
    ...phase,
    id: `${phase.id}-${Date.now()}-${pIdx}`,
    order: pIdx + 1,
    modules: phase.modules.map((mod, mIdx) => ({
      ...mod,
      id: `${mod.id}-${Date.now()}-${pIdx}-${mIdx}`,
      hours: Math.max(2, Math.round(mod.hours * levelFactor)),
      completed: false,
    })),
  }));

  return {
    id: `route-${Date.now()}`,
    targetSkill: cleanSkill,
    title:
      base === RAW_SAMPLE_FULLSTACK || base === RAW_SAMPLE_AIML || base === RAW_SAMPLE_DATA
        ? `${cleanSkill} (${level} Track)`
        : base.title,
    summary: base.summary,
    level,
    weeklyHours: safeHours,
    updatedAt: 'Just now',
    isSample: false,
    phases: computeWeeks(adjustedPhases, safeHours),
  };
}
