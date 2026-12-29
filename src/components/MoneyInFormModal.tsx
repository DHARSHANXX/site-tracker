import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PAYMENT_MODES, type MoneyInEntry, type PaymentMode } from '../types';
import { useApp } from '../context/AppContext';
import { todayIST } from '../lib/format';

interface MoneyInFormModalProps {
  open: boolean;
  editing: MoneyInEntry | null;
  defaultProjectId?: string;
  lockProject?: boolean;
  onClose: () => void;
}

export const MoneyInFormModal: React.FC<MoneyInFormModalProps> = ({
  open,
  editing,
  defaultProjectId,
  lockProject = false,
  onClose,
}) => {
  const { projects, saveMoneyIn, showToast } = useApp();
  const [date, setDate] = useState(todayIST());
  const [projectId, setProjectId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Bank Transfer');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(editing?.date ?? todayIST());
      setProjectId(editing?.project_id ?? defaultProjectId ?? projects[0]?.id ?? '');
      setAmount(editing ? String(editing.amount) : '');
      setPaymentMode(editing?.payment_mode ?? 'Bank Transfer');
      setNote(editing?.note ?? '');
    }
  }, [open, editing, defaultProjectId, projects]);

  if (!open) return null;

  const projectName = projects.find((p) => p.id === projectId)?.name ?? '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId) {
      showToast('error', 'Please select a project.');
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('error', 'Please enter an amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      await saveMoneyIn({
        id: editing?.id,
        date,
        project_id: projectId,
        amount: amt,
        payment_mode: paymentMode,
        note,
      });
      onClose();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save payment.');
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
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editing ? 'Edit Payment' : 'Add Payment (Money In)'}
            </h2>
            {lockProject && projectName && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Project: {projectName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Amount Received (₹) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 500000"
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400"
              />
            </div>
          </div>

          {!lockProject && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Project *
              </label>
              <select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="" disabled>
                  Choose project
                </option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Payment Mode *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMode(m)}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold transition ${
                    paymentMode === m
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Note (optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Roofing milestone payment"
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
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
              className="min-h-[46px] rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
