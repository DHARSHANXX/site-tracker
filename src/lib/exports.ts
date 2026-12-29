import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ExpenseTotalsSummary,
  HierarchicalProjectReport,
  MoneyInEntry,
  MoneyOutEntry,
  ReportFilterState,
} from '../types';
import { formatDateDDMMYYYY, formatFilenameTimestamp, formatINR } from './format';

/** Build human-readable summary of active filters for Excel & PDF headers. */
export function describeActiveFilters(
  filters: ReportFilterState,
  projectNameById: Map<string, string>
): string {
  const parts: string[] = [];
  if (filters.projectId !== 'all') {
    parts.push(`Project: ${projectNameById.get(filters.projectId) ?? filters.projectId}`);
  }
  if (filters.floorName !== 'all') parts.push(`Floor: ${filters.floorName}`);
  if (filters.workType !== 'all') parts.push(`Work Type: ${filters.workType}`);
  if (filters.category !== 'all') parts.push(`Category: ${filters.category}`);
  if (filters.dateFrom) parts.push(`From: ${formatDateDDMMYYYY(filters.dateFrom)}`);
  if (filters.dateTo) parts.push(`To: ${formatDateDDMMYYYY(filters.dateTo)}`);
  return parts.length > 0 ? parts.join(' | ') : 'All entries (no filters)';
}

