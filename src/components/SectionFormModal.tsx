import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { ProjectSection } from '../types';
import { useApp, type FloorDraft } from '../context/AppContext';

interface SectionFormModalProps {
  open: boolean;
  projectId: string;
  editing: ProjectSection | null;
  onSaved?: (sectionId: string) => void;
  onClose: () => void;
}

export const SectionFormModal: React.FC<SectionFormModalProps> = ({
  open,
  projectId,
  editing,
  onSaved,
  onClose,
}) => {
  const { floors, saveSection, showToast } = useApp();
  const [name, setName] = useState('');
  const [agreedAmount, setAgreedAmount] = useState('');
  const [floorDrafts, setFloorDrafts] = useState<Array<{ id?: string; name: string; area_sqft: string }>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setAgreedAmount(editing ? String(editing.agreed_amount) : '');
    if (editing) {
      setFloorDrafts(
        floors
          .filter((f) => f.section_id === editing.id && !f.is_common)
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((f) => ({ id: f.id, name: f.name, area_sqft: f.area_sqft > 0 ? String(f.area_sqft) : '' }))
      );
    } else {
      setFloorDrafts([]);
    }
  }, [open, editing, floors]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      showToast('error', 'Please enter a section name.');
      return;
    }
    const amt = agreedAmount.trim() === '' ? 0 : Number(agreedAmount);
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
      const id = await saveSection({
        id: editing?.id,
        project_id: projectId,
        name,
        agreed_amount: amt,
        floors: cleanedFloors,
      });
      onSaved?.(id);
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save section.');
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
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editing ? 'Edit Section & Floors' : 'Add Extra Work / Section'}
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
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Section Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Compound Wall, Interior"
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Agreed Amount (₹)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={agreedAmount}
              onChange={(e) => setAgreedAmount(e.target.value)}
              placeholder="e.g. 500000"
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Floors inside this section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-white">
                Floors in this Section
              </span>
              <button
                type="button"
                onClick={() => setFloorDrafts((p) => [...p, { name: '', area_sqft: '' }])}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-amber-100 px-2.5 text-xs font-bold text-amber-800 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Floor
              </button>
            </div>

            <div className="space-y-2">
              {floorDrafts.map((fl, idx) => (
                <div key={fl.id ?? `f-${idx}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={fl.name}
                    onChange={(e) =>
                      setFloorDrafts((p) =>
                        p.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                      )
                    }
                    placeholder="e.g. Ground, First"
                    className="min-h-[38px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={fl.area_sqft}
                    onChange={(e) =>
                      setFloorDrafts((p) =>
                        p.map((r, i) => (i === idx ? { ...r, area_sqft: e.target.value } : r))
                      )
                    }
                    placeholder="sq ft"
                    className="min-h-[38px] w-24 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setFloorDrafts((p) => p.filter((_, i) => i !== idx))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Remove floor"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <strong>Common</strong> is always included for shared expenses.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-amber-600 px-6 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Section'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
