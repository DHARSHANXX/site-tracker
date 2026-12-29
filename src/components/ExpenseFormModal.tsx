import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Sparkles, Trash2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_MODES,
  type ExpenseCategory,
  type MoneyOutEntry,
  type PaymentMode,
} from '../types';
import { useApp } from '../context/AppContext';
import { compressBillPhoto, todayIST } from '../lib/format';
import { detectFloorAndWorkType } from '../lib/autoDetect';
import { WorkTypeInput } from './WorkTypeInput';

interface ExpenseFormModalProps {
  open: boolean;
  editing: MoneyOutEntry | null;
  defaultProjectId?: string;
  defaultSectionId?: string;
  onClose: () => void;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  open,
  editing,
  defaultProjectId,
  defaultSectionId,
  onClose,
}) => {
  const { projects, sections, floors, workTypeNames, saveMoneyOut, getBillPhotoUrl, showToast } =
    useApp();

  const [date, setDate] = useState(todayIST());
  const [projectId, setProjectId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [floorId, setFloorId] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Material');
  const [workType, setWorkType] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [floorTouched, setFloorTouched] = useState(false);
  const [workTypeTouched, setWorkTypeTouched] = useState(false);
  const [autoFloor, setAutoFloor] = useState(false);
  const [autoWt, setAutoWt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);

  const availableSections = useMemo(
    () => sections.filter((s) => s.project_id === projectId).sort((a, b) => a.sort_order - b.sort_order),
    [sections, projectId]
  );

  const availableFloors = useMemo(
    () =>
      floors
        .filter((f) => f.section_id === sectionId)
        .sort((a, b) => {
          if (a.is_common !== b.is_common) return a.is_common ? 1 : -1;
          return a.sort_order - b.sort_order;
        }),
    [floors, sectionId]
  );

  useEffect(() => {
    let active = true;
    if (!open) return;

    const pId = editing?.project_id ?? defaultProjectId ?? projects[0]?.id ?? '';
    const pSections = sections.filter((s) => s.project_id === pId);
    const sId =
      editing?.section_id ??
      (defaultSectionId && pSections.some((s) => s.id === defaultSectionId)
        ? defaultSectionId
        : pSections[0]?.id ?? '');

    setDate(editing?.date ?? todayIST());
    setProjectId(pId);
    setSectionId(sId);
    setFloorId(editing?.floor_id ?? '');
    setCategory(editing?.category ?? 'Material');
    setWorkType(editing?.work_type ?? '');
    setDescription(editing?.description ?? '');
    setAmount(editing ? String(editing.amount) : '');
    setPaidTo(editing?.paid_to ?? '');
    setPaymentMode(editing?.payment_mode ?? 'Cash');
    setPhotoBlob(null);
    setRemoveExistingPhoto(false);
    setFloorTouched(Boolean(editing));
    setWorkTypeTouched(Boolean(editing));
    setAutoFloor(false);
    setAutoWt(false);

    if (editing?.bill_photo_path) {
      getBillPhotoUrl(editing.bill_photo_path).then((url) => {
        if (active) setPreviewUrl(url);
      });
    } else {
      setPreviewUrl(null);
    }

    return () => {
      active = false;
    };
  }, [open, editing, defaultProjectId, defaultSectionId, projects, sections, getBillPhotoUrl]);

  if (!open) return null;

  function handleDescriptionChange(val: string) {
    setDescription(val);
    const detected = detectFloorAndWorkType(val, availableFloors, workTypeNames);
    if (!floorTouched) {
      if (detected.floorId) {
        setFloorId(detected.floorId);
        setAutoFloor(true);
      } else if (autoFloor) {
        setFloorId('');
        setAutoFloor(false);
      }
    }
    if (!workTypeTouched) {
      if (detected.workType) {
        setWorkType(detected.workType);
        setAutoWt(true);
      } else if (autoWt) {
        setWorkType('');
        setAutoWt(false);
      }
    }
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressBillPhoto(file);
      setPhotoBlob(compressed);
      setRemoveExistingPhoto(false);
      setPreviewUrl(URL.createObjectURL(compressed));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not load photo.');
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId || !sectionId) {
      showToast('error', 'Please select a project and section.');
      return;
    }
    if (!floorId) {
      showToast('error', 'Please choose a Floor (or Common).');
      return;
    }
    if (!description.trim()) {
      showToast('error', 'Please enter a description.');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('error', 'Please enter an amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await saveMoneyOut({
        id: editing?.id,
        date,
        project_id: projectId,
        section_id: sectionId,
        floor_id: floorId,
        category,
        work_type: workType,
        description,
        amount: amt,
        paid_to: paidTo,
        payment_mode: paymentMode,
        photoBlob,
        removePhoto: removeExistingPhoto,
      });
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save expense.');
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
            {editing ? 'Edit Expense' : 'Add Expense'}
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
          {(autoFloor || autoWt) && (
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              Auto-detected from description — please check before saving.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Project *
              </label>
              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Section *
              </label>
              <select
                required
                value={sectionId}
                onChange={(e) => {
                  setSectionId(e.target.value);
                  setFloorId('');
                  setFloorTouched(false);
                  setAutoFloor(false);
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {availableSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Floor * {autoFloor && <span className="text-emerald-600">(Auto)</span>}
              </label>
              <select
                required
                value={floorId}
                onChange={(e) => {
                  setFloorId(e.target.value);
                  setFloorTouched(true);
                  setAutoFloor(false);
                }}
                className={`min-h-[44px] w-full rounded-xl border px-2.5 text-xs font-semibold dark:text-white ${
                  autoFloor
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                }`}
              >
                <option value="">Choose...</option>
                {availableFloors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {!f.is_common && f.area_sqft > 0 ? ` (${f.area_sqft} sq ft)` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Work Type {autoWt && <span className="text-emerald-600">(Auto)</span>}
              </label>
              <WorkTypeInput
                value={workType}
                suggestions={workTypeNames}
                highlighted={autoWt}
                onChange={(val) => {
                  setWorkType(val);
                  setWorkTypeTouched(true);
                  setAutoWt(false);
                }}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Description *
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              placeholder='e.g. "GF brickwork 2000 bricks"'
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Paid To
              </label>
              <input
                type="text"
                value={paidTo}
                onChange={(e) => setPaidTo(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Bill Photo (optional)
            </label>
            {previewUrl ? (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                <img src={previewUrl} alt="Bill preview" className="h-14 w-14 rounded-lg object-cover" />
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">Bill photo attached</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoBlob(null);
                    setPreviewUrl(null);
                    if (editing?.bill_photo_path) setRemoveExistingPhoto(true);
                  }}
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 text-xs font-semibold text-slate-600 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                <Camera className="h-4 w-4" />
                <span>{compressing ? 'Resizing...' : 'Take Photo or Upload Bill'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoPick}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="min-h-[44px] rounded-xl bg-amber-600 px-6 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
