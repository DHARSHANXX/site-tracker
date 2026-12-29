import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Check, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_MODES,
  type BulkExpenseDraftRow,
  type ExpenseCategory,
  type PaymentMode,
} from '../types';
import { useApp } from '../context/AppContext';
import { compressBillPhoto, formatINR, generateId, todayIST } from '../lib/format';
import { detectFloorAndWorkType } from '../lib/autoDetect';
import { WorkTypeInput } from './WorkTypeInput';

interface BulkExpenseModalProps {
  open: boolean;
  defaultProjectId: string;
  defaultSectionId?: string;
  onClose: () => void;
}

function makeEmptyRow(sectionId: string, date = todayIST()): BulkExpenseDraftRow {
  return {
    rowId: generateId(),
    date,
    section_id: sectionId,
    floor_id: '', // NEVER auto-guess a floor!
    category: 'Material',
    work_type: '',
    description: '',
    amount: '',
    paid_to: '',
    payment_mode: 'Cash',
    photoBlob: null,
    photoPreviewUrl: null,
    floorTouched: false,
    workTypeTouched: false,
    autoDetectedFloor: false,
    autoDetectedWorkType: false,
  };
}

export const BulkExpenseModal: React.FC<BulkExpenseModalProps> = ({
  open,
  defaultProjectId,
  defaultSectionId,
  onClose,
}) => {
  const { projects, sections, floors, workTypeNames, saveMoneyOutBatch, showToast } = useApp();
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [rows, setRows] = useState<BulkExpenseDraftRow[]>([]);
  const [saving, setSaving] = useState(false);

  const projectSections = useMemo(
    () => sections.filter((s) => s.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
    [sections, projectId]
  );

  const projectName = useMemo(
    () => projects.find((p) => p.id === projectId)?.name ?? 'Project',
    [projects, projectId]
  );

  useEffect(() => {
    if (!open) return;
    setProjectId(defaultProjectId);
    const matchingSections = sections.filter((s) => s.project_id === defaultProjectId);
    const startSectionId =
      (defaultSectionId && matchingSections.some((s) => s.id === defaultSectionId)
        ? defaultSectionId
        : matchingSections[0]?.id) ?? '';
    setRows([
      makeEmptyRow(startSectionId),
      makeEmptyRow(startSectionId),
    ]);
  }, [open, defaultProjectId, defaultSectionId, sections]);

  useEffect(() => {
    if (!open) return;
    return () => {
      rows.forEach((r) => {
        if (r.photoPreviewUrl) URL.revokeObjectURL(r.photoPreviewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filledRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.description.trim() !== '' ||
          r.amount.trim() !== '' ||
          r.paid_to.trim() !== '' ||
          r.work_type.trim() !== '' ||
          r.photoBlob !== null
      ),
    [rows]
  );

  const totalAmount = useMemo(
    () =>
      filledRows.reduce((sum, r) => {
        const n = Number(r.amount);
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0),
    [filledRows]
  );

  if (!open) return null;

  function floorsForSection(secId: string) {
    return floors
      .filter((f) => f.section_id === secId)
      .sort((a, b) => {
        if (a.is_common !== b.is_common) return a.is_common ? 1 : -1;
        return a.sort_order - b.sort_order;
      });
  }

  function updateRow(rowId: string, patch: Partial<BulkExpenseDraftRow>) {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  }

  function handleDescriptionChange(row: BulkExpenseDraftRow, nextDesc: string) {
    const secFloors = floorsForSection(row.section_id);
    const detected = detectFloorAndWorkType(nextDesc, secFloors, workTypeNames);
    const patch: Partial<BulkExpenseDraftRow> = { description: nextDesc };

    // Only fill Floor if clearly mentioned AND user hasn't manually changed it!
    if (!row.floorTouched) {
      if (detected.floorId) {
        patch.floor_id = detected.floorId;
        patch.autoDetectedFloor = true;
      } else if (row.autoDetectedFloor) {
        patch.floor_id = '';
        patch.autoDetectedFloor = false;
      }
    }

    // Only fill Work Type if clearly matched AND user hasn't manually changed it!
    if (!row.workTypeTouched) {
      if (detected.workType) {
        patch.work_type = detected.workType;
        patch.autoDetectedWorkType = true;
      } else if (row.autoDetectedWorkType) {
        patch.work_type = '';
        patch.autoDetectedWorkType = false;
      }
    }

    updateRow(row.rowId, patch);
  }

  function addRow() {
    const last = rows[rows.length - 1];
    const secId = last?.section_id || projectSections[0]?.id || '';
    const date = last?.date || todayIST();
    setRows((prev) => [...prev, makeEmptyRow(secId, date)]);
  }

  function removeRow(rowId: string) {
    setRows((prev) => {
      const target = prev.find((r) => r.rowId === rowId);
      if (target?.photoPreviewUrl) URL.revokeObjectURL(target.photoPreviewUrl);
      if (prev.length === 1) return [makeEmptyRow(projectSections[0]?.id ?? '')];
      return prev.filter((r) => r.rowId !== rowId);
    });
  }

  async function handlePhoto(rowId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressBillPhoto(file);
      updateRow(rowId, { photoBlob: compressed, photoPreviewUrl: URL.createObjectURL(compressed) });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not attach photo.');
    }
  }

  async function handleSaveAll(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId) {
      showToast('error', 'Please select a project.');
      return;
    }
    if (filledRows.length === 0) {
      showToast('error', 'Fill in at least one expense row before saving.');
      return;
    }

    for (let i = 0; i < filledRows.length; i++) {
      const r = filledRows[i];
      if (!r.section_id) {
        showToast('error', `Row ${i + 1}: please choose a section.`);
        return;
      }
      if (!r.floor_id) {
        showToast('error', `Row ${i + 1}: please choose a Floor (or Common). We never guess missing floors.`);
        return;
      }
      if (!r.description.trim()) {
        showToast('error', `Row ${i + 1}: please enter a description.`);
        return;
      }
      const amt = Number(r.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        showToast('error', `Row ${i + 1}: please enter an amount greater than 0.`);
        return;
      }
    }

    setSaving(true);
    try {
      await saveMoneyOutBatch(
        filledRows.map((r) => ({
          date: r.date,
          project_id: projectId,
          section_id: r.section_id,
          floor_id: r.floor_id,
          category: r.category,
          work_type: r.work_type,
          description: r.description,
          amount: Number(r.amount),
          paid_to: r.paid_to,
          payment_mode: r.payment_mode,
          photoBlob: r.photoBlob,
        }))
      );
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save expenses.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSaveAll}
        className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-slate-200 sm:rounded-2xl dark:bg-slate-900 dark:ring-slate-800"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Add Expenses — {projectName}
            </h2>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Tip: Type <strong>"GF brickwork"</strong> or <strong>"FF tile"</strong> in Description
              to auto-fill Floor & Work Type. Check before saving!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Rows */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-950/50">
          {rows.map((row, idx) => {
            const secFloors = floorsForSection(row.section_id);
            return (
              <div
                key={row.rowId}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-500 uppercase dark:text-slate-400">
                      Expense #{idx + 1}
                    </span>
                    {(row.autoDetectedFloor || row.autoDetectedWorkType) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Sparkles className="h-3 w-3" />
                        Auto-detected — edit if needed
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(row.rowId)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                  {/* Date */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Date</label>
                    <input
                      type="date"
                      value={row.date}
                      onChange={(e) => updateRow(row.rowId, { date: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* Section */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">Section</label>
                    <select
                      value={row.section_id}
                      onChange={(e) =>
                        updateRow(row.rowId, {
                          section_id: e.target.value,
                          floor_id: '',
                          floorTouched: false,
                          autoDetectedFloor: false,
                        })
                      }
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {projectSections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Floor */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>Floor *</span>
                      {row.autoDetectedFloor && (
                        <span className="text-[10px] font-bold text-emerald-600">Auto</span>
                      )}
                    </label>
                    <select
                      value={row.floor_id}
                      onChange={(e) =>
                        updateRow(row.rowId, {
                          floor_id: e.target.value,
                          floorTouched: true,
                          autoDetectedFloor: false,
                        })
                      }
                      className={`min-h-[42px] w-full rounded-xl border px-2.5 text-xs font-semibold transition dark:text-white ${
                        row.autoDetectedFloor
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                      }`}
                    >
                      <option value="">Choose floor...</option>
                      {secFloors.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                          {!f.is_common && f.area_sqft > 0 ? ` (${f.area_sqft} sq ft)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Category (6 options!) */}
                  <div className="lg:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Category
                    </label>
                    <select
                      value={row.category}
                      onChange={(e) =>
                        updateRow(row.rowId, { category: e.target.value as ExpenseCategory })
                      }
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Work Type (RIGHT next to Category!) */}
                  <div className="lg:col-span-3">
                    <label className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>Work Type</span>
                      {row.autoDetectedWorkType && (
                        <span className="text-[10px] font-bold text-emerald-600">Auto</span>
                      )}
                    </label>
                    <WorkTypeInput
                      value={row.work_type}
                      suggestions={workTypeNames}
                      highlighted={row.autoDetectedWorkType}
                      onChange={(val) =>
                        updateRow(row.rowId, {
                          work_type: val,
                          workTypeTouched: true,
                          autoDetectedWorkType: false,
                        })
                      }
                    />
                  </div>

                  {/* Description (triggers smart auto-detect!) */}
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Description (type e.g. "GF brickwork")
                    </label>
                    <input
                      type="text"
                      value={row.description}
                      onChange={(e) => handleDescriptionChange(row, e.target.value)}
                      placeholder="e.g. GF brickwork 2000 bricks, FF tile..."
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* Amount */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.amount}
                      onChange={(e) => updateRow(row.rowId, { amount: e.target.value })}
                      placeholder="0"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400"
                    />
                  </div>

                  {/* Paid To */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Paid To
                    </label>
                    <input
                      type="text"
                      value={row.paid_to}
                      onChange={(e) => updateRow(row.rowId, { paid_to: e.target.value })}
                      placeholder="Vendor / worker"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* Payment Mode */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Payment Mode
                    </label>
                    <select
                      value={row.payment_mode}
                      onChange={(e) =>
                        updateRow(row.rowId, { payment_mode: e.target.value as PaymentMode })
                      }
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Bill Photo */}
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Bill Photo
                    </label>
                    {row.photoPreviewUrl ? (
                      <div className="flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-2 dark:border-emerald-900 dark:bg-emerald-950/40">
                        <img src={row.photoPreviewUrl} alt="Bill" className="h-7 w-7 rounded object-cover" />
                        <span className="flex-1 truncate text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          Added
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (row.photoPreviewUrl) URL.revokeObjectURL(row.photoPreviewUrl);
                            updateRow(row.rowId, { photoBlob: null, photoPreviewUrl: null });
                          }}
                          className="text-rose-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-2 text-xs font-semibold text-slate-600 hover:border-amber-500 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Camera className="h-4 w-4" />
                        <span>Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={(e) => handlePhoto(row.rowId, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={addRow}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-400/70 bg-amber-50/60 text-sm font-bold text-amber-800 transition hover:bg-amber-100/70 dark:border-amber-700/70 dark:bg-amber-950/30 dark:text-amber-300"
          >
            <Plus className="h-5 w-5" />
            Add Another Row
          </button>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
          <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            Ready to save:{' '}
            <strong className="text-slate-900 dark:text-white">
              {filledRows.length} {filledRows.length === 1 ? 'row' : 'rows'}
            </strong>{' '}
            · Total:{' '}
            <strong className="text-rose-600 dark:text-rose-400">{formatINR(totalAmount)}</strong>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:flex-none dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || filledRows.length === 0}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 text-sm font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50 sm:flex-none"
            >
              <Check className="h-4 w-4" />
              {saving ? 'Saving All...' : `Save All (${filledRows.length})`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
