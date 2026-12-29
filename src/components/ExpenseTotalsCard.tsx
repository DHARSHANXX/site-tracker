import React from 'react';
import type { ExpenseTotalsSummary } from '../types';
import { formatINR } from '../lib/format';

interface ExpenseTotalsCardProps {
  summary: ExpenseTotalsSummary;
  /** Optional custom label for the filtered row (defaults to "Filtered Total"). */
  filteredLabel?: string;
}

/**
 * Clean reusable totals summary displayed at the bottom of expense lists
 * (Project page, Money Out, and Reports):
 * - When filtered: Filtered Total (% of ALL project/all-projects spent, % of agreed amount)
 * - Always: Project Total Spent (or "All Projects Total") (100%, % of agreed amount)
 * - All 6 categories with amount and %
 */
export const ExpenseTotalsCard: React.FC<ExpenseTotalsCardProps> = ({
  summary,
  filteredLabel = 'Filtered Total',
}) => {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-3">
        {/* Filtered Total Row (shown ONLY when filtered!) */}
        {summary.isFiltered && (
          <div className="flex flex-col gap-1 rounded-xl border border-amber-300 bg-amber-50 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800 dark:bg-amber-950/40">
            <div>
              <p className="text-xs font-extrabold tracking-wide text-amber-900 uppercase dark:text-amber-300">
                {filteredLabel} ({summary.filteredCount}{' '}
                {summary.filteredCount === 1 ? 'entry' : 'entries'})
              </p>
              <p className="text-[11px] font-medium text-amber-800/90 dark:text-amber-300/80">
                {summary.filteredPctOfTotalSpent}% of {summary.scopeLabel.toLowerCase()}
                {' · '}
                {summary.filteredPctOfAgreed === null
                  ? 'Set agreed amount'
                  : `${summary.filteredPctOfAgreed}% of agreed (${formatINR(summary.agreedAmount)})`}
              </p>
            </div>
            <p className="text-xl font-extrabold text-amber-900 dark:text-amber-200">
              {formatINR(summary.filteredAmount)}
            </p>
          </div>
        )}

        {/* Project Total Spent / All Projects Total (ALWAYS calculated from ALL expenses!) */}
        <div className="flex flex-col gap-1 rounded-xl bg-slate-900 p-4 text-white sm:flex-row sm:items-center sm:justify-between dark:bg-slate-950">
          <div>
            <p className="text-xs font-extrabold tracking-wide text-slate-300 uppercase">
              {summary.scopeLabel} ({summary.totalCountAll}{' '}
              {summary.totalCountAll === 1 ? 'entry' : 'entries'})
            </p>
            <p className="text-[11px] font-medium text-slate-300">
              100% of total spent
              {' · '}
              {summary.totalPctOfAgreed === null
                ? 'Set agreed amount'
                : `${summary.totalPctOfAgreed}% of agreed (${formatINR(summary.agreedAmount)})`}
            </p>
          </div>
          <p className="text-2xl font-extrabold text-amber-400">
            {formatINR(summary.totalSpentAll)}
          </p>
        </div>

        {/* Category Breakdown (all 6 categories: amount + %) */}
        <div>
          <p className="mb-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            {summary.isFiltered ? 'Category Breakdown (Filtered)' : 'Category Breakdown'}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {summary.categories.map((c) => (
              <div
                key={c.category}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/60"
              >
                <p
                  className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400"
                  title={c.category}
                >
                  {c.category}
                </p>
                <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white">
                  {formatINR(c.amount)}
                </p>
                <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400">{c.pct}%</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
