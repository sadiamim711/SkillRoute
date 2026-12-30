export default function Navbar({
  activeView,
  onChangeView,
  savedCount,
  dbEngine,
  user,
  onLoadSample,
  onReset,
  onLogout,
}) {
  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onChangeView('workspace')}
          className="group flex shrink-0 cursor-pointer items-center gap-2.5 text-left focus:outline-none"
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
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:px-3.5 sm:text-sm ${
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
            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:gap-2 sm:px-3.5 sm:text-sm ${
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

        {/* Actions + User */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:border-teal-300 hover:bg-teal-100 xl:inline-flex"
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
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 md:inline-flex"
            title="Clear current workspace view"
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

          {user && (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-teal-400"
                title={`${user.name} (${user.email})`}
              >
                {initial}
              </div>
              <div className="hidden max-w-[150px] leading-tight lg:block">
                <div className="truncate text-xs font-semibold text-slate-900">
                  {user.name}
                </div>
                <div className="truncate text-[10px] text-slate-500">
                  {user.email}
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                title="Sign out"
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
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
