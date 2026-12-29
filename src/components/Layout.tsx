import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  FileBarChart2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MAX_APPROVED_USERS, type PageId } from '../types';
import { countApprovedUsers } from '../lib/permissions';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS: { id: PageId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: <LayoutDashboard className="h-5 w-5" /> },
  { id: 'projects', label: 'Projects', shortLabel: 'Projects', icon: <FolderKanban className="h-5 w-5" /> },
  { id: 'money-in', label: 'Money In', shortLabel: 'In', icon: <ArrowDownLeft className="h-5 w-5" /> },
  { id: 'money-out', label: 'Money Out', shortLabel: 'Out', icon: <ArrowUpRight className="h-5 w-5" /> },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: <FileBarChart2 className="h-5 w-5" /> },
];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    mode,
    currentUser,
    activePage,
    setActivePage,
    darkMode,
    toggleDarkMode,
    signOut,
    teamUsers,
    setTeamModalOpen,
  } = useApp();

  const approvedCount = countApprovedUsers(teamUsers);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Site Tracker
            </p>
            <p className="truncate text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              Admin Workspace
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {NAV_ITEMS.map((item) => {
            const active =
              activePage === item.id ||
              (item.id === 'projects' && activePage === 'project-detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-4 text-sm font-semibold transition ${
                  active
                    ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setTeamModalOpen(true)}
            className="mt-4 flex min-h-[46px] w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Users className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <span className="flex-1 text-left">Team Access</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              {approvedCount}/{MAX_APPROVED_USERS}
            </span>
          </button>
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-3 rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/60">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {currentUser?.full_name}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {currentUser?.email}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold leading-tight text-slate-900 dark:text-white">
                Site Tracker
              </p>
              <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                Admin · {approvedCount}/{MAX_APPROVED_USERS}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTeamModalOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
              aria-label="Team Access"
            >
              <Users className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-amber-400"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-rose-600 dark:border-slate-700 dark:text-rose-400"
              aria-label="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>

        {mode === 'demo' && (
          <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
            <span>
              <strong>Demo Mode:</strong> Sample data on this device. Open{' '}
              <strong>Senthil Residence</strong> or test <strong>Team Access (max 5)</strong>.
            </span>
            <button
              type="button"
              onClick={signOut}
              className="shrink-0 font-bold underline underline-offset-2"
            >
              Switch User
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 md:px-7 md:py-7 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active =
              activePage === item.id ||
              (item.id === 'projects' && activePage === 'project-detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                  active
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
