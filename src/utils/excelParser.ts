import * as XLSX from 'xlsx';
import {
  ContributingTransaction,
  MergedSourceInfo,
  MonthColumn,
  MonthlySplitResult,
  OutputTableRow,
  ParsedSalesDataset,
  ParsedSheetData,
  ParsedSheetRow,
  ProductMergeGroup,
  RawCellInfo,
  SkippedRowInfo,
} from '../types/sales';

/**
 * Fixed Excel input column indices (0-based):
 * A (0): Optional fallback date (only if Col B has zero dates across entire sheet)
 * B (1): Date of Transaction (format: DD/MM/YYYY)
 * D (3): Customer Name
 * E (4): Consignee Name
 * F (5): SKU Barcode
 * G (6): Product Name
 * H (7): SKU Packing
 * I (8): Qty ordered in that transaction
 * J (9): Unit price of the item
 * L (11): Currency
 * M (12): Destination / Port of the order
 */
const COL_A = 0;
const COL_B_DATE = 1;
const COL_D_CUSTOMER = 3;
const COL_E_CONSIGNEE = 4;
const COL_F_BARCODE = 5;
const COL_G_PRODUCT = 6;
const COL_H_PACKING = 7;
const COL_I_QTY = 8;
const COL_J_UNIT_PRICE = 9;
const COL_L_CURRENCY = 11;
const COL_M_DESTINATION = 12;

const MAX_RELEVANT_COL = 12;

function formatIsoToDDMMYYYY(iso: string | null): string {
  if (!iso) return '';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function extractSheetRows(sheet: XLSX.WorkSheet, date1904: boolean): ParsedSheetData {
  const ref = sheet['!ref'];
  if (!ref) {
    return { rows: [], date1904 };
  }

  const range = XLSX.utils.decode_range(ref);
  const rowMeta = sheet['!rows'] ?? [];
  const maxCol = Math.max(range.e.c, MAX_RELEVANT_COL);
  const rows: ParsedSheetRow[] = [];

  for (let r = range.s.r; r <= range.e.r; r++) {
    const cells: Array<RawCellInfo | null> = [];
    let hasAnyValue = false;

    for (let c = 0; c <= maxCol; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr] as XLSX.CellObject | undefined;
      if (!cell || (cell.v === undefined && cell.w === undefined)) {
        cells.push(null);
      } else {
        const strVal = cell.v !== undefined && cell.v !== null ? String(cell.v).trim() : '';
        if (strVal !== '') hasAnyValue = true;
        cells.push({
          v: cell.v,
          w: cell.w,
          t: cell.t,
          z: typeof cell.z === 'string' ? cell.z : undefined,
          f: cell.f,
        });
      }
    }

    if (hasAnyValue) {
      rows.push({
        excelRowNumber: r + 1,
        isHidden: Boolean(rowMeta[r]?.hidden),
        cells,
      });
    }
  }

  return { rows, date1904 };
}

export async function parseExcelFile(file: File): Promise<ParsedSalesDataset> {
  const buffer = await file.arrayBuffer();
  // raw: true prevents SheetJS from converting DD/MM/YYYY CSV strings using US MM/DD/YYYY locale!
  // cellNF + cellFormula preserve exact Excel number formats and formulas so we never confuse
  // numeric IDs with date serials or double-count SUM/SUBTOTAL rows.
  const workbook = XLSX.read(buffer, {
    type: 'array',
    raw: true,
    cellDates: false,
    cellNF: true,
    cellFormula: true,
  });

  if (!workbook.SheetNames.length) {
    throw new Error('The uploaded file does not contain any readable worksheets.');
  }

  const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
  const sheets: Record<string, ParsedSheetData> = {};

  for (const name of workbook.SheetNames) {
    sheets[name] = extractSheetRows(workbook.Sheets[name], date1904);
  }

  const activeSheet =
    workbook.SheetNames.find(
      (name) => buildMonthlySplitFromFixedColumns(sheets[name]).rows.length > 0
    ) ??
    workbook.SheetNames.find((name) => (sheets[name]?.rows.length ?? 0) > 1) ??
    workbook.SheetNames[0];

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    activeSheet,
    sheets,
    isSample: false,
  };
}

