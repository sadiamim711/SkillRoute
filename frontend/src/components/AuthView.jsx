import { useState } from 'react';
import { loginUser, registerUser } from '../services/api';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function AuthView({ dbEngine, onAuthSuccess, notice }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  function validate() {
    if (mode === 'register' && !name.trim()) {
      return 'Please enter your name.';
    }
    if (!email.trim() || !EMAIL_RE.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!password) {
      return 'Please enter your password.';
    }
    if (mode === 'register' && password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const validationMsg = validate();
    if (validationMsg) {
      setError(validationMsg);
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const user =
        mode === 'register'
          ? await registerUser({
              name: name.trim(),
              email: email.trim().toLowerCase(),
              password,
            })
          : await loginUser({
              email: email.trim().toLowerCase(),
              password,
            });

      if (!user) {
        throw new Error('Authentication succeeded but no user profile was returned.');
      }
      onAuthSuccess(user, mode);
    } catch (err) {
      if (err.status === 409) {
        setError('An account with this email already exists. Try signing in instead.');
      } else if (err.status === 401) {
        setError('Invalid email or password. Please check your credentials and try again.');
      } else {
        setError(err.message || 'Authentication failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="bg-route-grid flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-teal-400 shadow-md">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-6 w-6"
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
          </div>
          <div className="inline-flex items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              SkillRoute
            </h1>
            {dbEngine && (
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-teal-700 uppercase">
                {dbEngine}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm text-slate-500">
            Sign in to generate, save, and track your personal learning roadmaps.
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7">
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mb-6 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {notice && !error && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="mt-0.5 h-4 w-4 shrink-0"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v4" />
                <path d="M12 16h.01" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    if (error) setError('');
                    setName(e.target.value);
                  }}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  if (error) setError('');
                  setEmail(e.target.value);
                }}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'register' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => {
                    if (error) setError('');
                    setPassword(e.target.value);
                  }}
                  placeholder={
                    mode === 'register' ? 'At least 6 characters' : 'Enter your password'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 pr-16 text-sm text-slate-900 placeholder-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:text-slate-800"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  {mode === 'register' ? 'Creating account...' : 'Signing in...'}
                </>
              ) : mode === 'register' ? (
                'Create Account'
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {mode === 'login' ? (
              <>
                New to SkillRoute?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="cursor-pointer font-semibold text-teal-700 hover:text-teal-800"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="cursor-pointer font-semibold text-teal-700 hover:text-teal-800"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          Sessions use HttpOnly cookies scoped to your local SkillRoute backend.
        </p>
      </div>
    </div>
  );
}
