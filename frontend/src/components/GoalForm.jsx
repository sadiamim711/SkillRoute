import { useState } from 'react';
import { LEVELS, SKILL_SUGGESTIONS } from '../data/mockRoadmaps';

const HOUR_PRESETS = [5, 10, 15, 20];

export default function GoalForm({
  formValues,
  onChange,
  onGenerate,
  isLoading,
  activeStatus,
  onPreviewState,
}) {
  const [validationError, setValidationError] = useState('');

  const paceLabel =
    formValues.weeklyHours <= 6
      ? 'Steady pace'
      : formValues.weeklyHours <= 12
        ? 'Balanced pace'
        : formValues.weeklyHours <= 20
          ? 'Focused sprint'
          : 'Intensive bootcamp';

  function handleSubmit(e) {
    e.preventDefault();
    if (!formValues.targetSkill.trim()) {
      setValidationError('Enter a target skill or role to generate a roadmap.');
      return;
    }
    setValidationError('');
    onGenerate(formValues);
  }

  return (
    <aside className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
            Route Builder
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Define your learning goal
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Set your target role, experience level, and weekly commitment to chart a roadmap.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {/* Target Skill or Role */}
          <div>
            <label
              htmlFor="target-skill"
              className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
            >
              Target Skill or Role
            </label>
            <input
              id="target-skill"
              type="text"
              value={formValues.targetSkill}
              onChange={(e) => {
                if (validationError) setValidationError('');
                onChange({ ...formValues, targetSkill: e.target.value });
              }}
              placeholder="e.g., Full-Stack Engineer, React, SQL"
              className={`w-full rounded-xl border bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 ${
                validationError
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
              }`}
            />
            {validationError && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{validationError}</p>
            )}

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SKILL_SUGGESTIONS.map((suggestion) => {
                const isSelected =
                  formValues.targetSkill.trim().toLowerCase() === suggestion.toLowerCase();
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setValidationError('');
                      onChange({ ...formValues, targetSkill: suggestion });
                    }}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      isSelected
                        ? 'border-teal-500 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Current Level */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase">
              Current Level
            </span>
            <div
              role="radiogroup"
              aria-label="Current level"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
            >
              {LEVELS.map((level) => {
                const active = formValues.level === level;
                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChange({ ...formValues, level })}
                    className={`cursor-pointer rounded-lg px-2 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Hours */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="weekly-hours"
                className="text-xs font-semibold tracking-wide text-slate-700 uppercase"
              >
                Weekly Hours
              </label>
              <span className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">{paceLabel}</span>
                <span className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-800">
                  {formValues.weeklyHours}h/wk
                </span>
              </span>
            </div>

            <input
              id="weekly-hours"
              type="range"
              min="2"
              max="30"
              step="1"
              value={formValues.weeklyHours}
              onChange={(e) =>
                onChange({ ...formValues, weeklyHours: Number(e.target.value) })
              }
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-teal-600"
            />

            <div className="mt-2.5 flex items-center justify-between gap-2">
              {HOUR_PRESETS.map((hrs) => {
                const selected = formValues.weeklyHours === hrs;
                return (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => onChange({ ...formValues, weeklyHours: hrs })}
                    className={`flex-1 cursor-pointer rounded-lg border py-1 font-mono text-xs font-medium transition ${
                      selected
                        ? 'border-teal-500 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {hrs}h
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Generating Roadmap...
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-4 w-4"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
                Generate Roadmap
              </>
            )}
          </button>
        </form>
      </div>

      {/* Subtle UI state previewer for hackathon testing */}
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Preview UI States
          </span>
          <span className="font-mono text-[10px] text-slate-400">mock tester</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'ready', label: 'Ready' },
            { id: 'loading', label: 'Loading' },
            { id: 'empty', label: 'Empty' },
            { id: 'error', label: 'Error' },
          ].map((stateItem) => {
            const active = activeStatus === stateItem.id;
            return (
              <button
                key={stateItem.id}
                type="button"
                onClick={() => onPreviewState(stateItem.id)}
                className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? stateItem.id === 'error'
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {stateItem.label}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
