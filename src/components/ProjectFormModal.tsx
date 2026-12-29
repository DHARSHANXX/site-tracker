import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { Project, ProjectStatus } from '../types';
import { useApp, type FloorDraft } from '../context/AppContext';

interface ProjectFormModalProps {
  open: boolean;
  editing: Project | null;
  onSaved?: (projectId: string) => void;
  onClose: () => void;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  open,
  editing,
  onSaved,
  onClose,
}) => {
  const { sections, floors, saveProject, showToast } = useApp();
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [mainAgreedAmount, setMainAgreedAmount] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('ongoing');
  const [floorDrafts, setFloorDrafts] = useState<Array<{ id?: string; name: string; area_sqft: string }>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setClientName(editing?.client_name ?? '');
    setMainAgreedAmount('');
    setStatus(editing?.status ?? 'ongoing');

    if (editing) {
      const mainSec =
        sections.find((s) => s.project_id === editing.id && s.name.toLowerCase() === 'main building') ??
        sections.find((s) => s.project_id === editing.id);
      const existingNamed = mainSec
        ? floors
            .filter((f) => f.section_id === mainSec.id && !f.is_common)
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((f) => ({ id: f.id, name: f.name, area_sqft: f.area_sqft > 0 ? String(f.area_sqft) : '' }))
        : [];
      setFloorDrafts(existingNamed);
    } else {
      // Friendly starter floor rows when creating a new project
      setFloorDrafts([
        { name: 'Ground', area_sqft: '1000' },
        { name: 'First', area_sqft: '' },
      ]);
    }
  }, [open, editing, sections, floors]);

  if (!open) return null;

  function addFloorRow() {
    setFloorDrafts((prev) => [...prev, { name: '', area_sqft: '' }]);
  }

  function updateFloor(idx: number, patch: { name?: string; area_sqft?: string }) {
    setFloorDrafts((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  function removeFloor(idx: number) {
    setFloorDrafts((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      showToast('error', 'Please enter a project name.');
      return;
    }
    const amt = mainAgreedAmount.trim() === '' ? 0 : Number(mainAgreedAmount);
    if (!Number.isFinite(amt) || amt < 0) {
      showToast('error', 'Please enter a valid agreed amount.');
      return;
    }

    const cleanedFloors: FloorDraft[] = floorDrafts
      .filter((f) => f.name.trim().length > 0)
      .map((f) => ({
        id: f.id,
        name: f.name.trim(),
        area_sqft: Math.max(0, Number(f.area_sqft || 0)),
      }));

    setSaving(true);
    try {
      const id = await saveProject({
        id: editing?.id,
        name,
        client_name: clientName,
        main_agreed_amount: amt,
        status,
        initialFloors: cleanedFloors,
      });
      onSaved?.(id);
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save project.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editing ? 'Edit Project & Floors' : 'New Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Project Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Senthil Residence"
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Client Name *
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Senthil Nathan"
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {!editing && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Main Building Agreed Amount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={mainAgreedAmount}
                onChange={(e) => setMainAgreedAmount(e.target.value)}
                placeholder="e.g. 4000000"
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          )}

          {/* Floors with sq ft area */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-white">
                  Floors (Main Building)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Add sq ft area for cost/sq ft. <strong>Common</strong> is added automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={addFloorRow}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-100 px-2.5 text-xs font-bold text-amber-800 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Floor
              </button>
            </div>

            <div className="space-y-2">
              {floorDrafts.map((fl, idx) => (
                <div key={fl.id ?? `new-${idx}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={fl.name}
                    onChange={(e) => updateFloor(idx, { name: e.target.value })}
                    placeholder="e.g. Ground, First"
                    className="min-h-[40px] flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={fl.area_sqft}
                    onChange={(e) => updateFloor(idx, { area_sqft: e.target.value })}
                    placeholder="sq ft"
                    className="min-h-[40px] w-28 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeFloor(idx)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    aria-label="Remove floor"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
                <span className="font-semibold">Common (shared expenses)</span>
                <span>Always included</span>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Status
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['ongoing', 'completed'] as ProjectStatus[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                    status === s
                      ? 'border-amber-600 bg-amber-50 text-amber-700 dark:border-amber-500 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {s === 'ongoing' ? 'Ongoing' : 'Completed'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-xl bg-amber-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