interface ParsedDateResult {
  year: number;
  month: number;
  day: number;
  iso: string;
  formatNote: string;
}

function isExcelDateNumberFormat(z?: string): boolean {
  if (!z) return false;
  const lower = z.toLowerCase();
  if (lower === 'general' || lower === '@' || lower === '0') return false;
  try {
    if (XLSX.SSF.is_date(z)) return true;
  } catch {
    // ignore malformed format codes
  }
  // Fallback check for custom date formats like dd/mm/yyyy
  return /[dmy]/.test(lower) && !/[#0]/.test(lower.replace(/[hms]/g, ''));
}

/**
 * Parses a date cell strictly favoring DD/MM/YYYY for text dates and exact
 * Excel serial conversion (with 1904 support) for date-typed numeric cells.
 */
export function parseDateCell(
  cell: RawCellInfo | null | undefined,
  date1904: boolean,
  allowUnformattedSerial = true
): ParsedDateResult | null {
  if (!cell || cell.v === null || cell.v === undefined || cell.v === '') return null;

  const value = cell.v;

  // 1. Native JS Date
  if (value instanceof Date && !isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = value.getMonth() + 1;
    const d = value.getDate();
    if (y >= 1990 && y <= 2100) {
      return {
        year: y,
        month: m,
        day: d,
        iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        formatNote: 'Date object',
      };
    }
  }

  // 2. Excel serial date number
  if (typeof value === 'number' && Number.isFinite(value)) {
    const hasDateFmt = isExcelDateNumberFormat(cell.z);
    // Only interpret an unformatted number as a serial date if it falls in a realistic
    // modern date range (2000-01-01 = 36526 to 2040-01-01 = 51136) and caller permits it.
    const looksLikeModernSerial = value >= 32000 && value <= 60000;
    if (hasDateFmt || (allowUnformattedSerial && looksLikeModernSerial)) {
      const parsed = XLSX.SSF.parse_date_code(value, { date1904 });
      if (parsed && parsed.y >= 1990 && parsed.y <= 2100 && parsed.m >= 1 && parsed.m <= 12) {
        return {
          year: parsed.y,
          month: parsed.m,
          day: parsed.d || 1,
          iso: `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d || 1).padStart(2, '0')}`,
          formatNote: hasDateFmt ? `Excel serial (${cell.z})` : 'Excel serial',
        };
      }
    }
    return null;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  // 3. Strict DD/MM/YYYY, DD-MM-YYYY, or DD.MM.YYYY (Day FIRST!)
  const dmyMatch = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:\s.*)?$/);
  if (dmyMatch) {
    let d = Number(dmyMatch[1]);
    let m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;

    let note = 'DD/MM/YYYY';
    // Only swap if month part > 12 (impossible month) while day part <= 12
    if (m > 12 && d <= 12) {
      const tmp = d;
      d = m;
      m = tmp;
      note = 'MM/DD/YYYY (auto-swapped)';
    }

    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        year: y,
        month: m,
        day: d,
        iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        formatNote: note,
      };
    }
  }

  // 4. ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?(?:[T\s].*)?$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = isoMatch[3] ? Number(isoMatch[3]) : 1;
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return {
        year: y,
        month: m,
        day: d,
        iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        formatNote: 'YYYY-MM-DD',
      };
    }
  }

  // 5. Text dates like "14 Oct 2025", "14-Aug-2026"
  const dayMonthYear = raw.match(/^(\d{1,2})[\s,-]+([a-zA-Z]{3,9})[\s,-]+(\d{2,4})$/);
  if (dayMonthYear) {
    const d = Number(dayMonthYear[1]);
    const m = MONTH_NAME_MAP[dayMonthYear[2].toLowerCase()];
    let y = Number(dayMonthYear[3]);
    if (y < 100) y += 2000;
    if (m && y >= 1990 && y <= 2100 && d >= 1 && d <= 31) {
      return {
        year: y,
        month: m,
        day: d,
        iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        formatNote: 'DD MMM YYYY',
      };
    }
  }

  // 6. Month Year strings like "August 2026", "Aug-26"
  const monthYear = raw.match(/^([a-zA-Z]{3,9})[\s,-]+(\d{2,4})$/);
  if (monthYear) {
    const m = MONTH_NAME_MAP[monthYear[1].toLowerCase()];
    let y = Number(monthYear[2]);
    if (y < 100) y += 2000;
    if (m && y >= 1990 && y <= 2100) {
      return {
        year: y,
        month: m,
        day: 1,
        iso: `${y}-${String(m).padStart(2, '0')}-01`,
        formatNote: 'Month Year',
      };
    }
  }

  return null;
}

