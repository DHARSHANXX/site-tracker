import { describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import {
  computeBudgetUsedPct,
  computeExpenseTotalsSummary,
  computeHierarchicalProjectReports,
  computeProjectSummaries,
  filterMoneyOutForReport,
  formatDateDDMMYYYY,
  formatINR,
  getBackupStatus,
} from '../src/lib/format';
import { detectFloorAndWorkType } from '../src/lib/autoDetect';
import { buildBackupZip, parseBackupZip, runSafeRestore } from '../src/lib/backup';
import { describeActiveFilters } from '../src/lib/exports';
import {
  EXPENSE_CATEGORIES,
  STARTER_WORK_TYPES,
  type MoneyInEntry,
  type MoneyOutEntry,
  type Project,
  type ProjectSection,
  type ReportFilterState,
  type SectionFloor,
} from '../src/types';

const floors: SectionFloor[] = [
  { id: 'fl-gf', section_id: 's1', name: 'Ground', area_sqft: 1000, is_common: false, sort_order: 0, created_at: '', updated_at: '' },
  { id: 'fl-ff', section_id: 's1', name: 'First', area_sqft: 750, is_common: false, sort_order: 1, created_at: '', updated_at: '' },
  { id: 'fl-cm', section_id: 's1', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: '', updated_at: '' },
  { id: 'fl-s2-cm', section_id: 's2', name: 'Common', area_sqft: 0, is_common: true, sort_order: 999, created_at: '', updated_at: '' },
];

describe('Categories, Formatting & Budget Used %', () => {
  it('includes all 6 categories including Miscellaneous (இதர)', () => {
    expect(EXPENSE_CATEGORIES).toEqual([
      'Labour',
      'Material',
      'Transport',
      'Food',
      'Site Expenses',
      'Miscellaneous (இதர)',
    ]);
  });

  it('formats Indian Rupees & DD-MM-YYYY dates', () => {
    expect(formatINR(125000)).toBe('₹1,25,000');
    expect(formatINR(-50000)).toBe('-₹50,000');
    expect(formatDateDDMMYYYY('2026-12-24')).toBe('24-12-2026');
  });

  it('computes Budget Used % and returns null when agreed amount is missing', () => {
    expect(computeBudgetUsedPct(50000, 0)).toBeNull();
    expect(computeBudgetUsedPct(550000, 500000)).toBe(110);
  });
});

describe('Smart Auto-Detect (Never guesses missing floor)', () => {
  it('detects "GF brickwork" and "FF tile" and never guesses missing floor', () => {
    expect(detectFloorAndWorkType('GF brickwork 2000 bricks', floors.slice(0, 3), STARTER_WORK_TYPES)).toMatchObject({
      floorId: 'fl-gf',
      workType: 'Brickwork',
    });
    expect(detectFloorAndWorkType('FF tile adhesive', floors.slice(0, 3), STARTER_WORK_TYPES)).toMatchObject({
      floorId: 'fl-ff',
      workType: 'Tile',
    });
    expect(detectFloorAndWorkType('brickwork cement bags', floors.slice(0, 3), STARTER_WORK_TYPES)).toMatchObject({
      floorId: null,
      workType: 'Brickwork',
    });
  });
});

describe('Totals Summary Card & Unfiltered Denominators', () => {
  const projects: Project[] = [
    { id: 'p1', name: 'Senthil Residence', client_name: 'Senthil', status: 'ongoing', created_at: '2026-11-01', updated_at: '2026-11-01' },
  ];
  const sections: ProjectSection[] = [
    { id: 's1', project_id: 'p1', name: 'Main Building', agreed_amount: 1000000, sort_order: 0, created_at: '2026-11-01', updated_at: '2026-11-01' },
    { id: 's2', project_id: 'p1', name: 'Compound Wall', agreed_amount: 500000, sort_order: 1, created_at: '2026-11-02', updated_at: '2026-11-02' },
  ];
  const moneyIn: MoneyInEntry[] = [
    { id: 'mi1', date: '2026-12-01', project_id: 'p1', amount: 1000000, payment_mode: 'Bank Transfer', note: '', created_by: 'u1', created_at: '' },
  ];
  // ALL project spent = 1,85,000 (s1 Labour) + 4,20,000 (s1 Material) + 3,95,000 (s2 Material) = 10,00,000
  // Agreed total (both sections) = 15,00,000
  const allMoneyOut: MoneyOutEntry[] = [
    { id: 'e1', date: '2026-12-01', project_id: 'p1', section_id: 's1', floor_id: 'fl-gf', category: 'Labour', work_type: 'Footing', description: 'GF footing crew', amount: 185000, paid_to: 'Crew', payment_mode: 'Cheque', bill_photo_path: null, created_by: 'u1', created_at: '', updated_at: '' },
    { id: 'e2', date: '2026-12-02', project_id: 'p1', section_id: 's1', floor_id: 'fl-gf', category: 'Material', work_type: 'Footing', description: 'GF footing steel', amount: 420000, paid_to: 'Apex', payment_mode: 'Bank Transfer', bill_photo_path: null, created_by: 'u1', created_at: '', updated_at: '' },
    { id: 'e3', date: '2026-12-03', project_id: 'p1', section_id: 's2', floor_id: 'fl-s2-cm', category: 'Material', work_type: 'Brickwork', description: 'Wall blocks', amount: 395000, paid_to: 'Quarry', payment_mode: 'Cash', bill_photo_path: null, created_by: 'u1', created_at: '', updated_at: '' },
  ];

  it('computes Filtered Total against ALL project spending (including other sections) & agreed amount', () => {
    // Filtered to Ground + Footing -> 1,85,000 + 4,20,000 = 6,05,000
    const filtered = [allMoneyOut[0], allMoneyOut[1]];
    const summary = computeExpenseTotalsSummary({
      filteredExpenses: filtered,
      allScopeExpenses: allMoneyOut,
      agreedAmount: 1500000,
      projectName: 'Senthil Residence',
      isFiltered: true,
    });

    expect(summary.scopeLabel).toBe('Senthil Residence Total Spent');
    expect(summary.filteredAmount).toBe(605000);
    expect(summary.totalSpentAll).toBe(1000000);
    // 6,05,000 / 10,00,000 = 60.5%
    expect(summary.filteredPctOfTotalSpent).toBe(60.5);
    // 6,05,000 / 15,00,000 = 40.3%
    expect(summary.filteredPctOfAgreed).toBe(40.3);
    // 10,00,000 / 15,00,000 = 66.7%
    expect(summary.totalPctOfAgreed).toBe(66.7);

    const lab = summary.categories.find((c) => c.category === 'Labour')!;
    const mat = summary.categories.find((c) => c.category === 'Material')!;
    expect(lab.amount).toBe(185000);
    expect(lab.pct).toBe(30.6);
    expect(mat.amount).toBe(420000);
    expect(mat.pct).toBe(69.4);
  });

  it('labels "All Projects Total" when no single project is selected', () => {
    const summary = computeExpenseTotalsSummary({
      filteredExpenses: allMoneyOut,
      allScopeExpenses: allMoneyOut,
      agreedAmount: 1500000,
      projectName: null,
      isFiltered: false,
    });
    expect(summary.scopeLabel).toBe('All Projects Total');
    expect(summary.isFiltered).toBe(false);
    expect(summary.totalSpentAll).toBe(1000000);
  });

  it('keeps overall cost/sq ft including Common & unfiltered report % denominators', () => {
    const summaries = computeProjectSummaries(projects, sections, floors, moneyIn, allMoneyOut);
    // totalSqFt = 1000 + 750 = 1750; totalSpent incl. s2 Common = 10,00,000 -> 571/sq ft
    expect(summaries[0].totalSqFt).toBe(1750);
    expect(summaries[0].overallCostPerSqFt).toBe(571);

    const filters: ReportFilterState = {
      projectId: 'p1',
      floorName: 'Ground',
      workType: 'Footing',
      category: 'Labour',
      dateFrom: '',
      dateTo: '',
    };
    const floorById = new Map(floors.map((f) => [f.id, f]));
    const filtered = filterMoneyOutForReport(allMoneyOut, filters, floorById);
    expect(describeActiveFilters(filters, new Map([['p1', 'Senthil Residence']]))).toContain('Floor: Ground');

    const [rep] = computeHierarchicalProjectReports(summaries, allMoneyOut, filtered, floors, 'p1');
    expect(rep.filteredProjectSpent).toBe(185000);
    expect(rep.allProjectSpent).toBe(1000000);
    expect(rep.floors[0].workTypes[0].pctOfProject).toBe(18.5);
    expect(rep.floors[0].workTypes[0].pctOfFloor).toBe(30.6);
  });
});

describe('Backup v4 (no stages) & full backward compatibility with v1/v2/v3 backups', () => {
  it('flags Never and >7 days ago as overdue', () => {
    const now = new Date('2026-12-24T06:00:00Z');
    expect(getBackupStatus(null, now).isOverdue).toBe(true);
    expect(getBackupStatus(new Date(now.getTime() - 8 * 86400000).toISOString(), now).isOverdue).toBe(true);
    expect(getBackupStatus(new Date(now.getTime() - 7 * 86400000).toISOString(), now).isOverdue).toBe(false);
  });

  it('round-trips v4 backup zip without stages', async () => {
    const built = await buildBackupZip(
      {
        last_backup_at: '2026-12-24T06:00:00Z',
        projects: [{ id: 'p1', name: 'Senthil Residence', client_name: 'Senthil', status: 'ongoing', created_at: '', updated_at: '' }],
        project_sections: [{ id: 's1', project_id: 'p1', name: 'Main Building', agreed_amount: 4000000, sort_order: 0, created_at: '', updated_at: '' }],
        section_floors: floors.slice(0, 3),
        work_types: [{ id: 'wt-x', name: 'Waterproofing', created_at: '' }],
        money_in: [],
        money_out: [{ id: 'o1', date: '2026-12-24', project_id: 'p1', section_id: 's1', floor_id: 'fl-gf', category: 'Food', work_type: 'Waterproofing', description: 'Tea', amount: 500, paid_to: 'Shop', payment_mode: 'Cash', bill_photo_path: 'u1/bill.jpg', created_by: 'u1', created_at: '', updated_at: '' }],
        app_users: [],
      },
      { 'u1/bill.jpg': new Blob(['img'], { type: 'image/jpeg' }) },
      '2026-12-24T06:00:00Z'
    );

    const parsed = await parseBackupZip(await built.blob.arrayBuffer());
    expect(parsed.migratedFromVersion).toBeNull();
    expect(parsed.payload.version).toBe(4);
    expect(parsed.counts.floors).toBe(3);
    expect(parsed.counts.money_out).toBe(1);
    expect(parsed.payload.money_out[0].category).toBe('Food');
  });

  it('safely restores older v3 backup zips containing section_stages without losing any expenses', async () => {
    const zip = new JSZip();
    zip.file(
      'data.json',
      JSON.stringify({
        app: 'site-tracker',
        version: 3,
        exported_at: '2026-12-20T00:00:00Z',
        projects: [{ id: 'p-v3', name: 'Senthil Old', client_name: 'Senthil', status: 'ongoing', created_at: '', updated_at: '' }],
        project_sections: [{ id: 's-v3', project_id: 'p-v3', name: 'Main Building', agreed_amount: 1000000, sort_order: 0, created_at: '', updated_at: '' }],
        section_floors: [{ id: 'f-v3', section_id: 's-v3', name: 'Ground', area_sqft: 1000, is_common: false, sort_order: 0, created_at: '', updated_at: '' }],
        section_stages: [{ id: 'st-v3', section_id: 's-v3', floor_id: 'f-v3', name: 'Brickwork', percent_complete: 80, is_current: true, sort_order: 0, created_at: '', updated_at: '' }],
        money_in: [],
        money_out: [{ id: 'mo-v3', date: '2026-12-19', project_id: 'p-v3', section_id: 's-v3', floor_id: 'f-v3', category: 'Labour', work_type: 'Brickwork', description: 'Masons', amount: 15000, paid_to: 'Crew', payment_mode: 'Cash', bill_photo_path: null, created_by: 'u1', created_at: '', updated_at: '' }],
      })
    );
    const parsed = await parseBackupZip(await zip.generateAsync({ type: 'arraybuffer' }));

    expect(parsed.migratedFromVersion).toBe(3);
    expect(parsed.payload.money_out).toHaveLength(1);
    expect(parsed.payload.money_out[0].amount).toBe(15000);
    // Common floor auto-ensured alongside existing Ground floor
    expect(parsed.payload.section_floors.some((f) => f.is_common)).toBe(true);
  });

  it('ALWAYS downloads safety backup before applying restore and aborts on failure', async () => {
    const order: string[] = [];
    await runSafeRestore({
      createCurrentBackup: async () => {
        order.push('safety');
        return { blob: new Blob(['safe']), filename: 'site-tracker-backup-2026-12-24_17-00.zip' };
      },
      downloadFn: () => order.push('download'),
      applyRestore: async () => {
        order.push('restore');
      },
    });
    expect(order).toEqual(['safety', 'download', 'restore']);

    const applyFail = vi.fn(async () => {});
    await expect(
      runSafeRestore({
        createCurrentBackup: async () => {
          throw new Error('Disk error');
        },
        downloadFn: vi.fn(),
        applyRestore: applyFail,
      })
    ).rejects.toThrow('Disk error');
    expect(applyFail).not.toHaveBeenCalled();
  });
});
