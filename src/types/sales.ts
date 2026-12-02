export interface RawCellInfo {
  /** Raw cell value */
  v: unknown;
  /** Formatted text as displayed in Excel (if available) */
  w?: string;
  /** SheetJS cell type ('s', 'n', 'b', 'd', 'e') */
  t?: string;
  /** Excel number format string */
  z?: string;
  /** Excel formula string (without leading =) */
  f?: string;
}

export interface ParsedSheetRow {
  excelRowNumber: number;
  isHidden: boolean;
  cells: Array<RawCellInfo | null>;
}

export interface ParsedSheetData {
  rows: ParsedSheetRow[];
  date1904: boolean;
}

export interface MonthColumn {
  key: string; // YYYY-MM
  label: string; // e.g. "October 2025"
  shortLabel: string; // e.g. "Oct 2025"
  year: number;
  month: number; // 1..12
  totalQty: number;
}

export interface ContributingTransaction {
  excelRowNumber: number;
  rawDateDisplay: string;
  parsedDateISO: string;
  dateFormatNote: string;
  qty: number;
  unitPrice: number | null;
  currency?: string;
  destination: string;
  isHiddenInExcel: boolean;
  sourceBarcode?: string;
  sourceProductFullName?: string;
}

export interface MergedSourceInfo {
  rowKey: string;
  customerName: string;
  consigneeName: string;
  port: string;
  barcode: string;
  productFullName: string;
}

export interface ProductMergeGroup {
  id: string;
  /** Original unmerged rowKeys included in this combined row */
  sourceRowKeys: string[];
  /** Primary unmerged rowKey whose Customer, Consignee & Port are kept */
  primaryRowKey: string;
  /** Barcode to display and export for the combined row */
  targetBarcode: string;
  /** Product full name (including kept packing) to display and export */
  targetProductFullName: string;
}

export interface OutputTableRow {
  /** Composite key: customerName + consigneeName + port + barcode (or merge:<id>) */
  rowKey: string;
  customerName: string;
  consigneeName: string;
  port: string; // Input Column M (Destination / Port)
  priority: string; // Suggested or manually assigned: "", "1", "2", "3"
  barcode: string;
  productFullName: string; // Concatenation of input Column G + Column H
  /** Most recent unit price from input Column J */
  lastUnitPrice: number | null;
  /** Currency from input Column L (most recent priced transaction, or latest non-empty) */
  currency: string;
  /** ISO date (YYYY-MM-DD) of the most recent price offered (for chronological sorting) */
  lastPriceDateISO: string | null;
  /** Formatted DD/MM/YYYY date of the most recent price offered (from input Column B) */
  dateOffered: string;
  monthlyQty: Record<string, number>;
  /** Exact source Excel rows contributing to each month cell */
  monthlyTransactions: Record<string, ContributingTransaction[]>;
  /** Set when this row is a user-combined product group */
  mergeGroupId?: string;
  mergedSources?: MergedSourceInfo[];
}

export interface SkippedRowInfo {
  rowIndex: number;
  reason: string;
}

export interface ParsedSalesDataset {
  fileName: string;
  sheetNames: string[];
  activeSheet: string;
  sheets: Record<string, ParsedSheetData>;
  isSample: boolean;
}

export interface MonthlySplitResult {
  months: MonthColumn[];
  rows: OutputTableRow[];
  validRecordCount: number;
  skippedRows: SkippedRowInfo[];
  totalRawRows: number;
}
