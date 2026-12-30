import { useEffect, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import GoalForm from './components/GoalForm';
import RoadmapBoard from './components/RoadmapBoard';
import SavedRoutesView from './components/SavedRoutesView';
import { createSampleRoadmaps, generateMockRoadmap } from './data/mockRoadmaps';

const DEFAULT_FORM = {
  targetSkill: 'Full-Stack Engineer',
  level: 'Beginner',
  weeklyHours: 10,
};

export default function App() {
  const initialSamples = useRef(createSampleRoadmaps()).current;

  const [activeView, setActiveView] = useState('workspace');
  const [formValues, setFormValues] = useState(DEFAULT_FORM);
  const [savedRoutes, setSavedRoutes] = useState(initialSamples);
  const [activeRoadmap, setActiveRoadmap] = useState(initialSamples[0]);
  const [status, setStatus] = useState('ready'); // 'ready' | 'loading' | 'empty' | 'error'
  const [errorMessage, setErrorMessage] = useState('');
  const [toast, setToast] = useState('');

  const genTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (genTimerRef.current) clearTimeout(genTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function showToast(msg) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }

  function clearPendingGeneration() {
    if (genTimerRef.current) {
      clearTimeout(genTimerRef.current);
      genTimerRef.current = null;
    }
  }

  function handleGenerate(values) {
    clearPendingGeneration();
    setActiveView('workspace');
    setStatus('loading');
    setErrorMessage('');

    const trimmed = values.targetSkill.trim();

    genTimerRef.current = setTimeout(() => {
      // Typing "error" triggers the mock error state for quick testing
      if (trimmed.toLowerCase() === 'error') {
        setStatus('error');
        setErrorMessage(
          'Simulated generation failure triggered by target "error". Replace this with your Flask + Gemini API call later.'
        );
        return;
      }

      const nextRoadmap = generateMockRoadmap(values);
      setActiveRoadmap(nextRoadmap);
      setStatus('ready');
      showToast(`Generated mock roadmap for ${trimmed}`);
    }, 650);
  }

  function handleToggleModule(phaseId, moduleId) {
    if (!activeRoadmap) return;

    const updated = {
      ...activeRoadmap,
      updatedAt: 'Just now',
      phases: activeRoadmap.phases.map((phase) =>
        phase.id !== phaseId
          ? phase
          : {
              ...phase,
              modules: phase.modules.map((mod) =>
                mod.id !== moduleId ? mod : { ...mod, completed: !mod.completed }
              ),
            }
      ),
    };

    setActiveRoadmap(updated);
    setSavedRoutes((prev) =>
      prev.map((route) => (route.id === updated.id ? updated : route))
    );
  }

  function handleSaveRoute(route) {
    if (!route) return;
    setSavedRoutes((prev) => {
      const exists = prev.some((item) => item.id === route.id);
      if (exists) {
        showToast('Removed from Saved Routes');
        return prev.filter((item) => item.id !== route.id);
      }
      showToast('Saved to Saved Routes');
      return [route, ...prev];
    });
  }

  function handleOpenSavedRoute(routeId) {
    const found = savedRoutes.find((r) => r.id === routeId);
    if (!found) return;
    clearPendingGeneration();
    setActiveRoadmap(found);
    setFormValues({
      targetSkill: found.targetSkill,
      level: found.level,
      weeklyHours: found.weeklyHours,
    });
    setStatus('ready');
    setActiveView('workspace');
    showToast(`Opened "${found.title}"`);
  }

  function handleDeleteSavedRoute(routeId) {
    setSavedRoutes((prev) => prev.filter((r) => r.id !== routeId));
    if (activeRoadmap?.id === routeId) {
      showToast('Removed saved copy (still open in workspace)');
    } else {
      showToast('Deleted saved route');
    }
  }

  function handleLoadSample() {
    clearPendingGeneration();
    const freshSamples = createSampleRoadmaps();
    setSavedRoutes((prev) => (prev.length === 0 ? freshSamples : prev));
    const sample = freshSamples[0];
    setActiveRoadmap(sample);
    setFormValues({
      targetSkill: sample.targetSkill,
      level: sample.level,
      weeklyHours: sample.weeklyHours,
    });
    setErrorMessage('');
    setStatus('ready');
    setActiveView('workspace');
    showToast('Loaded sample Full-Stack roadmap');
  }

  function handleReset() {
    clearPendingGeneration();
    const freshSamples = createSampleRoadmaps();
    setSavedRoutes(freshSamples);
    setActiveRoadmap(null);
    setFormValues(DEFAULT_FORM);
    setErrorMessage('');
    setStatus('empty');
    setActiveView('workspace');
    showToast('Workspace reset to empty state');
  }

  function handlePreviewState(nextState) {
    clearPendingGeneration();
    setActiveView('workspace');
    if (nextState === 'ready') {
      if (!activeRoadmap) {
        const sample = savedRoutes[0] || createSampleRoadmaps()[0];
        setActiveRoadmap(sample);
      }
      setErrorMessage('');
      setStatus('ready');
    } else if (nextState === 'loading') {
      setStatus('loading');
    } else if (nextState === 'empty') {
      setStatus('empty');
    } else if (nextState === 'error') {
      setErrorMessage(
        'Previewing error state. Retry will regenerate using your current Goal Form values.'
      );
      setStatus('error');
    }
  }

  const isCurrentSaved = activeRoadmap
    ? savedRoutes.some((item) => item.id === activeRoadmap.id)
    : false;

  return (
    <div className="bg-route-grid min-h-screen text-slate-900">
      <Navbar
        activeView={activeView}
        onChangeView={setActiveView}
        savedCount={savedRoutes.length}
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
                isLoading={status === 'loading'}
                activeStatus={status}
                onPreviewState={handlePreviewState}
              />
            </div>

            <RoadmapBoard
              roadmap={activeRoadmap}
              status={status}
              errorMessage={errorMessage}
              isSaved={isCurrentSaved}
              onToggleModule={handleToggleModule}
              onSaveRoute={handleSaveRoute}
              onLoadSample={handleLoadSample}
              onRetry={() => handleGenerate(formValues)}
            />
          </div>
        ) : (
          <SavedRoutesView
            routes={savedRoutes}
            activeRouteId={activeRoadmap?.id}
            onOpenRoute={handleOpenSavedRoute}
            onDeleteRoute={handleDeleteSavedRoute}
            onGoToWorkspace={() => setActiveView('workspace')}
          />
        )}
      </main>

      {/* Subtle toast feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/10"
        >
          <span className="h-2 w-2 rounded-full bg-teal-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
