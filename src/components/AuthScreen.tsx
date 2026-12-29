import React, { useState } from 'react';
import { Building2, Clock, Lock, Moon, Shield, ShieldAlert, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MAX_APPROVED_USERS } from '../types';

export const AuthScreen: React.FC = () => {
  const {
    mode,
    currentUser,
    demoUsers,
    signInLive,
    signUpLive,
    signInDemo,
    signOut,
    darkMode,
    toggleDarkMode,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (currentUser && currentUser.status !== 'approved') {
    const blocked = currentUser.status === 'blocked';
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
              blocked
                ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                : 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
            }`}
          >
            {blocked ? <ShieldAlert className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
          </div>
          <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">
            {blocked ? 'Access Blocked' : 'Waiting for Approval'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {blocked
              ? 'Your account does not have access to Site Tracker. Only up to 5 approved Admin users can access company data.'
              : `Hi ${currentUser.full_name}, your account is waiting for approval. Only up to ${MAX_APPROVED_USERS} approved Admin users are allowed.`}
          </p>
          <p className="mt-3 text-xs text-slate-400">{currentUser.email}</p>

          <button
            type="button"
            onClick={signOut}
            className="mt-6 min-h-[46px] w-full rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  async function handleLiveSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await signInLive(email.trim(), password);
      } else {
        await signUpLive(email.trim(), password, fullName.trim());
        showToast('success', 'Account created! Wait for approval (max 5 Admins allowed).');
        setTab('login');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-white to-amber-50 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <button
        type="button"
        onClick={toggleDarkMode}
        className="absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-400"
        aria-label="Toggle light and dark mode"
      >
        {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>

      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-2xl shadow-slate-200/60 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-600 text-white shadow-lg shadow-amber-600/30">
            <Building2 className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Site Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Simple money, floors & work type tracking for your projects
          </p>
        </div>

        {mode === 'live' ? (
          <>
            <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['login', 'signup'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition ${
                    tab === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
                >
                  {t === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              ))}
            </div>

            <form onSubmit={handleLiveSubmit} className="mt-5 space-y-4">
              {tab === 'signup' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Arjun Mehta"
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-xl bg-amber-600 text-sm font-bold text-white shadow-md shadow-amber-600/20 hover:bg-amber-700 disabled:opacity-60"
              >
                {submitting
                  ? 'Please wait...'
                  : tab === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Lock className="h-3.5 w-3.5" />
              <span>Private & encrypted. Max {MAX_APPROVED_USERS} approved Admins.</span>
            </div>
          </>
        ) : (
          <div className="mt-6">
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <strong>Demo Mode:</strong> Try <strong>Senthil Residence</strong> (with Main Building,
              Compound Wall & Interior) and test approving up to <strong>5 / 5 Admins</strong> in
              Team Access.
            </div>

            <div className="space-y-2">
              {demoUsers.slice(0, 3).map((user) => {
                const isApp = user.status === 'approved';
                return (
                  <button
                    key={user.user_id}
                    type="button"
                    onClick={() => signInDemo(user.user_id)}
                    className="flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left transition hover:border-amber-500 hover:bg-amber-50/50 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isApp
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {isApp ? <Shield className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {user.full_name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {isApp
                          ? 'Approved Admin — full access'
                          : 'Pending — blocked until approved'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
