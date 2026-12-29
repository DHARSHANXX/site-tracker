import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXPENSE_CATEGORIES, type ParsedBackup, type ReportFilterState } from '../types';
import {
  computeExpenseTotalsSummary,
  computeHierarchicalProjectReports,
  filterMoneyOutForReport,
  formatINR,
  getBackupStatus,
  hasActiveReportFilters,
} from '../lib/format';
import { downloadExcelReport, downloadPdfReport } from '../lib/exports';
import { parseBackupZip } from '../lib/backup';
import { RestoreModal } from './RestoreModal';
import { ExpenseTotalsCard } from './ExpenseTotalsCard';

export const ReportsPage: React.FC = () => {
  const {
    mode,
    projectSummaries,
    projects,
    sections,
    floors,
    workTypeNames,
    moneyIn,
    moneyOut,
    lastBackupAt,
    currentCounts,
    downloadBackupNow,
    restoreFromBackup,
    resetDemoData,
    showToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<ParsedBackup | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [filters, setFilters] = useState<ReportFilterState>({
    projectId: 'all',
    floorName: 'all',
    workType: 'all',
    category: 'all',
    dateFrom: '',
    dateTo: '',
  });

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s.name])), [sections]);
  const floorById = useMemo(() => new Map(floors.map((f) => [f.id, f])), [floors]);
  const floorNameById = useMemo(() => new Map(floors.map((f) => [f.id, f.name])), [floors]);

  const uniqueFloorNames = useMemo(() => {
    const names = new Set<string>(['Common']);
    floors.forEach((f) => names.add(f.name));
    return Array.from(names);
  }, [floors]);

  const hasDetailFilter = Boolean(
    filters.floorName !== 'all' ||
      filters.workType !== 'all' ||
      filters.category !== 'all' ||
      filters.dateFrom ||
      filters.dateTo
  );
  const filtersActive = hasActiveReportFilters(filters);

  const filteredMoneyOut = useMemo(
    () => filterMoneyOutForReport(moneyOut, filters, floorById),
    [moneyOut, filters, floorById]
  );

  const reports = useMemo(
    () =>
      computeHierarchicalProjectReports(
        projectSummaries,
        moneyOut,
        filteredMoneyOut,
        floors,
        filters.projectId
      ),
    [projectSummaries, moneyOut, filteredMoneyOut, floors, filters.projectId]
  );

  const totalsSummary = useMemo(() => {
    const isSingle = filters.projectId !== 'all';
    const allScopeExpenses = isSingle
      ? moneyOut.filter((e) => e.project_id === filters.projectId)
      : moneyOut;
    const agreedAmount = isSingle
      ? projectSummaries.find((p) => p.id === filters.projectId)?.agreed_amount ?? 0
      : projectSummaries.reduce((s, p) => s + p.agreed_amount, 0);
    const projectName = isSingle ? projectMap.get(filters.projectId) ?? null : null;

    return computeExpenseTotalsSummary({
      filteredExpenses: filteredMoneyOut,
      allScopeExpenses,
      agreedAmount,
      projectName,
      isFiltered: hasDetailFilter,
    });
  }, [filters.projectId, moneyOut, projectSummaries, projectMap, filteredMoneyOut, hasDetailFilter]);

  const backupInfo = useMemo(() => getBackupStatus(lastBackupAt), [lastBackupAt]);

  function handleExcel() {
    const file = downloadExcelReport({
      reports,
      totalsSummary,
      filteredMoneyOut,
      moneyIn,
      filters,
      projectNameById: projectMap,
      sectionNameById: sectionMap,
      floorNameById,
    });
    showToast('success', `Excel downloaded: ${file}`);
  }

  function handlePdf() {
    const file = downloadPdfReport({
      reports,
      totalsSummary,
      filters,
      projectNameById: projectMap,
      companyTitle: 'Site Tracker',
    });
    showToast('success', `PDF downloaded: ${file}`);
  }

  async function handleBackupNow() {
    setBackingUp(true);
    try {
      await downloadBackupNow();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setBackingUp(false);
    }
  }

  async function handlePickRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseBackupZip(file);
      setPendingRestore(parsed);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Invalid backup zip file.');
    }
  }

  async function handleConfirmRestore() {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      await restoreFromBackup(pendingRestore);
      setPendingRestore(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Restore stopped — data unchanged.');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Detailed Reports & Backup
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Floor &gt; Work Type &gt; Category breakdown with cost/sq ft. Excel & PDF follow active filters.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExcel}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 sm:flex-none"
          >
            <FileSpreadsheet className="h-5 w-5" />
            Excel
          </button>
          <button
            type="button"
            onClick={handlePdf}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 sm:flex-none dark:bg-amber-600 dark:hover:bg-amber-700"
          >
            <FileText className="h-5 w-5" />
            PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={filters.projectId}
            onChange={(e) => setFilters((f) => ({ ...f, projectId: e.target.value }))}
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
            value={filters.floorName}
            onChange={(e) => setFilters((f) => ({ ...f, floorName: e.target.value }))}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Floors</option>
            {uniqueFloorNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>

          <select
            value={filters.workType}
            onChange={(e) => setFilters((f) => ({ ...f, workType: e.target.value }))}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Work Types</option>
            {workTypeNames.map((wt) => (
              <option key={wt} value={wt}>
                {wt}
              </option>
            ))}
            <option value="General">General</option>
          </select>

          <select
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
            aria-label="From date"
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
            aria-label="To date"
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {filtersActive && (
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                setFilters({
                  projectId: 'all',
                  floorName: 'all',
                  workType: 'all',
                  category: 'all',
                  dateFrom: '',
                  dateTo: '',
                })
              }
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 hover:underline dark:text-amber-400"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Hierarchical Reports (NO Stages!) */}
      <div className="space-y-6">
        {reports.map((rep) => (
          <div
            key={rep.project.id}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {rep.project.name}{' '}
                    <span className="text-xs font-semibold text-slate-500">
                      ({rep.project.client_name})
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Area:{' '}
                    <strong>{rep.totalSqFt > 0 ? `${rep.totalSqFt} sq ft` : 'Set floor sq ft'}</strong>
                    {' · '}
                    All Project Spending (incl. Common): <strong>{formatINR(rep.allProjectSpent)}</strong>
                    {hasDetailFilter && (
                      <>
                        {' · '}
                        <span className="text-rose-600 dark:text-rose-400">
                          Filtered: <strong>{formatINR(rep.filteredProjectSpent)}</strong> ({rep.filteredEntryCount})
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-right dark:border-amber-800 dark:bg-amber-950/40">
                  <p className="text-[10px] font-bold tracking-wide text-amber-800 uppercase dark:text-amber-300">
                    Overall Cost / sq ft (incl. Common)
                  </p>
                  <p className="text-base font-extrabold text-slate-900 dark:text-white">
                    {rep.overallCostPerSqFt === null
                      ? 'Set floor sq ft'
                      : `${formatINR(rep.overallCostPerSqFt)} / sq ft`}
                  </p>
                </div>
              </div>
            </div>

            {rep.floors.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No expenses match your selected filters for this project.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                      <th className="px-5 py-3">Floor &gt; Work Type &gt; Category</th>
                      <th className="px-3 py-3 text-center">Sq Ft</th>
                      <th className="px-3 py-3 text-right">Labour</th>
                      <th className="px-3 py-3 text-right">Material</th>
                      <th className="px-3 py-3 text-right">Amount</th>
                      <th className="px-3 py-3 text-center">% of All Proj</th>
                      <th className="px-3 py-3 text-center">% of All Floor</th>
                      <th className="px-5 py-3 text-right">Cost / sq ft</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rep.floors.map((fl) => (
                      <React.Fragment key={fl.floorKey}>
                        <tr className="border-t border-slate-200 bg-slate-100/90 font-extrabold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                          <td className="px-5 py-3">
                            {fl.floorName}{' '}
                            <span className="font-semibold text-slate-500 dark:text-slate-400">
                              ({fl.sectionName})
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center">
                            {fl.isCommon ? 'Shared' : fl.areaSqFt > 0 ? fl.areaSqFt : 'Set sq ft'}
                          </td>
                          <td className="px-3 py-3 text-right text-slate-400">—</td>
                          <td className="px-3 py-3 text-right text-slate-400">—</td>
                          <td className="px-3 py-3 text-right text-rose-700 dark:text-rose-400">
                            {formatINR(fl.filteredSpent)}
                          </td>
                          <td className="px-3 py-3 text-center">{fl.pctOfProject}%</td>
                          <td className="px-3 py-3 text-center">
                            {fl.allSpent > 0 ? `${Math.round((fl.filteredSpent / fl.allSpent) * 1000) / 10}%` : '0%'}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {fl.isCommon ? 'Shared' : fl.costPerSqFt === null ? 'Set sq ft' : formatINR(fl.costPerSqFt)}
                          </td>
                        </tr>

                        {fl.workTypes.map((wt) => (
                          <React.Fragment key={`${fl.floorKey}-${wt.workType}`}>
                            <tr className="border-t border-slate-100 bg-amber-50/70 font-bold text-slate-800 dark:border-slate-800 dark:bg-amber-950/25 dark:text-slate-100">
                              <td className="py-2.5 pr-3 pl-9">{wt.workType}</td>
                              <td className="px-3 py-2.5 text-center text-slate-400">—</td>
                              <td className="px-3 py-2.5 text-right">{formatINR(wt.labourAmount)}</td>
                              <td className="px-3 py-2.5 text-right">{formatINR(wt.materialAmount)}</td>
                              <td className="px-3 py-2.5 text-right">{formatINR(wt.totalAmount)}</td>
                              <td className="px-3 py-2.5 text-center">{wt.pctOfProject}%</td>
                              <td className="px-3 py-2.5 text-center">{wt.pctOfFloor}%</td>
                              <td className="px-5 py-2.5 text-right">
                                {fl.isCommon ? 'Shared' : wt.costPerSqFt === null ? 'Set sq ft' : formatINR(wt.costPerSqFt)}
                              </td>
                            </tr>

                            {wt.categories.map((cat) => (
                              <tr
                                key={`${fl.floorKey}-${wt.workType}-${cat.category}`}
                                className="border-t border-slate-100 text-slate-600 dark:border-slate-800/70 dark:text-slate-300"
                              >
                                <td className="py-2 pr-3 pl-14">• {cat.category}</td>
                                <td className="px-3 py-2 text-center text-slate-300">—</td>
                                <td className="px-3 py-2 text-right text-slate-300">—</td>
                                <td className="px-3 py-2 text-right text-slate-300">—</td>
                                <td className="px-3 py-2 text-right font-semibold text-slate-800 dark:text-slate-200">
                                  {formatINR(cat.amount)}
                                </td>
                                <td className="px-3 py-2 text-center">{cat.pctOfProject}%</td>
                                <td className="px-3 py-2 text-center">{cat.pctOfFloor}%</td>
                                <td className="px-5 py-2 text-right">
                                  {fl.isCommon ? 'Shared' : cat.costPerSqFt === null ? 'Set sq ft' : formatINR(cat.costPerSqFt)}
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* TOTALS SUMMARY CARD AT BOTTOM OF REPORTS */}
      <ExpenseTotalsCard summary={totalsSummary} />

      {/* Backup & Safe Restore */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <DatabaseBackup className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              Full Data Backup & Safe Restore
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Includes projects, sections, floors, work types, payments, expenses & bill photos.
              Older v1/v2/v3 backups restore safely without losing any expenses.
            </p>
          </div>
          <div
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              backupInfo.isOverdue
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
          >
            {backupInfo.isOverdue ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            <span>Last backup: {backupInfo.label}</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: 'Projects', value: currentCounts.projects },
            { label: 'Sections', value: currentCounts.sections },
            { label: 'Floors', value: currentCounts.floors },
            { label: 'Work Types', value: currentCounts.work_types },
            { label: 'Money In', value: currentCounts.money_in },
            { label: 'Money Out', value: currentCounts.money_out },
            { label: 'Bill Photos', value: currentCounts.photos },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-800/60">
              <p className="text-base font-extrabold text-slate-900 dark:text-white">{stat.value}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={backingUp}
            onClick={handleBackupNow}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60 sm:flex-none"
          >
            <DatabaseBackup className="h-5 w-5" />
            {backingUp ? 'Creating Backup Zip...' : 'Backup All Data'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50 sm:flex-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <Upload className="h-5 w-5" />
            Restore Backup
          </button>
          <input ref={fileInputRef} type="file" accept=".zip" onChange={handlePickRestoreFile} className="hidden" />

          {mode === 'demo' && (
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-600 hover:bg-slate-50 sm:ml-auto dark:border-slate-700 dark:text-slate-300"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Sample Data
            </button>
          )}
        </div>
      </div>

      <RestoreModal
        open={Boolean(pendingRestore)}
        backup={pendingRestore}
        currentCounts={currentCounts}
        busy={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </div>
  );
};
