export default function Navbar({
  activeView,
  onChangeView,
  savedCount,
  dbEngine,
  onLoadSample,
  onReset,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onChangeView('workspace')}
          className="group flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-teal-400 shadow-sm transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="6" cy="18" r="2.5" />
              <circle cx="18" cy="6" r="2.5" />
              <path d="M8.5 18H13a3 3 0 0 0 3-3V9a3 3 0 0 0-3-3h-2" />
              <path d="M11 6h4.5" />
            </svg>
          </span>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                SkillRoute
              </span>
              <span className="hidden rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-teal-700 uppercase sm:inline-flex">
                {dbEngine ? dbEngine : 'API'}
              </span>
            </div>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Structured Learning Paths
            </p>
          </div>
        </button>

        {/* View Switcher */}
        <nav
          aria-label="Primary view"
          className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-1"
        >
          <button
            type="button"
            onClick={() => onChangeView('workspace')}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all ${
              activeView === 'workspace'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Workspace
          </button>
          <button
            type="button"
            onClick={() => onChangeView('saved')}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all ${
              activeView === 'saved'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Saved Routes</span>
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none ${
                activeView === 'saved'
                  ? 'bg-teal-50 text-teal-700'
                  : 'bg-slate-200/80 text-slate-600'
              }`}
            >
              {savedCount}
            </span>
          </button>
        </nav>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:border-teal-300 hover:bg-teal-100 sm:inline-flex"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-3.5 w-3.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v3m0 12v3M3 12h3m12 0h3" />
              <circle cx="12" cy="12" r="4" />
            </svg>
            Load Sample
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            title="Clear current workspace and restore defaults"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-3.5 w-3.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
}
