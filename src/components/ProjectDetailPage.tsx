import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EXPENSE_CATEGORIES,
  type MoneyInEntry,
  type MoneyOutEntry,
  type ProjectSection,
} from '../types';
import {
  computeExpenseTotalsSummary,
  formatDateDDMMYYYY,
  formatINR,
  safeCostPerSqFt,
} from '../lib/format';
import { ProgressBar } from './ProgressBar';
import { ExpenseTotalsCard } from './ExpenseTotalsCard';
import { BulkExpenseModal } from './BulkExpenseModal';
import { MoneyInFormModal } from './MoneyInFormModal';
import { SectionFormModal } from './SectionFormModal';
import { ExpenseFormModal } from './ExpenseFormModal';
import { ProjectFormModal } from './ProjectFormModal';
import { ConfirmModal } from './ConfirmModal';
import { PhotoViewerModal } from './PhotoViewerModal';

export const ProjectDetailPage: React.FC = () => {
  const {
    selectedProjectId,
    projectSummaries,
    floors,
    workTypeNames,
    moneyIn,
    moneyOut,
    setActivePage,
    deleteSection,
    deleteMoneyIn,
    deleteMoneyOut,
    showToast,
  } = useApp();

  const project = useMemo(
    () => projectSummaries.find((p) => p.id === selectedProjectId) ?? null,
    [projectSummaries, selectedProjectId]
  );

  const [activeSectionId, setActiveSectionId] = useState('');
  const [viewMode, setViewMode] = useState<'section' | 'payments'>('section');
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState('all');
  const [workTypeFilter, setWorkTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [bulkOpen, setBulkOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<MoneyInEntry | null>(null);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<ProjectSection | null>(null);
  const [editingExpense, setEditingExpense] = useState<MoneyOutEntry | null>(null);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<{ path: string; title: string } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const floorById = useMemo(() => new Map(floors.map((f) => [f.id, f])), [floors]);

  useEffect(() => {
    if (!project) return;
    if (!project.sections.some((s) => s.id === activeSectionId)) {
      setActiveSectionId(project.sections[0]?.id ?? '');
    }
  }, [project, activeSectionId]);

  const activeSection = useMemo(
    () => project?.sections.find((s) => s.id === activeSectionId) ?? project?.sections[0] ?? null,
    [project, activeSectionId]
  );

  useEffect(() => {
    setFloorFilter('all');
  }, [activeSection?.id]);

  // ALL expenses of this project (ALL sections, ignoring ALL filters!)
  const projectAllExpenses = useMemo(
    () => (project ? moneyOut.filter((e) => e.project_id === project.id) : []),
    [project, moneyOut]
  );

  const sectionExpenses = useMemo(() => {
    if (!project || !activeSection) return [];
    const q = search.trim().toLowerCase();
    return moneyOut
      .filter((e) => e.project_id === project.id && e.section_id === activeSection.id)
      .filter((e) => (floorFilter === 'all' ? true : e.floor_id === floorFilter))
      .filter((e) =>
        workTypeFilter === 'all'
          ? true
          : (e.work_type || 'General').toLowerCase() === workTypeFilter.toLowerCase()
      )
      .filter((e) => (categoryFilter === 'all' ? true : e.category === categoryFilter))
      .filter((e) =>
        q
          ? e.description.toLowerCase().includes(q) ||
            e.paid_to.toLowerCase().includes(q) ||
            e.work_type.toLowerCase().includes(q) ||
            e.payment_mode.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  }, [project, activeSection, moneyOut, floorFilter, workTypeFilter, categoryFilter, search]);

  const isUserFiltered = Boolean(
    search.trim() || floorFilter !== 'all' || workTypeFilter !== 'all' || categoryFilter !== 'all'
  );

  const totalsSummary = useMemo(() => {
    if (!project) return null;
    const isSubList = isUserFiltered || sectionExpenses.length !== projectAllExpenses.length;
    return computeExpenseTotalsSummary({
      filteredExpenses: sectionExpenses,
      allScopeExpenses: projectAllExpenses,
      agreedAmount: project.agreed_amount,
      projectName: project.name,
      isFiltered: isSubList,
    });
  }, [project, sectionExpenses, projectAllExpenses, isUserFiltered]);

  const projectPayments = useMemo(() => {
    if (!project) return [];
    return moneyIn
      .filter((m) => m.project_id === project.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [project, moneyIn]);

  if (!project) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
        <p className="text-sm text-slate-500">Project not found.</p>
        <button
          type="button"
          onClick={() => setActivePage('projects')}
          className="mt-4 min-h-[42px] rounded-xl bg-amber-600 px-5 text-sm font-bold text-white"
        >
          Back to Projects
        </button>
      </div>
    );
  }

  async function runConfirmed() {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => setActivePage('projects')}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        All Projects
      </button>

      {/* Project Hero Card (NO Stages / NO Work Done %) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {project.name}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  project.status === 'completed'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {project.status === 'completed' ? 'Completed' : 'Ongoing'}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Client: <strong className="text-slate-700 dark:text-slate-200">{project.client_name || '—'}</strong>
              {' · '}
              Area: <strong>{project.totalSqFt > 0 ? `${project.totalSqFt} sq ft` : 'Set floor sq ft'}</strong>
              {project.overallCostPerSqFt !== null && (
                <>
                  {' · '}
                  Cost/sq ft (incl. Common):{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {formatINR(project.overallCostPerSqFt)}
                  </strong>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEditProjectOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-amber-400 hover:text-amber-600 dark:border-slate-700"
            aria-label="Edit project & floors"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <ProgressBar label="Budget used (spent ÷ agreed)" pct={project.budgetUsedPct} variant="budget" />
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] font-semibold text-slate-500">Total Agreed</p>
            <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
              {project.agreed_amount > 0 ? formatINR(project.agreed_amount) : 'Set amount'}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Received</p>
            <p className="mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
              {formatINR(project.received)}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/40">
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Pending</p>
            <p className="mt-0.5 text-sm font-extrabold text-amber-700 dark:text-amber-400">
              {formatINR(project.pending)}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50 p-3 dark:bg-rose-950/40">
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Total Spent</p>
            <p className="mt-0.5 text-sm font-extrabold text-rose-700 dark:text-rose-400">
              {formatINR(project.spent)}
            </p>
          </div>
          <div className="col-span-2 rounded-xl bg-slate-900 p-3 text-white sm:col-span-1 dark:bg-slate-950">
            <p className="text-[11px] font-semibold text-slate-300">Balance in Hand</p>
            <p className={`mt-0.5 text-sm font-extrabold ${project.balance < 0 ? 'text-rose-400' : 'text-amber-400'}`}>
              {formatINR(project.balance)}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-amber-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-amber-700"
          >
            <Plus className="h-5 w-5" />
            Add Expenses (Multiple Rows)
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingPayment(null);
              setPaymentModalOpen(true);
            }}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <ArrowDownLeft className="h-5 w-5" />
            Add Payment (Money In)
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {project.sections.map((sec) => {
          const active = viewMode === 'section' && activeSection?.id === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setViewMode('section');
                setActiveSectionId(sec.id);
              }}
              className={`min-h-[42px] rounded-xl px-4 text-sm font-bold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-amber-600'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {sec.name}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            setEditingSection(null);
            setSectionModalOpen(true);
          }}
          className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-dashed border-amber-500 bg-amber-50 px-3.5 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-600 dark:bg-amber-950/30 dark:text-amber-300"
        >
          <Plus className="h-4 w-4" />
          Add Section
        </button>

        <button
          type="button"
          onClick={() => setViewMode('payments')}
          className={`ml-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
            viewMode === 'payments'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          <ArrowDownLeft className="h-4 w-4" />
          Payments ({projectPayments.length})
        </button>
      </div>

      {/* SECTION VIEW */}
      {viewMode === 'section' && activeSection && (
        <div className="space-y-5">
          {/* Section Summary & Floors */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {activeSection.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Agreed:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {activeSection.agreed_amount > 0 ? formatINR(activeSection.agreed_amount) : 'Set amount'}
                  </strong>
                  {' · '}Spent:{' '}
                  <strong className="text-rose-600 dark:text-rose-400">
                    {formatINR(activeSection.spent)}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSection(activeSection);
                    setSectionModalOpen(true);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Section & Floors
                </button>
                {project.sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Delete Section?',
                        message: `Delete "${activeSection.name}" along with its floors and expenses?`,
                        onConfirm: () => deleteSection(activeSection.id),
                      })
                    }
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4">
              <ProgressBar label="Section budget used" pct={activeSection.budgetUsedPct} variant="budget" />
            </div>

            {/* Floor Cost/Sq Ft Chips */}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              {activeSection.floors.map((fl) => {
                const flSpent = moneyOut
                  .filter((e) => e.section_id === activeSection.id && e.floor_id === fl.id)
                  .reduce((s, e) => s + Number(e.amount || 0), 0);
                const costSqFt = fl.is_common ? null : safeCostPerSqFt(flSpent, fl.area_sqft);
                return (
                  <div
                    key={fl.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-slate-900 dark:text-white">{fl.name}</span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {fl.is_common ? 'Shared' : fl.area_sqft > 0 ? `${fl.area_sqft} sq ft` : 'Set sq ft'}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-rose-600 dark:text-rose-400">
                      {formatINR(flSpent)}
                      {!fl.is_common && (
                        <span className="ml-1.5 text-[11px] font-semibold text-slate-500">
                          {costSqFt !== null ? `(${formatINR(costSqFt)}/sq ft)` : '(Set sq ft)'}
                        </span>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section Expenses + Filters */}
          <div className="space-y-3">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Expenses in {activeSection.name} ({sectionExpenses.length})
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <div className="relative col-span-2 sm:w-44">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search..."
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <select
                  value={floorFilter}
                  onChange={(e) => setFloorFilter(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                >
                  <option value="all">All Floors</option>
                  {activeSection.floors.map((fl) => (
                    <option key={fl.id} value={fl.id}>
                      {fl.name}
                    </option>
                  ))}
                </select>
                <select
                  value={workTypeFilter}
                  onChange={(e) => setWorkTypeFilter(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                >
                  <option value="all">All Work Types</option>
                  {workTypeNames.map((wt) => (
                    <option key={wt} value={wt}>
                      {wt}
                    </option>
                  ))}
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                >
                  <option value="all">All Categories</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {sectionExpenses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-sm text-slate-500">No matching expenses in this section.</p>
                <button
                  type="button"
                  onClick={() => setBulkOpen(true)}
                  className="mt-3 min-h-[42px] rounded-xl bg-amber-600 px-5 text-sm font-bold text-white"
                >
                  + Add Expenses
                </button>
              </div>
            ) : (
              sectionExpenses.map((row) => {
                const floorName = row.floor_id
                  ? floorById.get(row.floor_id)?.name ?? 'Common'
                  : 'Common';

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
                          {floorName}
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
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateDDMMYYYY(row.date)} · {row.payment_mode}
                        {row.paid_to ? ` · Paid to: ${row.paid_to}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <span className="text-base font-extrabold text-rose-600 dark:text-rose-400">
                        -{formatINR(row.amount)}
                      </span>
                      {row.bill_photo_path && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewingPhoto({
                              path: row.bill_photo_path!,
                              title: `${row.description} — Bill`,
                            })
                          }
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          Bill
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingExpense(row)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Delete Expense?',
                            message: `Delete "${row.description}" (${formatINR(row.amount)})?`,
                            onConfirm: () => deleteMoneyOut(row),
                          })
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* TOTALS CARD AT BOTTOM OF EXPENSE LIST */}
            {totalsSummary && (
              <ExpenseTotalsCard
                summary={totalsSummary}
                filteredLabel={isUserFiltered ? 'Filtered Total' : `${activeSection.name} Total`}
              />
            )}
          </div>
        </div>
      )}

      {/* PAYMENTS TAB */}
      {viewMode === 'payments' && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Client Payments Received — {project.name}
          </h3>
          {projectPayments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              No payments received yet for this project.
            </div>
          ) : (
            projectPayments.map((row) => (
              <div
                key={row.id}
                className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {row.payment_mode}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{formatDateDDMMYYYY(row.date)}</span>
                  </div>
                  {row.note && <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">{row.note}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    +{formatINR(row.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPayment(row);
                      setPaymentModalOpen(true);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Delete Payment?',
                        message: `Delete payment of ${formatINR(row.amount)}?`,
                        onConfirm: () => deleteMoneyIn(row.id),
                      })
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modals */}
      <BulkExpenseModal
        open={bulkOpen}
        defaultProjectId={project.id}
        defaultSectionId={activeSection?.id}
        onClose={() => setBulkOpen(false)}
      />
      <MoneyInFormModal
        open={paymentModalOpen}
        editing={editingPayment}
        defaultProjectId={project.id}
        lockProject
        onClose={() => setPaymentModalOpen(false)}
      />
      <SectionFormModal
        open={sectionModalOpen}
        projectId={project.id}
        editing={editingSection}
        onSaved={(newSecId) => {
          setViewMode('section');
          setActiveSectionId(newSecId);
        }}
        onClose={() => setSectionModalOpen(false)}
      />
      <ExpenseFormModal
        open={Boolean(editingExpense)}
        editing={editingExpense}
        defaultProjectId={project.id}
        defaultSectionId={activeSection?.id}
        onClose={() => setEditingExpense(null)}
      />
      <ProjectFormModal
        open={editProjectOpen}
        editing={project}
        onClose={() => setEditProjectOpen(false)}
      />
      <PhotoViewerModal
        photoPath={viewingPhoto?.path ?? null}
        title={viewingPhoto?.title}
        onClose={() => setViewingPhoto(null)}
      />
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? 'Confirm'}
        message={confirmState?.message ?? ''}
        busy={confirmBusy}
        onConfirm={runConfirmed}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
