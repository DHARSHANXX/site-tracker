import React, { useId } from 'react';

interface WorkTypeInputProps {
  value: string;
  suggestions: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  highlighted?: boolean;
  className?: string;
}

/** Pick an existing Work Type or type a brand-new one (auto-remembered on save). */
export const WorkTypeInput: React.FC<WorkTypeInputProps> = ({
  value,
  suggestions,
  onChange,
  placeholder = 'Footing, Brickwork...',
  highlighted = false,
  className = '',
}) => {
  const listId = useId();
  return (
    <>
      <input
        type="text"
        list={listId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`min-h-[42px] w-full rounded-xl border px-3 text-xs font-semibold transition dark:text-white ${
          highlighted
            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
            : 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800'
        } ${className}`}
      />
      <datalist id={listId}>
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </>
  );
};
