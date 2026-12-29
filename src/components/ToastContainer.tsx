import React from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 bottom-20 left-4 z-[60] flex flex-col items-end gap-2 sm:bottom-5 sm:left-auto sm:w-full sm:max-w-sm">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          ) : t.type === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
          ) : t.type === 'warning' ? (
            <TriangleAlert className="h-5 w-5 shrink-0 text-amber-500" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-sky-500" />
          );

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {icon}
            <span className="flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
