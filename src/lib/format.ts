import {
  EXPENSE_CATEGORIES,
  type CategoryReportRow,
  type CategoryStat,
  type ExpenseTotalsSummary,
  type FloorReportNode,
  type HierarchicalProjectReport,
  type MoneyInEntry,
  type MoneyOutEntry,
  type Project,
  type ProjectSection,
  type ProjectSummary,
  type ReportFilterState,
  type SectionFloor,
  type SectionSummary,
  type WorkTypeReportNode,
} from '../types';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format a number in Indian Rupees (e.g. ₹1,25,000 or -₹50,000). */
export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = showDecimals
    ? inrDecimalFormatter.format(Math.abs(safe))
    : inrFormatter.format(Math.abs(Math.round(safe)));
  return safe < 0 ? `-${formatted}` : formatted;
}

/** Compact INR format for chart axes (e.g. ₹5L, ₹25k). */
export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(0)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

/** Format YYYY-MM-DD or ISO timestamp to DD-MM-YYYY (always in IST for timestamps). */
export function formatDateDDMMYYYY(value: string | null | undefined): string {
  if (!value) return '—';
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (ymdMatch) {
    return `${ymdMatch[3]}-${ymdMatch[2]}-${ymdMatch[1]}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const year = parts.find((p) => p.type === 'year')?.value ?? '2000';
  return `${day}-${month}-${year}`;
}

/** Get YYYY-MM-DD string in IST for a given Date or ISO timestamp. */
export function getDateKeyIST(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const year = parts.find((p) => p.type === 'year')?.value ?? '2000';
  return `${year}-${month}-${day}`;
}

/** Returns today's date as YYYY-MM-DD in IST for <input type="date">. */
export function todayIST(): string {
  return getDateKeyIST(new Date());
}

/** Returns short month label like "Dec 26" from YYYY-MM-DD. */
export function formatMonthLabel(ymd: string): string {
  const [y, m] = ymd.split('-');
  if (!y || !m) return ymd;
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

/** Compute percentage rounded to 1 decimal place (0 when denominator <= 0). */
export function safePct(numerator: number, denominator: number): number {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

/** Compute cost per sq ft (rounded to nearest rupee, or null when areaSqFt <= 0). */
export function safeCostPerSqFt(amount: number, areaSqFt: number): number | null {
  if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) return null;
  return Math.round(amount / areaSqFt);
}

/** Compute days since last backup and whether the 7-day reminder should appear. */
export function getBackupStatus(
  lastBackupIso: string | null | undefined,
  now: Date = new Date()
): {
  label: string;
  daysSince: number | null;
  isOverdue: boolean;
} {
  if (!lastBackupIso) {
    return { label: 'Never', daysSince: null, isOverdue: true };
  }
  const d = new Date(lastBackupIso);
  if (Number.isNaN(d.getTime())) {
    return { label: 'Never', daysSince: null, isOverdue: true };
  }
  const diffMs = Math.max(0, now.getTime() - d.getTime());
  const daysSince = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return {
    label: formatDateDDMMYYYY(lastBackupIso),
    daysSince,
    isOverdue: daysSince > 7,
  };
}

/** Calculate breakdown across all 6 categories with amount and % of total spent. */
export function computeCategoryBreakdown(entries: MoneyOutEntry[]): CategoryStat[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const e of entries) {
    const amt = Number(e.amount || 0);
    totals.set(e.category, (totals.get(e.category) ?? 0) + amt);
    grandTotal += amt;
  }

  return EXPENSE_CATEGORIES.map((category) => {
    const amount = totals.get(category) ?? 0;
    return { category, amount, pct: safePct(amount, grandTotal) };
  });
}

/**
 * Calculate Budget Used %:
 * - If agreed_amount <= 0 (missing) -> null (UI displays "Set agreed amount")
 * - Otherwise -> rounded (spent / agreed_amount) * 100 (can exceed 100%)
 */
export function computeBudgetUsedPct(spent: number, agreedAmount: number): number | null {
  if (!Number.isFinite(agreedAmount) || agreedAmount <= 0) return null;
  return Math.round((spent / agreedAmount) * 100);
}

/**
 * Compute Totals Card summary for bottom of expense lists (Project page, Money Out, Reports, Excel & PDF).
 *
 * RULES:
 * - `allScopeExpenses` MUST be ALL expenses of the project (across ALL sections) when a single project
 *   is selected, or ALL expenses across ALL projects when "All Projects" is selected.
 * - `% of total spent` for Filtered Total uses `totalSpentAll` (unfiltered!).
 * - `% of agreed amount` is rounded to 1 decimal place (or null when agreed amount <= 0).
 */
export function computeExpenseTotalsSummary(options: {
  filteredExpenses: MoneyOutEntry[];
  allScopeExpenses: MoneyOutEntry[];
  agreedAmount: number;
  projectName?: string | null; // null/undefined => "All Projects Total"
  isFiltered: boolean;
}): ExpenseTotalsSummary {
  const { filteredExpenses, allScopeExpenses, agreedAmount, projectName, isFiltered } = options;
  const totalSpentAll = allScopeExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const filteredAmount = filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const scopeLabel = projectName ? `${projectName} Total Spent` : 'All Projects Total';

  const safeAgreed = Number.isFinite(agreedAmount) && agreedAmount > 0 ? agreedAmount : 0;

  return {
    scopeLabel,
    isFiltered,
    filteredAmount,
    filteredCount: filteredExpenses.length,
    filteredPctOfTotalSpent: safePct(filteredAmount, totalSpentAll),
    filteredPctOfAgreed: safeAgreed > 0 ? safePct(filteredAmount, safeAgreed) : null,
    totalSpentAll,
    totalCountAll: allScopeExpenses.length,
    agreedAmount: safeAgreed,
    totalPctOfAgreed: safeAgreed > 0 ? safePct(totalSpentAll, safeAgreed) : null,
    categories: computeCategoryBreakdown(isFiltered ? filteredExpenses : allScopeExpenses),
  };
}

/** Compute full project + section + floor + category summaries (NO stages). */
export function computeProjectSummaries(
  projects: Project[],
  sections: ProjectSection[],
  floors: SectionFloor[],
  moneyIn: MoneyInEntry[],
  moneyOut: MoneyOutEntry[]
): ProjectSummary[] {
  const floorsBySection = new Map<string, SectionFloor[]>();
  for (const fl of floors) {
    const list = floorsBySection.get(fl.section_id) ?? [];
    list.push(fl);
    floorsBySection.set(fl.section_id, list);
  }
  for (const list of floorsBySection.values()) {
    list.sort((a, b) => {
      if (a.is_common !== b.is_common) return a.is_common ? 1 : -1;
      return a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);
    });
  }

  const outBySection = new Map<string, MoneyOutEntry[]>();
  const outByProject = new Map<string, MoneyOutEntry[]>();
  for (const e of moneyOut) {
    const sList = outBySection.get(e.section_id) ?? [];
    sList.push(e);
    outBySection.set(e.section_id, sList);

    const pList = outByProject.get(e.project_id) ?? [];
    pList.push(e);
    outByProject.set(e.project_id, pList);
  }

  const receivedByProject = new Map<string, number>();
  for (const r of moneyIn) {
    receivedByProject.set(
      r.project_id,
      (receivedByProject.get(r.project_id) ?? 0) + Number(r.amount || 0)
    );
  }

  const sectionsByProject = new Map<string, ProjectSection[]>();
  for (const sec of sections) {
    const list = sectionsByProject.get(sec.project_id) ?? [];
    list.push(sec);
    sectionsByProject.set(sec.project_id, list);
  }
  for (const list of sectionsByProject.values()) {
    list.sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  }

  return projects.map((project) => {
    const rawSections = sectionsByProject.get(project.id) ?? [];
    const sectionSummaries: SectionSummary[] = rawSections.map((sec) => {
      const secFloors = floorsBySection.get(sec.id) ?? [];
      const secOut = outBySection.get(sec.id) ?? [];
      const spent = secOut.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const agreed = Number(sec.agreed_amount || 0);

      return {
        ...sec,
        agreed_amount: agreed,
        floors: secFloors,
        spent,
        budgetUsedPct: computeBudgetUsedPct(spent, agreed),
        categories: computeCategoryBreakdown(secOut),
        expenseCount: secOut.length,
      };
    });

    const projectOut = outByProject.get(project.id) ?? [];
    const totalAgreed = sectionSummaries.reduce((sum, s) => sum + s.agreed_amount, 0);
    const totalSpent = projectOut.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const received = receivedByProject.get(project.id) ?? 0;

    const totalSqFt = sectionSummaries.reduce(
      (sum, s) =>
        sum +
        s.floors
          .filter((fl) => !fl.is_common && Number(fl.area_sqft) > 0)
          .reduce((fs, fl) => fs + Number(fl.area_sqft), 0),
      0
    );

    return {
      ...project,
      sections: sectionSummaries,
      totalSqFt,
      overallCostPerSqFt: safeCostPerSqFt(totalSpent, totalSqFt),
      agreed_amount: totalAgreed,
      received,
      pending: totalAgreed - received,
      spent: totalSpent,
      balance: received - totalSpent,
      budgetUsedPct: computeBudgetUsedPct(totalSpent, totalAgreed),
      categories: computeCategoryBreakdown(projectOut),
      expenseCount: projectOut.length,
    };
  });
}

/** Check if any report filter is currently active. */
export function hasActiveReportFilters(filters: ReportFilterState): boolean {
  return Boolean(
    filters.projectId !== 'all' ||
      filters.floorName !== 'all' ||
      filters.workType !== 'all' ||
      filters.category !== 'all' ||
      filters.dateFrom ||
      filters.dateTo
  );
}

/** Filter Money Out entries cleanly by report filter state. */
export function filterMoneyOutForReport(
  entries: MoneyOutEntry[],
  filters: ReportFilterState,
  floorById: Map<string, SectionFloor>
): MoneyOutEntry[] {
  return entries.filter((e) => {
    if (filters.projectId !== 'all' && e.project_id !== filters.projectId) return false;
    if (filters.category !== 'all' && e.category !== filters.category) return false;
    if (filters.dateFrom && e.date < filters.dateFrom) return false;
    if (filters.dateTo && e.date > filters.dateTo) return false;

    if (filters.floorName !== 'all') {
      const flName = e.floor_id ? floorById.get(e.floor_id)?.name ?? 'Common' : 'Common';
      if (flName.trim().toLowerCase() !== filters.floorName.trim().toLowerCase()) return false;
    }

    if (filters.workType !== 'all') {
      const wt = (e.work_type || 'General').trim().toLowerCase();
      if (wt !== filters.workType.trim().toLowerCase()) return false;
    }

    return true;
  });
}

/**
 * Build hierarchical report: Project > Floor > Work Type > Category (NO stages).
 *
 * CRITICAL RULES:
 * 1. `% of project spent` ALWAYS uses ALL project spending (unfiltered denominator!).
 * 2. `% of floor spent` ALWAYS uses ALL floor spending (unfiltered denominator!).
 * 3. `overallCostPerSqFt` ALWAYS includes `Common` expenses (allProjectSpent ÷ totalSqFt).
 */
export function computeHierarchicalProjectReports(
  projectSummaries: ProjectSummary[],
  allMoneyOut: MoneyOutEntry[],
  filteredMoneyOut: MoneyOutEntry[],
  floors: SectionFloor[],
  selectedProjectId = 'all'
): HierarchicalProjectReport[] {
  const floorById = new Map(floors.map((f) => [f.id, f]));

  const targetProjects =
    selectedProjectId === 'all'
      ? projectSummaries
      : projectSummaries.filter((p) => p.id === selectedProjectId);

  return targetProjects.map((project) => {
    const projectAllOut = allMoneyOut.filter((e) => e.project_id === project.id);
    const projectFilteredOut = filteredMoneyOut.filter((e) => e.project_id === project.id);

    const allProjectSpent = projectAllOut.reduce((s, e) => s + Number(e.amount || 0), 0);
    const filteredProjectSpent = projectFilteredOut.reduce((s, e) => s + Number(e.amount || 0), 0);

    const sectionMap = new Map(project.sections.map((s) => [s.id, s]));

    const allFloorSpentById = new Map<string, number>();
    for (const e of projectAllOut) {
      const fl = e.floor_id ? floorById.get(e.floor_id) : undefined;
      const key = fl?.id ?? `common::${e.section_id}`;
      allFloorSpentById.set(key, (allFloorSpentById.get(key) ?? 0) + Number(e.amount || 0));
    }

    const filteredByFloorKey = new Map<
      string,
      {
        sectionId: string;
        floorId: string | null;
        floorName: string;
        sectionName: string;
        areaSqFt: number;
        isCommon: boolean;
        entries: MoneyOutEntry[];
      }
    >();

    for (const e of projectFilteredOut) {
      const sec = sectionMap.get(e.section_id);
      const fl = e.floor_id ? floorById.get(e.floor_id) : undefined;
      const fKey = fl?.id ?? `common::${e.section_id}`;
      const existing = filteredByFloorKey.get(fKey) ?? {
        sectionId: e.section_id,
        floorId: fl?.id ?? null,
        floorName: fl?.name ?? 'Common',
        sectionName: sec?.name ?? 'Main Building',
        areaSqFt: fl && !fl.is_common ? Number(fl.area_sqft || 0) : 0,
        isCommon: fl ? fl.is_common : true,
        entries: [],
      };
      existing.entries.push(e);
      filteredByFloorKey.set(fKey, existing);
    }

    const floorNodes: FloorReportNode[] = Array.from(filteredByFloorKey.entries())
      .map(([floorKey, group]) => {
        const floorAllSpent = allFloorSpentById.get(floorKey) ?? 0;
        const floorFilteredSpent = group.entries.reduce((s, e) => s + Number(e.amount || 0), 0);

        const byWorkType = new Map<string, MoneyOutEntry[]>();
        for (const e of group.entries) {
          const wtLabel = e.work_type?.trim() || 'General';
          const list = byWorkType.get(wtLabel) ?? [];
          list.push(e);
          byWorkType.set(wtLabel, list);
        }

        const workTypes: WorkTypeReportNode[] = Array.from(byWorkType.entries())
          .map(([workType, wtEntries]) => {
            const wtTotal = wtEntries.reduce((s, e) => s + Number(e.amount || 0), 0);
            const labourAmount = wtEntries
              .filter((e) => e.category === 'Labour')
              .reduce((s, e) => s + Number(e.amount || 0), 0);
            const materialAmount = wtEntries
              .filter((e) => e.category === 'Material')
              .reduce((s, e) => s + Number(e.amount || 0), 0);

            const catTotals = new Map<string, number>();
            for (const e of wtEntries) {
              catTotals.set(e.category, (catTotals.get(e.category) ?? 0) + Number(e.amount || 0));
            }
            const categories: CategoryReportRow[] = EXPENSE_CATEGORIES.map((category) => {
              const amount = catTotals.get(category) ?? 0;
              return {
                category,
                amount,
                pctOfProject: safePct(amount, allProjectSpent),
                pctOfFloor: safePct(amount, floorAllSpent),
                costPerSqFt: group.isCommon ? null : safeCostPerSqFt(amount, group.areaSqFt),
              };
            }).filter((c) => c.amount > 0);

            return {
              workType,
              labourAmount,
              materialAmount,
              totalAmount: wtTotal,
              pctOfProject: safePct(wtTotal, allProjectSpent),
              pctOfFloor: safePct(wtTotal, floorAllSpent),
              costPerSqFt: group.isCommon ? null : safeCostPerSqFt(wtTotal, group.areaSqFt),
              categories,
            };
          })
          .sort((a, b) => b.totalAmount - a.totalAmount);

        return {
          floorKey,
          floorName: group.floorName,
          sectionName: group.sectionName,
          floorIds: group.floorId ? [group.floorId] : [],
          areaSqFt: group.areaSqFt,
          isCommon: group.isCommon,
          filteredSpent: floorFilteredSpent,
          allSpent: floorAllSpent,
          pctOfProject: safePct(floorFilteredSpent, allProjectSpent),
          costPerSqFt: group.isCommon ? null : safeCostPerSqFt(floorFilteredSpent, group.areaSqFt),
          allCostPerSqFt: group.isCommon ? null : safeCostPerSqFt(floorAllSpent, group.areaSqFt),
          workTypes,
        };
      })
      .sort((a, b) => {
        if (a.isCommon !== b.isCommon) return a.isCommon ? 1 : -1;
        return a.sectionName.localeCompare(b.sectionName) || a.floorName.localeCompare(b.floorName);
      });

    return {
      project,
      allProjectSpent,
      filteredProjectSpent,
      filteredEntryCount: projectFilteredOut.length,
      totalSqFt: project.totalSqFt,
      overallCostPerSqFt: safeCostPerSqFt(allProjectSpent, project.totalSqFt),
      floors: floorNodes,
    };
  });
}

/** Generate a clean UUID (with fallback for older browsers). */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Resize & compress a bill photo client-side so it uploads fast & saves free storage. */
export async function compressBillPhoto(file: File, maxDimension = 1280, quality = 0.72): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = objectUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
    );
    return blob ?? file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Trigger a browser file download cleanly. */
export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Format timestamp for safe backup filenames: YYYY-MM-DD_HH-mm */
export function formatFilenameTimestamp(date: Date = new Date()): string {
  const ymd = getDateKeyIST(date);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(':', '-');
  return `${ymd}_${time}`;
}
