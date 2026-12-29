import React, { useState } from 'react';
import { ArrowRight, Download, ShieldAlert, X } from 'lucide-react';
import type { BackupCounts, ParsedBackup } from '../types';
import { formatDateDDMMYYYY } from '../lib/format';

interface RestoreModalProps {
  open: boolean;
  backup: ParsedBackup | null;
  currentCounts: BackupCounts;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const RestoreModal: React.FC<RestoreModalProps> = ({
  open,
  backup,
  currentCounts,
  busy,
  onConfirm,
  onCancel,
}) => {
  const [acknowledged, setAcknowledged] = useState(false);
  if (!open || !backup) return null;

  const rows = [
    { label: 'Projects', current: currentCounts.projects, incoming: backup.counts.projects },
    { label: 'Sections', current: currentCounts.sections, incoming: backup.counts.sections },
    { label: 'Floors', current: currentCounts.floors, incoming: backup.counts.floors },
    { label: 'Work Types', current: currentCounts.work_types, incoming: backup.counts.work_types },
    { label: 'Money In Entries', current: currentCounts.money_in, incoming: backup.counts.money_in },
    { label: 'Money Out Entries', current: currentCounts.money_out, incoming: backup.counts.money_out },
    { label: 'Bill Photos', current: currentCounts.photos, incoming: backup.counts.photos },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Replace Current Data?</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Restoring backup from{' '}
              <strong>{formatDateDDMMYYYY(backup.payload.exported_at)}</strong> will replace all
              current records and photos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAcknowledged(false);
              onCancel();
            }}
            disabled={busy}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {backup.migratedFromVersion !== null && (
          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300">
            Older v{backup.migratedFromVersion} backup detected — all expenses, payments, and bill
            photos are kept safe (missing floors default to <strong>Common</strong>).
          </div>
        )}

        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Download className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Safety first:</strong> A safety backup `.zip` of your current data downloads
            automatically first. If that fails, restore aborts.
          </span>
        </div>

        <div className="mt-4 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-3 bg-slate-50 px-4 py-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:bg-slate-800/60">
            <span>Item</span>
            <span className="text-center">Current</span>
            <span className="text-right">From Backup</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((r) => (
              <div key={r.label} className="grid grid-cols-3 items-center px-4 py-2 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-200">{r.label}</span>
                <span className="text-center font-semibold text-rose-600">{r.current}</span>
                <span className="flex items-center justify-end gap-1.5 font-bold text-emerald-600">
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  {r.incoming}
                </span>
              </div>
            ))}
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-amber-600"
          />
          <span>I understand my current data will be replaced after the safety backup downloads.</span>
        </label>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setAcknowledged(false);
              onCancel();
            }}
            className="min-h-[44px] rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!acknowledged || busy}
            onClick={() => {
              onConfirm();
              setAcknowledged(false);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {busy ? 'Backing up & restoring...' : 'Save Safety Backup & Restore'}
          </button>
        </div>
      </div>
    </div>
  );
};
