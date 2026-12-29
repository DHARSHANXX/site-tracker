import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PAYMENT_MODES, type MoneyInEntry } from '../types';
import { formatDateDDMMYYYY, formatINR } from '../lib/format';
import { MoneyInFormModal } from './MoneyInFormModal';
import { ConfirmModal } from './ConfirmModal';

export const MoneyInPage: React.FC = () => {
  const { moneyIn, projects, deleteMoneyIn, showToast } = useApp();

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MoneyInEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MoneyInEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return moneyIn
      .filter((row) => {
        if (projectFilter !== 'all' && row.project_id !== projectFilter) return false;
        if (modeFilter !== 'all' && row.payment_mode !== modeFilter) return false;
        if (dateFrom && row.date < dateFrom) return false;
        if (dateTo && row.date > dateTo) return false;
        if (q) {
          const pName = (projectMap.get(row.project_id) ?? '').toLowerCase();
          if (
            !pName.includes(q) &&
            !row.note.toLowerCase().includes(q) &&
            !row.payment_mode.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [moneyIn, projectFilter, modeFilter, dateFrom, dateTo, search, projectMap]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, r) => sum + Number(r.amount || 0), 0),
    [filtered]
  );

  const hasFilters = Boolean(search || projectFilter !== 'all' || modeFilter !== 'all' || dateFrom || dateTo);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMoneyIn(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not delete entry.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Money In
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            All client payments received across projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          <Plus className="h-5 w-5" />
          Add Payment
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search note, project, mode..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-10 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Payment Modes</option>
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            Showing {filtered.length} entries · Total:{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {formatINR(filteredTotal)}
            </strong>
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setProjectFilter('all');
                setModeFilter('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="inline-flex items-center gap-1 font-semibold text-amber-600 hover:underline dark:text-amber-400"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          No Money In entries match your filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {projectMap.get(row.project_id) ?? 'Unknown Project'}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {row.payment_mode}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {formatDateDDMMYYYY(row.date)}
                  </span>
                </div>
                {row.note && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{row.note}</p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                  +{formatINR(row.amount)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(row);
                      setFormOpen(true);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
                    aria-label="Edit payment"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    aria-label="Delete payment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <MoneyInFormModal open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Payment?"
        message={`Are you sure you want to delete this payment of ${
          deleteTarget ? formatINR(deleteTarget.amount) : ''
        } received on ${formatDateDDMMYYYY(deleteTarget?.date)}?`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
