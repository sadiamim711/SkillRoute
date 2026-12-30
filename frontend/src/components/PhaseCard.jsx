const TYPE_BADGE_STYLES = {
  Guide: 'bg-sky-50 text-sky-700 border-sky-200',
  Practice: 'bg-violet-50 text-violet-700 border-violet-200',
  Project: 'bg-amber-50 text-amber-800 border-amber-200',
  Video: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function PhaseCard({
  phase,
  visibleModules,
  isExpanded,
  isLast,
  onToggleExpand,
  onToggleModule,
}) {
  const totalCount = phase.modules.length;
  const doneCount = phase.modules.filter((m) => m.completed).length;
  const phaseHours = Math.round(phase.modules.reduce((sum, m) => sum + m.hours, 0) * 10) / 10;
  const progressPct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);
  const isPhaseDone = totalCount > 0 && doneCount === totalCount;
  const isPhaseStarted = doneCount > 0 && !isPhaseDone;

  return (
    <div className="relative flex gap-4 sm:gap-5">
      {/* Vertical route timeline column */}
      <div className="hidden flex-col items-center sm:flex">
        <div
          className={`mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
            isPhaseDone
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : isPhaseStarted
                ? 'border-teal-500 bg-teal-50 text-teal-700'
                : 'border-slate-300 bg-white text-slate-500'
          }`}
        >
          {isPhaseDone ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m5 12 5 5L20 7" />
            </svg>
          ) : (
            <span className="font-mono">{String(phase.order).padStart(2, '0')}</span>
          )}
        </div>
        {!isLast && (
          <div
            className={`mt-1 w-0.5 flex-1 rounded-full ${
              isPhaseDone ? 'bg-emerald-300' : 'bg-slate-200'
            }`}
          />
        )}
      </div>

      {/* Card body */}
      <section className="mb-4 min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-md">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="flex w-full cursor-pointer items-start justify-between gap-4 p-5 text-left transition hover:bg-slate-50/70"
        >
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase">
                Phase {String(phase.order).padStart(2, '0')}
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                {phase.weekLabel}
              </span>
              <span className="font-mono text-[11px] text-slate-500">{phaseHours} hrs</span>
              {isPhaseDone && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Completed
                </span>
              )}
            </div>

            <h3 className="font-display text-base font-bold text-slate-900 sm:text-lg">
              {phase.title}
            </h3>
            <p className="mt-1 text-sm text-slate-500">{phase.objective}</p>

            {/* Phase mini progress bar */}
            <div className="mt-3 flex items-center gap-3">
              <div className="h-1.5 max-w-[180px] flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isPhaseDone ? 'bg-emerald-500' : 'bg-teal-500'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-medium text-slate-600">
                {doneCount}/{totalCount} done
              </span>
            </div>
          </div>

          <span
            className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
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
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </button>

        {/* Modules list */}
        {isExpanded && (
          <div className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/40">
            {visibleModules.map((mod) => {
              const badgeStyle =
                TYPE_BADGE_STYLES[mod.type] || 'bg-slate-100 text-slate-700 border-slate-200';
              return (
                <label
                  key={mod.id}
                  className={`group flex cursor-pointer items-start gap-3.5 px-5 py-4 transition ${
                    mod.completed ? 'bg-emerald-50/30 hover:bg-emerald-50/50' : 'hover:bg-white'
                  }`}
                >
                  {/* Custom accessible checkbox */}
                  <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={mod.completed}
                      onChange={() => onToggleModule(phase.id, mod.id)}
                      className="peer sr-only"
                    />
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition ${
                        mod.completed
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white group-hover:border-teal-500'
                      }`}
                    >
                      {mod.completed && (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-3.5 w-3.5"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="m5 12 5 5L20 7" />
                        </svg>
                      )}
                    </span>
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold transition ${
                          mod.completed
                            ? 'text-slate-500 line-through decoration-slate-300'
                            : 'text-slate-900'
                        }`}
                      >
                        {mod.title}
                      </span>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${badgeStyle}`}
                        >
                          {mod.type}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                          {mod.hours}h
                        </span>
                      </div>
                    </div>

                    {mod.description && (
                      <p
                        className={`mt-1 text-xs leading-relaxed ${
                          mod.completed ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {mod.description}
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
