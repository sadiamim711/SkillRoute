import { useCallback, useEffect, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import GoalForm from './components/GoalForm';
import RoadmapBoard from './components/RoadmapBoard';
import SavedRoutesView from './components/SavedRoutesView';
import {
  checkHealth,
  deleteRoadmap,
  generateRoadmap,
  getRoadmap,
  listRoadmaps,
  toggleModule,
} from './services/api';

const DEFAULT_FORM = {
  targetSkill: 'Full-Stack Engineer',
  level: 'Beginner',
  weeklyHours: 10,
};

export default function App() {
  const [activeView, setActiveView] = useState('workspace');
  const [formValues, setFormValues] = useState(DEFAULT_FORM);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [activeRoadmap, setActiveRoadmap] = useState(null);
  const [status, setStatus] = useState('loading'); // 'ready' | 'loading' | 'empty' | 'error'
  const [errorMessage, setErrorMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [dbEngine, setDbEngine] = useState(null);
  const [toast, setToast] = useState(null); // { message, tone: 'info' | 'error' }

  const toastTimerRef = useRef(null);
  const lastActionRef = useRef(null);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadAllRoadmaps = useCallback(async ({ selectFirst = false } = {}) => {
    lastActionRef.current = () => loadAllRoadmaps({ selectFirst });
    setStatus('loading');
    setErrorMessage('');

    try {
      const [healthResult, routes] = await Promise.all([
        checkHealth().catch(() => null),
        listRoadmaps(),
      ]);

      if (healthResult?.db_engine) {
        setDbEngine(healthResult.db_engine);
      }

      setSavedRoutes(routes);

      if (selectFirst) {
        if (routes.length > 0) {
          setActiveRoadmap(routes[0]);
          setFormValues({
            targetSkill: routes[0].targetSkill || DEFAULT_FORM.targetSkill,
            level: routes[0].level || DEFAULT_FORM.level,
            weeklyHours: routes[0].weeklyHours || DEFAULT_FORM.weeklyHours,
          });
          setStatus('ready');
        } else {
          setActiveRoadmap(null);
          setStatus('empty');
        }
      } else {
        setStatus((prev) => (prev === 'loading' ? (routes.length > 0 ? 'ready' : 'empty') : prev));
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load roadmaps from the backend API.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadAllRoadmaps({ selectFirst: true });
  }, [loadAllRoadmaps]);

  async function handleGenerate(values) {
    const targetRole = values.targetSkill.trim();
    if (!targetRole) return;

    lastActionRef.current = () => handleGenerate(values);
    setActiveView('workspace');
    setIsGenerating(true);
    setStatus('loading');
    setErrorMessage('');

    try {
      const created = await generateRoadmap({
        target_role: targetRole,
        level: values.level,
        weekly_hours: Number(values.weeklyHours),
      });

      setActiveRoadmap(created);
      setSavedRoutes((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      setStatus('ready');

      const sourceLabel =
        created.source === 'gemini' ? 'Gemini AI' : 'structured fallback';
      showToast(`Generated "${created.title}" (${sourceLabel})`);
    } catch (err) {
      setErrorMessage(err.message || 'Unable to generate roadmap.');
      setStatus('error');
      showToast(err.message || 'Failed to generate roadmap', 'error');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleToggleModule(phaseId, moduleId) {
    if (!activeRoadmap) return;

    const previousRoadmap = activeRoadmap;
    const targetMod = activeRoadmap.phases
      .find((p) => p.id === phaseId)
      ?.modules.find((m) => m.id === moduleId);
    if (!targetMod) return;

    const nextCompleted = !targetMod.completed;

    // Optimistic update for snappy checkbox UX
    const optimistic = {
      ...activeRoadmap,
      updatedAt: 'Just now',
      phases: activeRoadmap.phases.map((phase) =>
        phase.id !== phaseId
          ? phase
          : {
              ...phase,
              modules: phase.modules.map((mod) =>
                mod.id !== moduleId ? mod : { ...mod, completed: nextCompleted }
              ),
            }
      ),
    };

    setActiveRoadmap(optimistic);
    setSavedRoutes((prev) =>
      prev.map((route) => (route.id === optimistic.id ? optimistic : route))
    );

    try {
      const result = await toggleModule(moduleId, nextCompleted);
      const serverCompleted = Boolean(result?.module?.is_completed);
      const serverStats = result?.stats || null;

      const synced = {
        ...optimistic,
        stats: serverStats ?? optimistic.stats,
        phases: optimistic.phases.map((phase) =>
          phase.id !== phaseId
            ? phase
            : {
                ...phase,
                modules: phase.modules.map((mod) =>
                  mod.id !== moduleId ? mod : { ...mod, completed: serverCompleted }
                ),
              }
        ),
      };

      setActiveRoadmap(synced);
      setSavedRoutes((prev) =>
        prev.map((route) => (route.id === synced.id ? synced : route))
      );
    } catch (err) {
      // Revert optimistic toggle on failure
      setActiveRoadmap(previousRoadmap);
      setSavedRoutes((prev) =>
        prev.map((route) =>
          route.id === previousRoadmap.id ? previousRoadmap : route
        )
      );
      showToast(err.message || 'Could not update module status.', 'error');
    }
  }

  async function handleOpenSavedRoute(routeId) {
    lastActionRef.current = () => handleOpenSavedRoute(routeId);
    setActiveView('workspace');
    setStatus('loading');
    setErrorMessage('');

    try {
      const detail = await getRoadmap(routeId);
      setActiveRoadmap(detail);
      setSavedRoutes((prev) =>
        prev.map((route) => (route.id === detail.id ? detail : route))
      );
      setFormValues({
        targetSkill: detail.targetSkill || DEFAULT_FORM.targetSkill,
        level: detail.level || DEFAULT_FORM.level,
        weeklyHours: detail.weeklyHours || DEFAULT_FORM.weeklyHours,
      });
      setStatus('ready');
      showToast(`Opened "${detail.title}"`);
    } catch (err) {
      setErrorMessage(err.message || 'Could not load selected roadmap.');
      setStatus('error');
      showToast(err.message || 'Failed to load roadmap', 'error');
    }
  }

  async function handleDeleteRoute(routeId) {
    const target = savedRoutes.find((r) => r.id === routeId) || activeRoadmap;
    try {
      await deleteRoadmap(routeId);
      setSavedRoutes((prev) => prev.filter((r) => r.id !== routeId));

      if (activeRoadmap?.id === routeId) {
        setActiveRoadmap(null);
        setStatus('empty');
      }
      showToast(`Deleted "${target?.title || 'roadmap'}"`);
    } catch (err) {
      showToast(err.message || 'Failed to delete roadmap', 'error');
    }
  }

  function handleLoadSample() {
    handleGenerate(DEFAULT_FORM);
  }

  function handleReset() {
    setActiveRoadmap(null);
    setFormValues(DEFAULT_FORM);
    setErrorMessage('');
    setStatus('empty');
    setActiveView('workspace');
    showToast('Cleared active workspace view');
  }

  function handleChangeView(view) {
    setActiveView(view);
    if (view === 'saved') {
      listRoadmaps()
        .then((routes) => setSavedRoutes(routes))
        .catch((err) =>
          showToast(err.message || 'Could not refresh saved routes.', 'error')
        );
    }
  }

  function handleRetry() {
    if (typeof lastActionRef.current === 'function') {
      lastActionRef.current();
    } else {
      loadAllRoadmaps({ selectFirst: true });
    }
  }

  return (
    <div className="bg-route-grid min-h-screen text-slate-900">
      <Navbar
        activeView={activeView}
        onChangeView={handleChangeView}
        savedCount={savedRoutes.length}
        dbEngine={dbEngine}
        onLoadSample={handleLoadSample}
        onReset={handleReset}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {activeView === 'workspace' ? (
          <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[370px_minmax(0,1fr)]">
            <div className="lg:sticky lg:top-24">
              <GoalForm
                formValues={formValues}
                onChange={setFormValues}
                onGenerate={handleGenerate}
                isLoading={isGenerating || status === 'loading'}
              />
            </div>

            <RoadmapBoard
              roadmap={activeRoadmap}
              status={status}
              errorMessage={errorMessage}
              onToggleModule={handleToggleModule}
              onDeleteRoute={handleDeleteRoute}
              onLoadSample={handleLoadSample}
              onRetry={handleRetry}
            />
          </div>
        ) : (
          <SavedRoutesView
            routes={savedRoutes}
            activeRouteId={activeRoadmap?.id}
            onOpenRoute={handleOpenSavedRoute}
            onDeleteRoute={handleDeleteRoute}
            onGoToWorkspace={() => setActiveView('workspace')}
          />
        )}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/10 ${
            toast.tone === 'error' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              toast.tone === 'error' ? 'bg-rose-200' : 'bg-teal-400'
            }`}
          />
          {toast.message}
        </div>
      )}
    </div>
  );
}
