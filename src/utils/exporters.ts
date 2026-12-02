import XLSXStyle from 'xlsx-js-style';
import { MonthColumn, OutputTableRow } from '../types/sales';
import { computeRoundedUpMonthlyAvg } from './excelParser';

function sanitizeFileBase(name: string): string {
  return name.replace(/\.(xlsx|xls|csv)$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
}

interface PriorityExportColors {
  fillHex: string; // without '#'
  borderHex: string; // without '#'
}

function getPriorityExportColors(
  priority: string,
  colorCodeEnabled: boolean
): PriorityExportColors {
  if (!colorCodeEnabled) {
    return { fillHex: 'FFFFFF', borderHex: 'E2E8F0' };
  }
  const p = priority.trim();
  if (p === '1') {
    return { fillHex: 'DCFCE7', borderHex: '86EFAC' };
  }
  if (p === '2') {
    return { fillHex: 'FEF08A', borderHex: 'EAB308' };
  }
  if (p === '3') {
    return { fillHex: 'FEE2E2', borderHex: 'FCA5A5' };
  }
  return { fillHex: 'FFFFFF', borderHex: 'E2E8F0' };
}

/**
 * Exact output format:
 * A: Customer Name
 * B: Consignee Name
 * C: Port (input Column M)
 * D: Priority
 * E: Barcode
 * F: Product Full Name (Col G + Col H)
 * G: Last Price Offered (most recent from input Col J)
 * H: Currency (from input Col L)
 * I: Date Offered (DD/MM/YYYY from input Col B of last price offered)
 * J+: Filtered Month columns (sum of Col I)
 * Last: Monthly Average Ordered (rounded up to nearest 1)
 */
export function buildOutputMatrix(
  selectedMonths: MonthColumn[],
  rows: OutputTableRow[]
): (string | number)[][] {
  const monthKeys = selectedMonths.map((m) => m.key);

  const headers: (string | number)[] = [
    'Customer Name',
    'Consignee Name',
    'Port',
    'Priority',
    'Barcode',
    'Product Full Name',
    'Last Price Offered',
    'Currency',
    'Date Offered',
    ...selectedMonths.map((m) => m.label),
    'Monthly Average Ordered',
  ];

  const dataRows: (string | number)[][] = rows.map((row) => {
    const avg = computeRoundedUpMonthlyAvg(row.monthlyQty, monthKeys);
    return [
      row.customerName,
      row.consigneeName,
      row.port,
      row.priority !== ''
        ? Number.isNaN(Number(row.priority))
          ? row.priority
          : Number(row.priority)
        : '',
      row.barcode,
      row.productFullName,
      row.lastUnitPrice !== null ? row.lastUnitPrice : '',
      row.currency,
      row.dateOffered,
      ...selectedMonths.map((m) => {
        const q = row.monthlyQty[m.key] ?? 0;
        return q > 0 ? q : '';
      }),
      avg > 0 ? avg : '',
    ];
  });

  return [headers, ...dataRows];
}

function getColumnAlignment(colIdx: number): 'left' | 'center' | 'right' {
  if (colIdx === 7) return 'center'; // Currency
  if (colIdx === 3 || colIdx === 4 || colIdx === 6 || colIdx >= 8) {
    return 'right'; // Priority, Barcode, Last Price Offered, Date Offered, Months, Monthly Avg
  }
  return 'left';
}

export function exportToExcelWorkbook(
  selectedMonths: MonthColumn[],
  rows: OutputTableRow[],
  sourceFileName: string,
  colorCodeEnabled = true
): void {
  const wb = XLSXStyle.utils.book_new();
  const matrix = buildOutputMatrix(selectedMonths, rows);
  const ws = XLSXStyle.utils.aoa_to_sheet(matrix);

  const totalCols = matrix[0]?.length ?? 0;
  const lastColIdx = totalCols - 1;

  // Style header row (row 0)
  for (let c = 0; c < totalCols; c++) {
    const addr = XLSXStyle.utils.encode_cell({ r: 0, c });
    if (!ws[addr]) {
      ws[addr] = { t: 's', v: '' };
    }
    const headerFill = c === lastColIdx ? '1E40AF' : '1D4ED8';
    (ws[addr] as Record<string, unknown>).s = {
      fill: { patternType: 'solid', fgColor: { rgb: headerFill } },
      font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
      alignment: {
        horizontal: getColumnAlignment(c),
        vertical: 'center',
      },
      border: {
        top: { style: 'thin', color: { rgb: '1E40AF' } },
        bottom: { style: 'thin', color: { rgb: '1E40AF' } },
        left: { style: 'thin', color: { rgb: '3B82F6' } },
        right: { style: 'thin', color: { rgb: '3B82F6' } },
      },
    };
  }

  // Style every data row (rows 1..N) including blank cells so row color is continuous
  for (let i = 0; i < rows.length; i++) {
    const r = i + 1;
    const row = rows[i];
    const { fillHex, borderHex } = getPriorityExportColors(
      row.priority,
      colorCodeEnabled
    );

    for (let c = 0; c < totalCols; c++) {
      const addr = XLSXStyle.utils.encode_cell({ r, c });
      if (!ws[addr]) {
        ws[addr] = { t: 's', v: '' };
      }
      const isAvgCol = c === lastColIdx;
      const cellStyle: Record<string, unknown> = {
        font: {
          name: 'Calibri',
          sz: 10,
          bold: isAvgCol,
          color: { rgb: '0F172A' },
        },
        alignment: {
          horizontal: getColumnAlignment(c),
          vertical: 'center',
        },
        border: {
          top: { style: 'thin', color: { rgb: borderHex } },
          bottom: { style: 'thin', color: { rgb: borderHex } },
          left: { style: 'thin', color: { rgb: borderHex } },
          right: { style: 'thin', color: { rgb: borderHex } },
        },
      };

      if (c === 6 && row.lastUnitPrice !== null) {
        cellStyle.numFmt = '#,##0.00';
      }

      if (colorCodeEnabled && fillHex !== 'FFFFFF') {
        cellStyle.fill = { patternType: 'solid', fgColor: { rgb: fillHex } };
      }

      (ws[addr] as Record<string, unknown>).s = cellStyle;
    }
  }

  ws['!cols'] = [
    { wch: 12 }, // A: Customer Name (-50%)
    { wch: 13 }, // B: Consignee Name (-50%)
    { wch: 16 }, // C: Port (input Column M)
    { wch: 9 }, // D: Priority (-10%)
    { wch: 14 }, // E: Barcode (+proportional)
    { wch: 74 }, // F: Product Full Name (+28)
    { wch: 16 }, // G: Last Price Offered
    { wch: 10 }, // H: Currency
    { wch: 14 }, // I: Date Offered
    ...selectedMonths.map(() => ({ wch: 15 })),
    { wch: 22 }, // Last: Monthly Average Ordered
  ];
  XLSXStyle.utils.book_append_sheet(wb, ws, 'Monthly Qty Analysis');

  const base = sanitizeFileBase(sourceFileName || 'Sales_Report');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSXStyle.writeFile(wb, `${base}_Monthly_Analysis_${stamp}.xlsx`);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportToCsv(
  selectedMonths: MonthColumn[],
  rows: OutputTableRow[],
  sourceFileName: string
): void {
  const matrix = buildOutputMatrix(selectedMonths, rows);
  const csvContent = matrix.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const base = sanitizeFileBase(sourceFileName || 'Sales_Report');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${base}_Monthly_Analysis_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(val: string | number): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStyledHtmlTable(
  matrix: (string | number)[][],
  rows: OutputTableRow[],
  colorCodeEnabled: boolean
): string {
  const headers = matrix[0] ?? [];
  const lastColIdx = headers.length - 1;

  const headerCells = headers
    .map((h, c) => {
      const bg = c === lastColIdx ? '#1E40AF' : '#1D4ED8';
      const align = getColumnAlignment(c);
      return `<th style="background-color:${bg};color:#FFFFFF;font-weight:bold;text-align:${align};border:1px solid #3B82F6;padding:4px 8px;">${escapeHtml(h)}</th>`;
    })
    .join('');

  const bodyRows = rows
    .map((row, idx) => {
      const cells = matrix[idx + 1] ?? [];
      const { fillHex, borderHex } = getPriorityExportColors(
        row.priority,
        colorCodeEnabled
      );
      const bgStyle =
        colorCodeEnabled && fillHex !== 'FFFFFF'
          ? `background-color:#${fillHex};`
          : '';
      const tds = cells
        .map((cell, c) => {
          const align = getColumnAlignment(c);
          const weight = c === lastColIdx ? 'font-weight:bold;' : '';
          const display =
            c === 6 && typeof cell === 'number'
              ? cell.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 4,
                })
              : cell;
          return `<td style="${bgStyle}color:#0F172A;${weight}text-align:${align};border:1px solid #${borderHex};padding:4px 8px;">${escapeHtml(display)}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  return `<table style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt;"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
}

export async function copyTsvForSheets(
  selectedMonths: MonthColumn[],
  rows: OutputTableRow[],
  colorCodeEnabled = true
): Promise<void> {
  const matrix = buildOutputMatrix(selectedMonths, rows);
  const tsvContent = matrix
    .map((row) =>
      row
        .map((cell) => String(cell).replace(/\t/g, ' ').replace(/\r?\n/g, ' '))
        .join('\t')
    )
    .join('\n');

  if (
    colorCodeEnabled &&
    typeof ClipboardItem !== 'undefined' &&
    navigator.clipboard &&
    navigator.clipboard.write
  ) {
    try {
      const htmlContent = buildStyledHtmlTable(matrix, rows, true);
      const item = new ClipboardItem({
        'text/html': new Blob([htmlContent], { type: 'text/html' }),
        'text/plain': new Blob([tsvContent], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return;
    } catch {
      // Fallback to plain TSV below if browser restricts rich clipboard write
    }
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(tsvContent);
  } else {
    const textarea = document.createElement('textarea');
    textarea.value = tsvContent;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}
