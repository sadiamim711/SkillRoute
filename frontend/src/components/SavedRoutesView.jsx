import { getRoadmapStats } from '../data/mockRoadmaps';

export default function SavedRoutesView({
  routes,
  activeRouteId,
  onOpenRoute,
  onDeleteRoute,
  onGoToWorkspace,
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Saved Routes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Switch between saved roadmaps or open one in the workspace to update progress.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToWorkspace}
          className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          <span>+ New Route</span>
        </button>
      </div>

      {routes.length === 0 ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-6 w-6"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900">No saved routes</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Save any generated or sample roadmap from the Workspace tab to revisit it here.
          </p>
          <button
            type="button"
            onClick={onGoToWorkspace}
            className="mt-5 cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Go to Workspace
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {routes.map((route) => {
            const stats = getRoadmapStats(route);
            const isActive = route.id === activeRouteId;

            return (
              <article
                key={route.id}
                className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${
                  isActive ? 'border-teal-400 ring-1 ring-teal-200' : 'border-slate-200/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                      {route.level}
                    </span>
                    {route.source && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          route.source === 'gemini'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {route.source === 'gemini' ? 'Gemini' : 'Fallback'}
                      </span>
                    )}
                    {isActive && (
                      <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRoute(route.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    title="Delete saved route"
                    aria-label={`Delete ${route.title}`}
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
                  </button>
                </div>

                <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
                  {route.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {route.summary}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                  <div>
                    <div className="font-mono text-sm font-semibold text-slate-900">
                      {stats.totalWeeks}w
                    </div>
                    <div className="text-[10px] text-slate-500">Duration</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-semibold text-slate-900">
                      {stats.totalHours}h
                    </div>
                    <div className="text-[10px] text-slate-500">Total</div>
                  </div>
                  <div>
                    <div className="font-mono text-sm font-semibold text-teal-700">
                      {stats.completionPct}%
                    </div>
                    <div className="text-[10px] text-slate-500">Done</div>
                  </div>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      stats.completionPct === 100 ? 'bg-emerald-500' : 'bg-teal-600'
                    }`}
                    style={{ width: `${stats.completionPct}%` }}
                  />
                </div>

                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-[11px] text-slate-400">
                    {route.phases.length} phases · {stats.totalModules} modules
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenRoute(route.id)}
                    className="cursor-pointer rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-600"
                  >
                    Open Route
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
