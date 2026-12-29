import React from 'react';

interface ProgressBarProps {
  label: string;
  /** Percentage 0..100+ or null when agreed amount is missing ("Set agreed amount"). */
  pct: number | null;
  variant?: 'work' | 'budget';
  missingText?: string;
  compact?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  label,
  pct,
  variant = 'work',
  missingText = 'Set agreed amount',
  compact = false,
}) => {
  const isMissing = pct === null;
  const isOverBudget = variant === 'budget' && pct !== null && pct > 100;
  const width = isMissing ? 0 : Math.max(0, Math.min(100, pct));

  const barColor =
    isOverBudget
      ? 'bg-rose-600 dark:bg-rose-500'
      : variant === 'work'
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : pct !== null && pct >= 85
      ? 'bg-amber-500'
      : 'bg-sky-600 dark:bg-sky-500';

  const valueColor = isMissing
    ? 'text-amber-700 dark:text-amber-400'
    : isOverBudget
    ? 'text-rose-600 dark:text-rose-400'
    : 'text-slate-900 dark:text-white';

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`${
            compact ? 'text-[11px]' : 'text-xs'
          } font-semibold text-slate-600 dark:text-slate-300`}
        >
          {label}
        </span>
        <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-extrabold ${valueColor}`}>
          {isMissing ? missingText : `${pct}%${isOverBudget ? ' (Over)' : ''}`}
        </span>
      </div>
      <div
        className={`${
          compact ? 'h-2' : 'h-2.5'
        } w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
};
