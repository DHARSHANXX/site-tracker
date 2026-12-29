import React, { useMemo, useState } from 'react';
import { ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Project } from '../types';
import { formatINR } from '../lib/format';
import { ProjectFormModal } from './ProjectFormModal';
import { ConfirmModal } from './ConfirmModal';
import { ProgressBar } from './ProgressBar';

export const ProjectsPage: React.FC = () => {
  const { projectSummaries, openProjectDetail, deleteProject, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'completed'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectSummaries.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.client_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projectSummaries, search, statusFilter]);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not delete project.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Projects
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tap a project to manage sections, floors, bulk expenses & payments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-amber-700"
        >
          <Plus className="h-5 w-5" />
          New Project
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project or client name..."
            className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-white p-1 sm:w-auto dark:border-slate-800 dark:bg-slate-900">
          {(['all', 'ongoing', 'completed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-bold capitalize transition ${
                statusFilter === s ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          No matching projects found.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((p) => (
            <div
              key={p.id}
              onClick={() => openProjectDetail(p.id)}
              className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-amber-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-600"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-extrabold text-slate-900 group-hover:text-amber-700 dark:text-white dark:group-hover:text-amber-400">
                      {p.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        p.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {p.status === 'completed' ? 'Completed' : 'Ongoing'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Client: <strong className="text-slate-700 dark:text-slate-200">{p.client_name}</strong>
                    {p.totalSqFt > 0 ? ` · ${p.totalSqFt} sq ft` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(p);
                      setFormOpen(true);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.sections.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {s.name}
                  </span>
                ))}
              </div>

              <div className="mt-4">
                <ProgressBar label="Budget used" pct={p.budgetUsedPct} variant="budget" compact />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                  <p className="text-[11px] text-slate-500">Agreed</p>
                  <p className="font-extrabold text-slate-900 dark:text-white">
                    {p.agreed_amount > 0 ? formatINR(p.agreed_amount) : 'Set amount'}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-950/40">
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">Received</p>
                  <p className="font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatINR(p.received)}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 p-2.5 dark:bg-amber-950/40">
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">Pending</p>
                  <p className="font-extrabold text-amber-700 dark:text-amber-400">
                    {formatINR(p.pending)}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-2.5 dark:bg-rose-950/40">
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">Spent</p>
                  <p className="font-extrabold text-rose-700 dark:text-rose-400">
                    {formatINR(p.spent)}
                  </p>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-xl bg-slate-900 p-2.5 text-white dark:bg-slate-950">
                  <div>
                    <p className="text-[10px] text-slate-300">Balance in Hand</p>
                    <p className={`text-sm font-extrabold ${p.balance < 0 ? 'text-rose-400' : 'text-amber-400'}`}>
                      {formatINR(p.balance)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-400">
                    Open <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ProjectFormModal
        open={formOpen}
        editing={editing}
        onSaved={(id) => {
          if (!editing) openProjectDetail(id);
        }}
        onClose={() => setFormOpen(false)}
      />
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Project?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All sections, floors, payments, and expenses linked to it will also be removed.`}
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