export function parseNumericCell(cell: RawCellInfo | null | undefined): number | null {
  if (!cell || cell.v === null || cell.v === undefined || cell.v === '') return null;
  const value = cell.v;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = String(value).trim().replace(/[$,€£¥\s]/g, '').replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function cleanCellText(cell: RawCellInfo | null | undefined): string {
  if (!cell || cell.v === null || cell.v === undefined) return '';
  return String(cell.v).trim();
}

function isAggregateFormula(cell: RawCellInfo | null | undefined): boolean {
  if (!cell?.f) return false;
  const formula = cell.f.trim().toUpperCase();
  return /^(SUM|SUBTOTAL|AGGREGATE|SUMIF|SUMIFS)\s*\(/.test(formula);
}

/**
 * Computes Monthly Average Ordered rounded UP to the nearest 1
 * over active (ordered) months within the selected month columns.
 */
export function computeRoundedUpMonthlyAvg(
  monthlyQty: Record<string, number>,
  selectedMonthKeys: string[]
): number {
  let sum = 0;
  let activeMonths = 0;
  for (const key of selectedMonthKeys) {
    const q = monthlyQty[key] ?? 0;
    if (q > 0) {
      sum += q;
      activeMonths += 1;
    }
  }
  if (activeMonths === 0 || sum <= 0) return 0;
  return Math.ceil(sum / activeMonths);
}

export interface SuggestedPriorityResult {
  priority: '1' | '2' | '3';
  maxMonthsInSameYear: number;
  peakYear: number | null;
  countsByYear: Record<number, number>;
}

/**
 * Suggested priority based on active ordered months (monthlyQty > 0) of the SKU
 * within the SAME calendar year during the currently selected analysis months:
 * - 4 or more active months in the same year -> Priority 1
 * - 2 to 3 active months in the same year -> Priority 2
 * - 1 or fewer active months in the same year -> Priority 3
 */
export function computeSuggestedPriority(
  monthlyQty: Record<string, number>,
  selectedMonthKeys: string[]
): SuggestedPriorityResult {
  const countsMap = new Map<number, number>();

  for (const monthKey of selectedMonthKeys) {
    const qty = monthlyQty[monthKey] ?? 0;
    if (qty <= 0) continue;
    const year = Number(monthKey.slice(0, 4));
    if (!Number.isFinite(year)) continue;
    countsMap.set(year, (countsMap.get(year) ?? 0) + 1);
  }

  let maxMonthsInSameYear = 0;
  let peakYear: number | null = null;
  const countsByYear: Record<number, number> = {};

  for (const [year, count] of countsMap.entries()) {
    countsByYear[year] = count;
    if (
      count > maxMonthsInSameYear ||
      (count === maxMonthsInSameYear && (peakYear === null || year > peakYear))
    ) {
      maxMonthsInSameYear = count;
      peakYear = year;
    }
  }

  const priority: '1' | '2' | '3' =
    maxMonthsInSameYear >= 4 ? '1' : maxMonthsInSameYear >= 2 ? '2' : '3';

  return {
    priority,
    maxMonthsInSameYear,
    peakYear,
    countsByYear,
  };
}

/**
 * Applies user-defined product merge groups (e.g. updated packing / barcode replacements),
 * summing monthly quantities and combining contributing Excel transactions into a single row.
 */
export function applyProductMerges(
  baseRows: OutputTableRow[],
  mergeGroups: ProductMergeGroup[]
): OutputTableRow[] {
  if (mergeGroups.length === 0) return baseRows;

  const baseByKey = new Map<string, OutputTableRow>();
  for (const row of baseRows) {
    baseByKey.set(row.rowKey, row);
  }

  const consumedKeys = new Set<string>();
  const mergedRows: OutputTableRow[] = [];

  for (const group of mergeGroups) {
    const members: OutputTableRow[] = [];
    for (const key of group.sourceRowKeys) {
      if (consumedKeys.has(key)) continue;
      const found = baseByKey.get(key);
      if (found) members.push(found);
    }

    if (members.length < 2) continue;

    members.forEach((m) => consumedKeys.add(m.rowKey));

    const primary =
      members.find((m) => m.rowKey === group.primaryRowKey) ?? members[0];

    const combinedMonthlyQty: Record<string, number> = {};
    const combinedMonthlyTransactions: Record<string, ContributingTransaction[]> = {};

    for (const member of members) {
      for (const [monthKey, qty] of Object.entries(member.monthlyQty)) {
        combinedMonthlyQty[monthKey] = (combinedMonthlyQty[monthKey] ?? 0) + qty;
      }
      for (const [monthKey, txns] of Object.entries(member.monthlyTransactions)) {
        if (!combinedMonthlyTransactions[monthKey]) {
          combinedMonthlyTransactions[monthKey] = [];
        }
        combinedMonthlyTransactions[monthKey].push(...txns);
      }
    }

    for (const monthKey of Object.keys(combinedMonthlyTransactions)) {
      combinedMonthlyTransactions[monthKey].sort(
        (a, b) => a.excelRowNumber - b.excelRowNumber
      );
    }

    const mergedSources: MergedSourceInfo[] = members.map((m) => ({
      rowKey: m.rowKey,
      customerName: m.customerName,
      consigneeName: m.consigneeName,
      port: m.port,
      barcode: m.barcode,
      productFullName: m.productFullName,
    }));

    // Pick the most recent price offered across all merged members
    let latestPricedMember: OutputTableRow | null = null;
    for (const m of members) {
      if (m.lastUnitPrice === null) continue;
      if (
        !latestPricedMember ||
        (m.lastPriceDateISO ?? '') > (latestPricedMember.lastPriceDateISO ?? '') ||
        ((m.lastPriceDateISO ?? '') === (latestPricedMember.lastPriceDateISO ?? '') &&
          m.rowKey === primary.rowKey)
      ) {
        latestPricedMember = m;
      }
    }

    const resolvedCurrency =
      latestPricedMember?.currency ||
      primary.currency ||
      members.find((m) => Boolean(m.currency))?.currency ||
      '';
    const resolvedPriceDateISO = latestPricedMember?.lastPriceDateISO ?? null;

    mergedRows.push({
      rowKey: `merge:${group.id}`,
      customerName: primary.customerName,
      consigneeName: primary.consigneeName,
      port: primary.port,
      priority: '',
      barcode: group.targetBarcode.trim() || primary.barcode,
      productFullName:
        group.targetProductFullName.trim() || primary.productFullName,
      lastUnitPrice: latestPricedMember?.lastUnitPrice ?? null,
      currency: resolvedCurrency,
      lastPriceDateISO: resolvedPriceDateISO,
      dateOffered: formatIsoToDDMMYYYY(resolvedPriceDateISO),
      monthlyQty: combinedMonthlyQty,
      monthlyTransactions: combinedMonthlyTransactions,
      mergeGroupId: group.id,
      mergedSources,
    });
  }

  const remainingRows = baseRows.filter((r) => !consumedKeys.has(r.rowKey));
  return [...remainingRows, ...mergedRows];
}

export function buildMonthlySplitFromFixedColumns(
  sheetData: ParsedSheetData | undefined,
  priorityOverrides: Record<string, string> = {}
): MonthlySplitResult {
  const skippedRows: SkippedRowInfo[] = [];

  if (!sheetData || sheetData.rows.length === 0) {
    return {
      months: [],
      rows: [],
      validRecordCount: 0,
      skippedRows: [],
      totalRawRows: 0,
    };
  }

  const { rows: rawRows, date1904 } = sheetData;

  // Detect header row: if row 0 doesn't have a valid date + valid qty, skip row 0
  const firstCells = rawRows[0].cells;
  const firstHasDate =
    parseDateCell(firstCells[COL_B_DATE], date1904) !== null ||
    parseDateCell(firstCells[COL_A], date1904, false) !== null;
  const firstHasQty = parseNumericCell(firstCells[COL_I_QTY]) !== null;
  const startIdx = !firstHasDate || !firstHasQty ? 1 : 0;

  // Strictly use Column B unless Column B has ZERO dates in the sheet while Column A has dates
  let colBHits = 0;
  let colAHits = 0;
  const probeLimit = Math.min(rawRows.length, startIdx + 50);
  for (let i = startIdx; i < probeLimit; i++) {
    if (parseDateCell(rawRows[i].cells[COL_B_DATE], date1904)) colBHits += 1;
    if (parseDateCell(rawRows[i].cells[COL_A], date1904, false)) colAHits += 1;
  }
  const dateColIndex = colBHits > 0 || colAHits === 0 ? COL_B_DATE : COL_A;

  const monthTotals = new Map<string, { year: number; month: number; totalQty: number }>();
  const groupedMap = new Map<
    string,
    {
      rowKey: string;
      customerName: string;
      consigneeName: string;
      port: string;
      barcode: string;
      productFullName: string;
      lastUnitPrice: number | null;
      lastPriceDateISO: string | null;
      lastPriceCurrency: string;
      fallbackCurrency: string;
      monthlyQty: Record<string, number>;
      monthlyTransactions: Record<string, ContributingTransaction[]>;
    }
  >();

  // Always ignore the last non-empty row of the input file (summary total row of qty & value)
  const endIdx = rawRows.length > startIdx ? rawRows.length - 1 : startIdx;
  if (rawRows.length > startIdx) {
    skippedRows.push({
      rowIndex: rawRows[rawRows.length - 1].excelRowNumber,
      reason: 'Ignored last row (input summary total row)',
    });
  }

  let validRecordCount = 0;

  for (let i = startIdx; i < endIdx; i++) {
    const parsedRow = rawRows[i];
    const cells = parsedRow.cells;
    const excelRowNum = parsedRow.excelRowNumber;

    // Skip Excel SUM / SUBTOTAL summary rows to prevent double-counting
    const qtyCell = cells[COL_I_QTY];
    if (isAggregateFormula(qtyCell)) {
      skippedRows.push({
        rowIndex: excelRowNum,
        reason: `Skipped Excel summary formula (${qtyCell?.f})`,
      });
      continue;
    }

    const customerName = cleanCellText(cells[COL_D_CUSTOMER]);
    const consigneeName = cleanCellText(cells[COL_E_CONSIGNEE]);
    const barcode = cleanCellText(cells[COL_F_BARCODE]);

    // Skip explicit Total / Grand Total rows
    const labelCheck = `${customerName} ${consigneeName} ${barcode}`.toLowerCase();
    if (/\b(grand\s*total|subtotal)\b/.test(labelCheck)) {
      skippedRows.push({ rowIndex: excelRowNum, reason: 'Skipped total/subtotal row' });
      continue;
    }

    // Strict date reading from the chosen date column ONLY (no cross-column leakage!)
    const dateCell = cells[dateColIndex];
    const parsedDate = parseDateCell(
      dateCell,
      date1904,
      dateColIndex === COL_B_DATE
    );
    if (!parsedDate) {
      skippedRows.push({
        rowIndex: excelRowNum,
        reason: `Unreadable date in Col ${dateColIndex === COL_B_DATE ? 'B' : 'A'} ("${cleanCellText(dateCell)}")`,
      });
      continue;
    }

    if (!barcode) {
      skippedRows.push({ rowIndex: excelRowNum, reason: 'Missing SKU Barcode (Col F)' });
      continue;
    }

    const qty = parseNumericCell(qtyCell);
    if (qty === null || qty < 0) {
      skippedRows.push({
        rowIndex: excelRowNum,
        reason: `Invalid Qty Ordered in Col I ("${cleanCellText(qtyCell)}")`,
      });
      continue;
    }

    validRecordCount += 1;

    const productName = cleanCellText(cells[COL_G_PRODUCT]);
    const skuPacking = cleanCellText(cells[COL_H_PACKING]);
    const productFullName = [productName, skuPacking].filter(Boolean).join(' ').trim();
    const unitPrice = parseNumericCell(cells[COL_J_UNIT_PRICE]);
    const currency = cleanCellText(cells[COL_L_CURRENCY]);
    const port = cleanCellText(cells[COL_M_DESTINATION]);

    const monthKey = `${parsedDate.year}-${String(parsedDate.month).padStart(2, '0')}`;
    const mEntry = monthTotals.get(monthKey);
    if (mEntry) {
      mEntry.totalQty += qty;
    } else {
      monthTotals.set(monthKey, {
        year: parsedDate.year,
        month: parsedDate.month,
        totalQty: qty,
      });
    }

    // Same SKU for a different Port (Column M) is kept as a separate row
    const rowKey = `${customerName.toLowerCase()}||${consigneeName.toLowerCase()}||${port.toLowerCase()}||${barcode}`;
    let group = groupedMap.get(rowKey);
    if (!group) {
      group = {
        rowKey,
        customerName,
        consigneeName,
        port,
        barcode,
        productFullName: productFullName || barcode,
        lastUnitPrice: null,
        lastPriceDateISO: null,
        lastPriceCurrency: '',
        fallbackCurrency: '',
        monthlyQty: {},
        monthlyTransactions: {},
      };
      groupedMap.set(rowKey, group);
    }

    if (productFullName && (!group.productFullName || group.productFullName === barcode)) {
      group.productFullName = productFullName;
    }
    if (currency) {
      group.fallbackCurrency = currency;
    }
    if (
      unitPrice !== null &&
      (!group.lastPriceDateISO || parsedDate.iso >= group.lastPriceDateISO)
    ) {
      group.lastUnitPrice = unitPrice;
      group.lastPriceDateISO = parsedDate.iso;
      if (currency) {
        group.lastPriceCurrency = currency;
      }
    }

    group.monthlyQty[monthKey] = (group.monthlyQty[monthKey] ?? 0) + qty;
    if (!group.monthlyTransactions[monthKey]) {
      group.monthlyTransactions[monthKey] = [];
    }
    group.monthlyTransactions[monthKey].push({
      excelRowNumber: excelRowNum,
      rawDateDisplay: dateCell?.w ?? cleanCellText(dateCell),
      parsedDateISO: parsedDate.iso,
      dateFormatNote: parsedDate.formatNote,
      qty,
      unitPrice,
      currency,
      destination: port,
      isHiddenInExcel: parsedRow.isHidden,
      sourceBarcode: barcode,
      sourceProductFullName: productFullName || barcode,
    });
  }

  const months: MonthColumn[] = Array.from(monthTotals.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, info]) => ({
      key,
      label: `${FULL_MONTH_NAMES[info.month - 1]} ${info.year}`,
      shortLabel: `${SHORT_MONTH_NAMES[info.month - 1]} ${info.year}`,
      year: info.year,
      month: info.month,
      totalQty: info.totalQty,
    }));

  const rows: OutputTableRow[] = Array.from(groupedMap.values()).map((g) => ({
    rowKey: g.rowKey,
    customerName: g.customerName,
    consigneeName: g.consigneeName,
    port: g.port,
    priority: priorityOverrides[g.rowKey] ?? '',
    barcode: g.barcode,
    productFullName: g.productFullName,
    lastUnitPrice: g.lastUnitPrice,
    currency: g.lastPriceCurrency || g.fallbackCurrency,
    lastPriceDateISO: g.lastPriceDateISO,
    dateOffered: formatIsoToDDMMYYYY(g.lastPriceDateISO),
    monthlyQty: g.monthlyQty,
    monthlyTransactions: g.monthlyTransactions,
  }));

  rows.sort((a, b) => {
    const custCmp = a.customerName.localeCompare(b.customerName);
    if (custCmp !== 0) return custCmp;
    const consCmp = a.consigneeName.localeCompare(b.consigneeName);
    if (consCmp !== 0) return consCmp;
    const portCmp = a.port.localeCompare(b.port);
    if (portCmp !== 0) return portCmp;
    const pa = a.priority ? Number(a.priority) : 999;
    const pb = b.priority ? Number(b.priority) : 999;
    if (!Number.isNaN(pa) && !Number.isNaN(pb) && pa !== pb) return pa - pb;
    return a.barcode.localeCompare(b.barcode, undefined, { numeric: true });
  });

  return {
    months,
    rows,
    validRecordCount,
    skippedRows,
    totalRawRows: Math.max(0, endIdx - startIdx),
  };
}
