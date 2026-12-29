import React, { useMemo, useState } from 'react';
import { Image as ImageIcon, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXPENSE_CATEGORIES, PAYMENT_MODES, type MoneyOutEntry } from '../types';
import { computeExpenseTotalsSummary, formatDateDDMMYYYY, formatINR } from '../lib/format';
import { ExpenseFormModal } from './ExpenseFormModal';
import { BulkExpenseModal } from './BulkExpenseModal';
import { ConfirmModal } from './ConfirmModal';
import { PhotoViewerModal } from './PhotoViewerModal';
import { ExpenseTotalsCard } from './ExpenseTotalsCard';

export const MoneyOutPage: React.FC = () => {
  const {
    moneyOut,
    projects,
    projectSummaries,
    sections,
    floors,
    workTypeNames,
    deleteMoneyOut,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [floorFilter, setFloorFilter] = useState('all');
  const [workTypeFilter, setWorkTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editing, setEditing] = useState<MoneyOutEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MoneyOutEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<{ path: string; title: string } | null>(null);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s.name])), [sections]);
  const floorMap = useMemo(() => new Map(floors.map((f) => [f.id, f.name])), [floors]);

  const uniqueFloorNames = useMemo(() => {
    const names = new Set<string>(['Common']);
    floors.forEach((f) => names.add(f.name));
    return Array.from(names);
  }, [floors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return moneyOut
      .filter((row) => {
        if (projectFilter !== 'all' && row.project_id !== projectFilter) return false;
        if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
        if (modeFilter !== 'all' && row.payment_mode !== modeFilter) return false;
        if (dateFrom && row.date < dateFrom) return false;
        if (dateTo && row.date > dateTo) return false;
        if (floorFilter !== 'all') {
          const flName = row.floor_id ? floorMap.get(row.floor_id) ?? 'Common' : 'Common';
          if (flName.toLowerCase() !== floorFilter.toLowerCase()) return false;
        }
        if (workTypeFilter !== 'all') {
          const wt = (row.work_type || 'General').toLowerCase();
          if (wt !== workTypeFilter.toLowerCase()) return false;
        }
        if (q) {
          const pName = (projectMap.get(row.project_id) ?? '').toLowerCase();
          const sName = (sectionMap.get(row.section_id) ?? '').toLowerCase();
          const fName = (row.floor_id ? floorMap.get(row.floor_id) ?? 'Common' : 'Common').toLowerCase();
          if (
            !pName.includes(q) &&
            !sName.includes(q) &&
            !fName.includes(q) &&
            !row.work_type.toLowerCase().includes(q) &&
            !row.description.toLowerCase().includes(q) &&
            !row.paid_to.toLowerCase().includes(q) &&
            !row.category.toLowerCase().includes(q) &&
            !row.payment_mode.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }, [
    moneyOut,
    projectFilter,
    floorFilter,
    workTypeFilter,
    categoryFilter,
    modeFilter,
    dateFrom,
    dateTo,
    search,
    projectMap,
    sectionMap,
    floorMap,
  ]);

  // "Filter" excluding project picker so selecting a single project with no extra filters
  // cleanly shows "{Project Name} Total Spent" (100%) and breakdown!
  const hasDetailFilter = Boolean(
    search.trim() ||
      floorFilter !== 'all' ||
      workTypeFilter !== 'all' ||
      categoryFilter !== 'all' ||
      modeFilter !== 'all' ||
      dateFrom ||
      dateTo
  );

  const hasAnyFilter = hasDetailFilter || projectFilter !== 'all';

  const totalsSummary = useMemo(() => {
    const isSingleProject = projectFilter !== 'all';
    const allScopeExpenses = isSingleProject
      ? moneyOut.filter((e) => e.project_id === projectFilter)
      : moneyOut;
    const agreedAmount = isSingleProject
      ? projectSummaries.find((p) => p.id === projectFilter)?.agreed_amount ?? 0
      : projectSummaries.reduce((s, p) => s + p.agreed_amount, 0);
    const projectName = isSingleProject ? projectMap.get(projectFilter) ?? null : null;

    return computeExpenseTotalsSummary({
      filteredExpenses: filtered,
      allScopeExpenses,
      agreedAmount,
      projectName,
      isFiltered: hasDetailFilter,
    });
  }, [projectFilter, moneyOut, projectSummaries, projectMap, filtered, hasDetailFilter]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMoneyOut(deleteTarget);
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not delete expense.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Money Out
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            All expenses across projects, sections, floors & work types.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBulkOpen(true)}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-amber-700"
        >
          <Plus className="h-5 w-5" />
          Add Expenses
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, vendor..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-10 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={floorFilter}
            onChange={(e) => setFloorFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Floors</option>
            {uniqueFloorNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={workTypeFilter}
            onChange={(e) => setWorkTypeFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Work Types</option>
            {workTypeNames.map((wt) => (
              <option key={wt} value={wt}>
                {wt}
              </option>
            ))}
            <option value="General">General (Unassigned)</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Payment Modes</option>
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2 sm:col-span-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        {hasAnyFilter && (
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setProjectFilter('all');
                setFloorFilter('all');
                setWorkTypeFilter('all');
                setCategoryFilter('all');
                setModeFilter('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 hover:underline dark:text-amber-400"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Expense Rows */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          No expense entries match your filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((row) => {
            const flName = row.floor_id ? floorMap.get(row.floor_id) ?? 'Common' : 'Common';
            return (
              <div
                key={row.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {row.description}
                    </span>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                      {flName}
                    </span>
                    {row.work_type && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {row.work_type}
                      </span>
                    )}
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {row.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatDateDDMMYYYY(row.date)} ·{' '}
                    <strong className="text-slate-700 dark:text-slate-300">
                      {projectMap.get(row.project_id) ?? 'Unknown'}
                    </strong>{' '}
                    / {sectionMap.get(row.section_id) ?? 'Main Building'} · {row.payment_mode}
                    {row.paid_to ? ` · Paid to: ${row.paid_to}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  <span className="text-lg font-extrabold text-rose-600 dark:text-rose-400">
                    -{formatINR(row.amount)}
                  </span>
                  <div className="flex items-center gap-1">
                    {row.bill_photo_path && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewingPhoto({
                            path: row.bill_photo_path!,
                            title: `${row.description} — Bill`,
                          })
                        }
                        className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        <ImageIcon className="h-4 w-4" />
                        <span className="hidden sm:inline">Bill</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(row)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TOTALS CARD AT BOTTOM OF EXPENSE LIST */}
      <ExpenseTotalsCard summary={totalsSummary} />

      <BulkExpenseModal
        open={bulkOpen}
        defaultProjectId={projectFilter !== 'all' ? projectFilter : projects[0]?.id ?? ''}
        onClose={() => setBulkOpen(false)}
      />
      <ExpenseFormModal open={Boolean(editing)} editing={editing} onClose={() => setEditing(null)} />
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Expense?"
        message={`Delete "${deleteTarget?.description}" (${
          deleteTarget ? formatINR(deleteTarget.amount) : ''
        })?`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
      <PhotoViewerModal
        photoPath={viewingPhoto?.path ?? null}
        title={viewingPhoto?.title}
        onClose={() => setViewingPhoto(null)}
      />
    </div>
  );
};
