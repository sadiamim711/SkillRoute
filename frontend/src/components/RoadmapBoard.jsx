import { useEffect, useMemo, useState } from 'react';
import { getRoadmapStats } from '../data/mockRoadmaps';
import PhaseCard from './PhaseCard';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

function ProgressRing({ percentage }) {
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
      <circle
        cx="24"
        cy="24"
        r={radius}
        fill="none"
        stroke="#e2e8f0"
        strokeWidth="4.5"
      />
      <circle
        cx="24"
        cy="24"
        r={radius}
        fill="none"
        stroke={percentage === 100 ? '#10b981' : '#0d9488'}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="transition-all duration-500 ease-out"
      />
    </svg>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading roadmap">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" />
          <p className="text-sm font-semibold text-slate-700">
            Charting your SkillRoute roadmap...
          </p>
        </div>
        <div className="mt-4 h-6 w-2/3 rounded-lg skeleton-shimmer" />
        <div className="mt-2 h-4 w-full max-w-xl rounded-md skeleton-shimmer" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="h-3 w-20 rounded skeleton-shimmer" />
            <div className="mt-3 h-7 w-16 rounded-md skeleton-shimmer" />
            <div className="mt-2 h-2.5 w-24 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>

      {[1, 2].map((i) => (
        <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex gap-2">
            <div className="h-4 w-16 rounded skeleton-shimmer" />
            <div className="h-4 w-20 rounded skeleton-shimmer" />
          </div>
          <div className="mt-3 h-5 w-1/2 rounded skeleton-shimmer" />
          <div className="mt-2 h-3.5 w-3/4 rounded skeleton-shimmer" />
          <div className="mt-5 space-y-2.5">
            <div className="h-12 w-full rounded-xl skeleton-shimmer" />
            <div className="h-12 w-full rounded-xl skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ onLoadSample }) {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/90 px-6 py-14 text-center shadow-sm">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 ring-1 ring-teal-200">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-7 w-7"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <path d="M8.5 18H12a3 3 0 0 0 3-3V9a3 3 0 0 1 3-3" />
          <path d="M6 12V6a2 2 0 0 1 2-2h2" />
        </svg>
      </div>
      <h3 className="font-display text-xl font-bold text-slate-900">
        No active roadmap yet
      </h3>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Enter your target skill, level, and weekly study hours on the left to generate a phased
        plan — or load a curated sample route to explore the workspace right away.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onLoadSample}
          className="cursor-pointer rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          Load Sample Roadmap
        </button>
        <button
          type="button"
          onClick={() => document.getElementById('target-skill')?.focus()}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Start from Goal Form
        </button>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry, onLoadSample }) {
  return (
    <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-14 text-center shadow-sm">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-7 w-7"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      </div>
      <span className="mb-2 rounded-full bg-rose-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-700">
        API_ERROR
      </span>
      <h3 className="font-display text-xl font-bold text-slate-900">
        Unable to load roadmap
      </h3>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        {message ||
          'Something went wrong while communicating with the SkillRoute backend API. Please try again.'}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Try Again
        </button>
        <button
          type="button"
          onClick={onLoadSample}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Generate Sample Roadmap
        </button>
      </div>
    </div>
  );
}

export default function RoadmapBoard({
  roadmap,
  status,
  errorMessage,
  onToggleModule,
  onDeleteRoute,
  onLoadSample,
  onRetry,
}) {
  const [filter, setFilter] = useState('all');
  const [expandedPhases, setExpandedPhases] = useState({});

  // Reset expand state cleanly whenever a new roadmap is loaded
  useEffect(() => {
    if (!roadmap) {
      setExpandedPhases({});
      return;
    }
    const defaults = {};
    roadmap.phases.forEach((p, idx) => {
      defaults[p.id] = idx < 2 || p.modules.some((m) => !m.completed);
    });
    setExpandedPhases(defaults);
    setFilter('all');
  }, [roadmap?.id]);

  const stats = useMemo(() => getRoadmapStats(roadmap), [roadmap]);

  const filteredPhases = useMemo(() => {
    if (!roadmap) return [];
    return roadmap.phases
      .map((phase) => {
        const visibleModules = phase.modules.filter((mod) => {
          if (filter === 'completed') return mod.completed;
          if (filter === 'in_progress') return !mod.completed;
          return true;
        });
        return { phase, visibleModules };
      })
      .filter((entry) => entry.visibleModules.length > 0);
  }, [roadmap, filter]);

  if (status === 'loading') {
    return <LoadingSkeleton />;
  }

  if (status === 'error') {
    return (
      <ErrorState
        message={errorMessage}
        onRetry={onRetry}
        onLoadSample={onLoadSample}
      />
    );
  }

  if (status === 'empty' || !roadmap) {
    return <EmptyState onLoadSample={onLoadSample} />;
  }

  const allExpanded =
    filteredPhases.length > 0 &&
    filteredPhases.every(({ phase }) => expandedPhases[phase.id]);

  function toggleAllPhases() {
    const next = {};
    roadmap.phases.forEach((phase) => {
      next[phase.id] = !allExpanded;
    });
    setExpandedPhases(next);
  }

  function handleTogglePhase(phaseId) {
    setExpandedPhases((prev) => ({
      ...prev,
      [phaseId]: !prev[phaseId],
    }));
  }

  const filterCounts = {
    all: stats.totalModules,
    in_progress: stats.inProgressModules,
    completed: stats.completedModules,
  };

  return (
    <div className="space-y-5">
      {/* Roadmap Header Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
                {roadmap.level}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                {roadmap.weeklyHours} hrs/wk
              </span>
              {roadmap.source && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                    roadmap.source === 'gemini'
                      ? 'bg-sky-50 text-sky-700 ring-sky-200'
                      : 'bg-amber-50 text-amber-800 ring-amber-200'
                  }`}
                >
                  {roadmap.source === 'gemini' ? 'Gemini AI' : 'Fallback'}
                </span>
              )}
              <span className="text-[11px] text-slate-400">Updated {roadmap.updatedAt}</span>
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              {roadmap.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              {roadmap.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onDeleteRoute(roadmap.id)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 6h18" />
              <path d="M8 6V4h8v2" />
              <path d="M19 6l-1 14H6L5 6" />
            </svg>
            Delete Route
          </button>
        </div>

        {/* Full-width progress rail */}
        <div className="h-1.5 w-full bg-slate-100">
          <div
            className={`h-full transition-all duration-500 ease-out ${
              stats.completionPct === 100 ? 'bg-emerald-500' : 'bg-teal-600'
            }`}
            style={{ width: `${stats.completionPct}%` }}
          />
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Total Weeks
          </span>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold text-slate-900">
              {stats.totalWeeks}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {stats.totalWeeks === 1 ? 'week' : 'weeks'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            At {roadmap.weeklyHours} hrs/week pace
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Est. Hours
          </span>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold text-slate-900">
              {stats.totalHours}
            </span>
            <span className="text-xs font-medium text-slate-500">hrs</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats.completedHours}h logged complete
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div>
            <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Completion
            </span>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900">
              {stats.completionPct}%
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {stats.completedModules}/{stats.totalModules} modules
            </p>
          </div>
          <ProgressRing percentage={stats.completionPct} />
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Phases Done
          </span>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold text-slate-900">
              {stats.completedPhases}
            </span>
            <span className="text-xs font-medium text-slate-500">
              / {roadmap.phases.length}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats.inProgressModules} modules remaining
          </p>
        </div>
      </div>

      {/* Filter Tabs & Expand Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter modules by status"
          className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {filterCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleAllPhases}
          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
        >
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      {/* Phase Cards Timeline */}
      {filteredPhases.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="font-display text-base font-bold text-slate-900">
            {filter === 'completed'
              ? 'No completed modules yet'
              : 'All modules are complete!'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {filter === 'completed'
              ? 'Check off any module in your roadmap to track progress here.'
              : 'Nice work — every milestone in this route is marked done.'}
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-4 cursor-pointer rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Show all modules
          </button>
        </div>
      ) : (
        <div className="pt-1">
          {filteredPhases.map(({ phase, visibleModules }, idx) => (
            <PhaseCard
              key={phase.id}
              phase={phase}
              visibleModules={visibleModules}
              isExpanded={!!expandedPhases[phase.id]}
              isLast={idx === filteredPhases.length - 1}
              onToggleExpand={() => handleTogglePhase(phase.id)}
              onToggleModule={onToggleModule}
            />
          ))}
        </div>
      )}
    </div>
  );
}
