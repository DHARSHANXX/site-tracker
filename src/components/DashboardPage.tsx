import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  DatabaseBackup,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  formatINR,
  formatINRCompact,
  formatMonthLabel,
  getBackupStatus,
} from '../lib/format';
import { EXPENSE_CATEGORIES } from '../types';
import { ProgressBar } from './ProgressBar';

const CATEGORY_COLORS = ['#d97706', '#2563eb', '#8b5cf6', '#ec4899', '#10b981', '#64748b'];

export const DashboardPage: React.FC = () => {
  const {
    projectSummaries,
    moneyIn,
    moneyOut,
    lastBackupAt,
    downloadBackupNow,
    setActivePage,
    openProjectDetail,
    darkMode,
    showToast,
  } = useApp();
  const [backingUp, setBackingUp] = useState(false);

  const totals = useMemo(() => {
    const received = moneyIn.reduce((s, r) => s + Number(r.amount || 0), 0);
    const spent = moneyOut.reduce((s, r) => s + Number(r.amount || 0), 0);
    return { received, spent, balance: received - spent };
  }, [moneyIn, moneyOut]);

  const backupInfo = useMemo(() => getBackupStatus(lastBackupAt), [lastBackupAt]);

  const categoryData = useMemo(
    () =>
      EXPENSE_CATEGORIES.map((cat) => ({
        name: cat,
        value: moneyOut
          .filter((e) => e.category === cat)
          .reduce((s, e) => s + Number(e.amount || 0), 0),
      })).filter((d) => d.value > 0),
    [moneyOut]
  );

  const monthlyData = useMemo(() => {
    const map = new Map<string, { monthKey: string; label: string; received: number; spent: number }>();
    for (const r of moneyIn) {
      const key = r.date.slice(0, 7);
      const curr = map.get(key) ?? { monthKey: key, label: formatMonthLabel(`${key}-01`), received: 0, spent: 0 };
      curr.received += Number(r.amount || 0);
      map.set(key, curr);
    }
    for (const e of moneyOut) {
      const key = e.date.slice(0, 7);
      const curr = map.get(key) ?? { monthKey: key, label: formatMonthLabel(`${key}-01`), received: 0, spent: 0 };
      curr.spent += Number(e.amount || 0);
      map.set(key, curr);
    }
    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6);
  }, [moneyIn, moneyOut]);

  async function handleQuickBackup() {
    setBackingUp(true);
    try {
      await downloadBackupNow();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setBackingUp(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tap any project card to add expenses, payments, sections, or floors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold ${
              backupInfo.isOverdue
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
          >
            {backupInfo.isOverdue ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>
              Last backup: <strong>{backupInfo.label}</strong>
              {backupInfo.daysSince !== null ? ` (${backupInfo.daysSince}d ago)` : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('projects')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Projects
          </button>
        </div>
      </div>

      {backupInfo.isOverdue && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/80 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200/70 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
              <DatabaseBackup className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950 dark:text-amber-200">
                Backup reminder —{' '}
                {backupInfo.daysSince === null
                  ? 'you have not taken a backup yet'
                  : `last backup was ${backupInfo.daysSince} days ago`}
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/80">
                Download a complete `.zip` backup (projects, sections, floors, payments, expenses &
                bill photos) at least once every 7 days.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={backingUp}
            onClick={handleQuickBackup}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
          >
            <DatabaseBackup className="h-4 w-4" />
            {backingUp ? 'Preparing zip...' : 'Backup Now'}
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Total Received
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-700 sm:text-3xl dark:text-emerald-400">
            {formatINR(totals.received)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {moneyIn.length} payment{moneyIn.length === 1 ? '' : 's'} received
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Total Spent
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-rose-600 sm:text-3xl dark:text-rose-400">
            {formatINR(totals.spent)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {moneyOut.length} expense{moneyOut.length === 1 ? '' : 's'} logged
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white shadow-sm dark:border-slate-700 dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-slate-300 uppercase">
              Balance in Hand
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl ${
              totals.balance < 0 ? 'text-rose-400' : 'text-amber-400'
            }`}
          >
            {formatINR(totals.balance)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Received minus spent</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            By Month (Received vs Spent)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Last 6 active months</p>
          <div className="mt-4 h-64 w-full">
            {monthlyData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                Add entries to see monthly chart
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#334155' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: darkMode ? '#94a3b8' : '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => formatINRCompact(Number(v))} tick={{ fill: darkMode ? '#94a3b8' : '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value: number) => formatINR(Number(value))}
                    contentStyle={{
                      backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                      borderColor: darkMode ? '#334155' : '#e2e8f0',
                      borderRadius: '12px',
                      color: darkMode ? '#f8fafc' : '#0f172a',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="received" name="Money In" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="spent" name="Money Out" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Spending by Category
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">All 6 expense categories</p>
          <div className="mt-4 h-64 w-full">
            {categoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No expenses yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryData} cx="50%" cy="48%" innerRadius={56} outerRadius={84} paddingAngle={4} dataKey="value">
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => formatINR(Number(value))}
                    contentStyle={{
                      backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                      borderColor: darkMode ? '#334155' : '#e2e8f0',
                      borderRadius: '12px',
                      color: darkMode ? '#f8fafc' : '#0f172a',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Project Cards (NO Work Stages / NO Work Done %) */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Projects</h2>
          <button
            type="button"
            onClick={() => setActivePage('projects')}
            className="text-sm font-semibold text-amber-600 hover:text-amber-700 dark:text-amber-400"
          >
            View all →
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {projectSummaries.map((p) => (
            <div
              key={p.id}
              onClick={() => openProjectDetail(p.id)}
              className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-amber-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-600"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-extrabold text-slate-900 group-hover:text-amber-700 dark:text-white dark:group-hover:text-amber-400">
                    {p.name}
                  </h3>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {p.client_name} · {p.sections.length} section{p.sections.length === 1 ? '' : 's'}
                    {p.totalSqFt > 0 ? ` · ${p.totalSqFt} sq ft` : ''}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    p.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {p.status === 'completed' ? 'Completed' : 'Ongoing'}
                </span>
              </div>

              <div className="mt-4">
                <ProgressBar label="Budget used" pct={p.budgetUsedPct} variant="budget" compact />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Balance in Hand: </span>
                  <strong className={p.balance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}>
                    {formatINR(p.balance)}
                  </strong>
                </div>
                <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 dark:text-amber-400">
                  Open <ChevronRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