/** Download filtered Excel (.xlsx) report (NO stages / Work Done %) with clean Totals Summary sheet. */
export function downloadExcelReport(options: {
  reports: HierarchicalProjectReport[];
  totalsSummary: ExpenseTotalsSummary;
  filteredMoneyOut: MoneyOutEntry[];
  moneyIn: MoneyInEntry[];
  filters: ReportFilterState;
  projectNameById: Map<string, string>;
  sectionNameById: Map<string, string>;
  floorNameById: Map<string, string>;
}): string {
  const {
    reports,
    totalsSummary,
    filteredMoneyOut,
    moneyIn,
    filters,
    projectNameById,
    sectionNameById,
    floorNameById,
  } = options;
  const wb = XLSX.utils.book_new();
  const filterSummary = describeActiveFilters(filters, projectNameById);

  // Sheet 1: Totals Summary (Filtered Total, Project/All Projects Total, % of Agreed, Category breakdown)
  const totalsRows: Array<Record<string, string | number>> = [];
  if (totalsSummary.isFiltered) {
    totalsRows.push({
      Metric: `Filtered Total (${totalsSummary.filteredCount} entries)`,
      'Amount (INR)': totalsSummary.filteredAmount,
      '% of Total Spent': `${totalsSummary.filteredPctOfTotalSpent}%`,
      '% of Agreed Amount':
        totalsSummary.filteredPctOfAgreed === null
          ? 'Set agreed amount'
          : `${totalsSummary.filteredPctOfAgreed}%`,
    });
  }
  totalsRows.push({
    Metric: `${totalsSummary.scopeLabel} (${totalsSummary.totalCountAll} entries)`,
    'Amount (INR)': totalsSummary.totalSpentAll,
    '% of Total Spent': '100%',
    '% of Agreed Amount':
      totalsSummary.totalPctOfAgreed === null
        ? 'Set agreed amount'
        : `${totalsSummary.totalPctOfAgreed}%`,
  });
  totalsRows.push({
    Metric: 'Agreed Amount',
    'Amount (INR)': totalsSummary.agreedAmount,
    '% of Total Spent': '—',
    '% of Agreed Amount': totalsSummary.agreedAmount > 0 ? '100%' : 'Set agreed amount',
  });
  for (const c of totalsSummary.categories) {
    totalsRows.push({
      Metric: `Category: ${c.category}${totalsSummary.isFiltered ? ' (Filtered)' : ''}`,
      'Amount (INR)': c.amount,
      '% of Total Spent': `${c.pct}%`,
      '% of Agreed Amount': '—',
    });
  }
  totalsRows.push({
    Metric: 'Active Filters',
    'Amount (INR)': filterSummary,
    '% of Total Spent': '',
    '% of Agreed Amount': '',
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(totalsRows), 'Totals Summary');

  // Sheet 2: Project Summary
  const projectRows = reports.map((r) => ({
    Project: r.project.name,
    Client: r.project.client_name,
    Status: r.project.status === 'completed' ? 'Completed' : 'Ongoing',
    'Total Built-up Sq Ft': r.totalSqFt || 'Set floor sq ft',
    'All Project Spent incl. Common (INR)': r.allProjectSpent,
    'Overall Cost/Sq Ft incl. Common (INR)':
      r.overallCostPerSqFt === null ? 'Set floor sq ft' : r.overallCostPerSqFt,
    'Filtered Total Spent (INR)': r.filteredProjectSpent,
    'Filtered Entries': r.filteredEntryCount,
    'Agreed Amount (INR)': r.project.agreed_amount,
    'Received (INR)': r.project.received,
    'Pending (INR)': r.project.pending,
    'Balance in Hand (INR)': r.project.balance,
    'Budget Used (%)': r.project.budgetUsedPct === null ? 'Set agreed amount' : `${r.project.budgetUsedPct}%`,
    'Active Filters': filterSummary,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(projectRows.length ? projectRows : [{ Info: 'No matching projects' }]),
    'Project Summary'
  );

  // Sheet 3: Floor > Work Type > Category Hierarchy (no stages)
  const hierarchyRows: Array<Record<string, string | number>> = [];
  for (const rep of reports) {
    for (const fl of rep.floors) {
      const flSqFtText = fl.isCommon ? 'Common (Shared)' : fl.areaSqFt > 0 ? fl.areaSqFt : 'Set sq ft';
      const flCostSqFt = fl.isCommon ? 'Shared' : fl.costPerSqFt === null ? 'Set sq ft' : fl.costPerSqFt;

      hierarchyRows.push({
        Project: rep.project.name,
        Section: fl.sectionName,
        Level: 'FLOOR',
        Floor: fl.floorName,
        'Sq Ft': flSqFtText,
        'Work Type': '—',
        Category: 'ALL',
        'Labour (INR)': '',
        'Material (INR)': '',
        'Amount (INR)': fl.filteredSpent,
        'All Floor Spent (INR)': fl.allSpent,
        '% of All Project Spent': `${fl.pctOfProject}%`,
        '% of All Floor Spent':
          fl.allSpent > 0 ? `${Math.round((fl.filteredSpent / fl.allSpent) * 1000) / 10}%` : '0%',
        'Cost / Sq Ft (INR)': flCostSqFt,
      });

      for (const wt of fl.workTypes) {
        hierarchyRows.push({
          Project: rep.project.name,
          Section: fl.sectionName,
          Level: '  WORK TYPE',
          Floor: fl.floorName,
          'Sq Ft': flSqFtText,
          'Work Type': wt.workType,
          Category: 'TOTAL',
          'Labour (INR)': wt.labourAmount,
          'Material (INR)': wt.materialAmount,
          'Amount (INR)': wt.totalAmount,
          'All Floor Spent (INR)': fl.allSpent,
          '% of All Project Spent': `${wt.pctOfProject}%`,
          '% of All Floor Spent': `${wt.pctOfFloor}%`,
          'Cost / Sq Ft (INR)': fl.isCommon ? 'Shared' : wt.costPerSqFt === null ? 'Set sq ft' : wt.costPerSqFt,
        });

        for (const cat of wt.categories) {
          hierarchyRows.push({
            Project: rep.project.name,
            Section: fl.sectionName,
            Level: '    CATEGORY',
            Floor: fl.floorName,
            'Sq Ft': flSqFtText,
            'Work Type': wt.workType,
            Category: cat.category,
            'Labour (INR)': cat.category === 'Labour' ? cat.amount : '',
            'Material (INR)': cat.category === 'Material' ? cat.amount : '',
            'Amount (INR)': cat.amount,
            'All Floor Spent (INR)': fl.allSpent,
            '% of All Project Spent': `${cat.pctOfProject}%`,
            '% of All Floor Spent': `${cat.pctOfFloor}%`,
            'Cost / Sq Ft (INR)': fl.isCommon ? 'Shared' : cat.costPerSqFt === null ? 'Set sq ft' : cat.costPerSqFt,
          });
        }
      }
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(hierarchyRows.length ? hierarchyRows : [{ Info: 'No matching expenses' }]),
    'Floor-Work-Category'
  );

  // Sheet 4: Filtered Expenses
  const expRows = filteredMoneyOut.map((row) => ({
    Date: formatDateDDMMYYYY(row.date),
    Project: projectNameById.get(row.project_id) ?? 'Unknown',
    Section: sectionNameById.get(row.section_id) ?? 'Main Building',
    Floor: row.floor_id ? floorNameById.get(row.floor_id) ?? 'Common' : 'Common',
    Category: row.category,
    'Work Type': row.work_type || 'General',
    Description: row.description,
    'Amount (INR)': row.amount,
    'Paid To': row.paid_to,
    'Payment Mode': row.payment_mode,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(expRows.length ? expRows : [{ Info: 'No matching expenses' }]),
    'Filtered Expenses'
  );

  // Sheet 5: Money In
  const targetProjectIds = new Set(reports.map((r) => r.project.id));
  const inRows = moneyIn
    .filter((m) => targetProjectIds.has(m.project_id))
    .map((row) => ({
      Date: formatDateDDMMYYYY(row.date),
      Project: projectNameById.get(row.project_id) ?? 'Unknown',
      'Amount Received (INR)': row.amount,
      'Payment Mode': row.payment_mode,
      Note: row.note,
    }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(inRows.length ? inRows : [{ Info: 'No payments' }]),
    'Money In'
  );

  const filename = `site-tracker-report-${formatFilenameTimestamp()}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

function formatPdfRs(amount: number): string {
  const formatted = formatINR(amount).replace(/₹/g, '').trim();
  return formatted.startsWith('-') ? `-Rs. ${formatted.slice(1)}` : `Rs. ${formatted}`;
}

function pdfCatLabel(cat: string): string {
  return cat.startsWith('Miscellaneous') ? 'Miscellaneous (Other)' : cat;
}

/** Download filtered PDF report (NO stages / Work Done %) with Totals Summary table. */
export function downloadPdfReport(options: {
  reports: HierarchicalProjectReport[];
  totalsSummary: ExpenseTotalsSummary;
  filters: ReportFilterState;
  projectNameById: Map<string, string>;
  companyTitle?: string;
}): string {
  const { reports, totalsSummary, filters, projectNameById, companyTitle = 'Site Tracker' } = options;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const todayStr = formatDateDDMMYYYY(new Date().toISOString());
  const filterText = describeActiveFilters(filters, projectNameById);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 27, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`${companyTitle} — Detailed Floor / Work Type / Category Report`, 14, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(251, 191, 36);
  doc.text(`Generated: ${todayStr}  |  Filters: ${filterText}`, 14, 17.5);
  doc.setTextColor(203, 213, 225);
  doc.text('"% of Project" and "% of Floor" are always calculated from ALL spending, not only filtered entries.', 14, 23);

  let cursorY = 33;

  for (const rep of reports) {
    if (cursorY > 155) {
      doc.addPage();
      cursorY = 16;
    }

    const overallSqFtTxt =
      rep.overallCostPerSqFt === null ? 'Set floor sq ft' : `${formatPdfRs(rep.overallCostPerSqFt)}/sq ft`;
    const budTxt = rep.project.budgetUsedPct === null ? 'Set agreed amt' : `${rep.project.budgetUsedPct}%`;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, cursorY, 269, 17, 2, 2, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`${rep.project.name} (${rep.project.client_name || '—'})`, 18, cursorY + 7);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Area: ${rep.totalSqFt > 0 ? `${rep.totalSqFt} sq ft` : 'Set sq ft'}  |  Overall Cost/sq ft (incl. Common): ${overallSqFtTxt}  |  Budget Used: ${budTxt}`,
      18,
      cursorY + 13
    );

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Filtered: ${formatPdfRs(rep.filteredProjectSpent)} (${rep.filteredEntryCount})  |  All Project Spent: ${formatPdfRs(rep.allProjectSpent)}`,
      279,
      cursorY + 10,
      { align: 'right' }
    );
    cursorY += 20;

    const bodyRows: Array<Array<string>> = [];
    for (const fl of rep.floors) {
      const flSqFtTxt = fl.isCommon ? 'Shared' : fl.areaSqFt > 0 ? `${fl.areaSqFt} sq ft` : 'Set sq ft';
      const flCostTxt = fl.isCommon ? 'Shared' : fl.costPerSqFt === null ? 'Set sq ft' : formatPdfRs(fl.costPerSqFt);

      bodyRows.push([
        `${fl.floorName} (${fl.sectionName})`,
        flSqFtTxt,
        'FLOOR TOTAL',
        '—',
        '—',
        formatPdfRs(fl.filteredSpent),
        `${fl.pctOfProject}%`,
        fl.allSpent > 0 ? `${Math.round((fl.filteredSpent / fl.allSpent) * 1000) / 10}%` : '0%',
        flCostTxt,
      ]);

      for (const wt of fl.workTypes) {
        bodyRows.push([
          `  > ${wt.workType}`,
          '—',
          formatPdfRs(wt.labourAmount),
          formatPdfRs(wt.materialAmount),
          'WORK TOTAL',
          formatPdfRs(wt.totalAmount),
          `${wt.pctOfProject}%`,
          `${wt.pctOfFloor}%`,
          fl.isCommon ? 'Shared' : wt.costPerSqFt === null ? 'Set sq ft' : formatPdfRs(wt.costPerSqFt),
        ]);

        for (const cat of wt.categories) {
          bodyRows.push([
            `      • ${pdfCatLabel(cat.category)}`,
            '—',
            '—',
            '—',
            pdfCatLabel(cat.category),
            formatPdfRs(cat.amount),
            `${cat.pctOfProject}%`,
            `${cat.pctOfFloor}%`,
            fl.isCommon ? 'Shared' : cat.costPerSqFt === null ? 'Set sq ft' : formatPdfRs(cat.costPerSqFt),
          ]);
        }
      }
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: 14, right: 14 },
      head: [[
        'Floor / Work Type / Category',
        'Sq Ft',
        'Labour',
        'Material',
        'Type',
        'Amount',
        '% of All Proj',
        '% of All Floor',
        'Cost/Sq Ft',
      ]],
      body: bodyRows.length ? bodyRows : [['No expenses match the selected filters.', '', '', '', '', '', '', '', '']],
      styles: { fontSize: 7.2, cellPadding: 2, valign: 'middle' },
      headStyles: { fillColor: [217, 119, 6], textColor: [255, 255, 255], fontStyle: 'bold' },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.raw && Array.isArray(data.row.raw)) {
          const typeCol = String(data.row.raw[4] ?? '');
          if (String(data.row.raw[2] ?? '') === 'FLOOR TOTAL') {
            data.cell.styles.fillColor = [226, 232, 240];
            data.cell.styles.fontStyle = 'bold';
          } else if (typeCol === 'WORK TOTAL') {
            data.cell.styles.fillColor = [254, 243, 199];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
      columnStyles: {
        0: { cellWidth: 68 },
        1: { halign: 'center', cellWidth: 20 },
        2: { halign: 'right', cellWidth: 26 },
        3: { halign: 'right', cellWidth: 26 },
        4: { halign: 'center', cellWidth: 28 },
        5: { halign: 'right', cellWidth: 28 },
        6: { halign: 'center', cellWidth: 23 },
        7: { halign: 'center', cellWidth: 23 },
        8: { halign: 'right', cellWidth: 27 },
      },
    });

    cursorY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 30) + 8;
  }

  // Totals Summary Table at bottom of PDF
  if (cursorY > 140) {
    doc.addPage();
    cursorY = 16;
  }

  const summaryBody: Array<Array<string>> = [];
  if (totalsSummary.isFiltered) {
    summaryBody.push([
      `Filtered Total (${totalsSummary.filteredCount} entries)`,
      formatPdfRs(totalsSummary.filteredAmount),
      `${totalsSummary.filteredPctOfTotalSpent}%`,
      totalsSummary.filteredPctOfAgreed === null ? 'Set agreed amt' : `${totalsSummary.filteredPctOfAgreed}%`,
    ]);
  }
  summaryBody.push([
    `${totalsSummary.scopeLabel} (${totalsSummary.totalCountAll} entries)`,
    formatPdfRs(totalsSummary.totalSpentAll),
    '100%',
    totalsSummary.totalPctOfAgreed === null ? 'Set agreed amt' : `${totalsSummary.totalPctOfAgreed}%`,
  ]);
  for (const c of totalsSummary.categories) {
    summaryBody.push([
      `  ${pdfCatLabel(c.category)}${totalsSummary.isFiltered ? ' (Filtered)' : ''}`,
      formatPdfRs(c.amount),
      `${c.pct}%`,
      '—',
    ]);
  }

  autoTable(doc, {
    startY: cursorY,
    margin: { left: 14, right: 14 },
    head: [['Totals Summary', 'Amount', '% of Total Spent', '% of Agreed']],
    body: summaryBody,
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'center' },
      3: { halign: 'center' },
    },
  });

  const filename = `site-tracker-detailed-report-${formatFilenameTimestamp()}.pdf`;
  doc.save(filename);
  return filename;
}
