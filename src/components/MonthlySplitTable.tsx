import React, { useMemo } from 'react';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Trash2,
  Palette,
  Merge,
  SlidersHorizontal,
} from 'lucide-react';
import { MonthColumn, OutputTableRow } from '../types/sales';
import {
  computeRoundedUpMonthlyAvg,
  computeSuggestedPriority,
} from '../utils/excelParser';
import {
  DropdownCheckboxSlicer,
  SlicerOption,
} from './DropdownCheckboxSlicer';

export type SortKey =
  | 'default'
  | 'customerName'
  | 'consigneeName'
  | 'port'
  | 'priority'
  | 'barcode'
  | 'productFullName'
  | 'lastUnitPrice'
  | 'currency'
  | 'dateOffered'
  | 'monthlyAverage'
  | string;

interface MonthlySplitTableProps {
  allMonths: MonthColumn[];
  selectedMonthKeys: string[];
  rows: OutputTableRow[];
  totalUnfilteredRowCount: number;
  consigneeOptions: SlicerOption[];
  selectedConsignees: string[];
  portOptions: SlicerOption[];
  selectedPorts: string[];
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
  sheetNames: string[];
  activeSheet: string;
  selectedRowKeys: string[];
  mergeGroupCount: number;
  colorCodeEnabled: boolean;
  onToggleColorCode: () => void;
  onToggleConsignee: (value: string) => void;
  onSelectAllConsignees: () => void;
  onClearConsignees: () => void;
  onTogglePort: (value: string) => void;
  onSelectAllPorts: () => void;
  onClearPorts: () => void;
  onResetSlicers: () => void;
  onToggleSelectRow: (rowKey: string) => void;
  onClearSelectedRows: () => void;
  onOpenCombineModal: () => void;
  onEditMergeGroup: (groupId: string) => void;
  onToggleMonth: (monthKey: string) => void;
  onSelectAllMonths: () => void;
  onClearSelectedMonths: () => void;
  onSelectSheet: (sheetName: string) => void;
  onSort: (key: SortKey) => void;
  onChangePriority: (rowKey: string, priority: string) => void;
  onInspectCell: (row: OutputTableRow, month: MonthColumn) => void;
  onClearData: () => void;
}

function getPriorityRowClasses(priority: string, colorCodeEnabled: boolean): {
  rowBg: string;
  stickyBg: string;
  borderColor: string;
} {
  if (!colorCodeEnabled) {
    return {
      rowBg: 'bg-white hover:bg-slate-50',
      stickyBg: 'bg-white group-hover:bg-slate-50',
      borderColor: 'border-slate-200',
    };
  }
  const p = priority.trim();
  if (p === '1') {
    return {
      rowBg: 'bg-[#DCFCE7] hover:bg-[#BBF7D0]',
      stickyBg: 'bg-[#DCFCE7] group-hover:bg-[#BBF7D0]',
      borderColor: 'border-[#86EFAC]',
    };
  }
  if (p === '2') {
    return {
      rowBg: 'bg-[#FEF08A] hover:bg-[#FDE047]',
      stickyBg: 'bg-[#FEF08A] group-hover:bg-[#FDE047]',
      borderColor: 'border-[#EAB308]/45',
    };
  }
  if (p === '3') {
    return {
      rowBg: 'bg-[#FEE2E2] hover:bg-[#FECACA]',
      stickyBg: 'bg-[#FEE2E2] group-hover:bg-[#FECACA]',
      borderColor: 'border-[#FCA5A5]',
    };
  }
  return {
    rowBg: 'bg-white hover:bg-slate-50',
    stickyBg: 'bg-white group-hover:bg-slate-50',
    borderColor: 'border-slate-200',
  };
}

function formatPriceOffered(price: number | null): string {
  if (price === null) return '';
  return price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

export const MonthlySplitTable: React.FC<MonthlySplitTableProps> = ({
  allMonths,
  selectedMonthKeys,
  rows,
  totalUnfilteredRowCount,
  consigneeOptions,
  selectedConsignees,
  portOptions,
  selectedPorts,
  sortKey,
  sortDir,
  sheetNames,
  activeSheet,
  selectedRowKeys,
  mergeGroupCount,
  colorCodeEnabled,
  onToggleColorCode,
  onToggleConsignee,
  onSelectAllConsignees,
  onClearConsignees,
  onTogglePort,
  onSelectAllPorts,
  onClearPorts,
  onResetSlicers,
  onToggleSelectRow,
  onClearSelectedRows,
  onOpenCombineModal,
  onEditMergeGroup,
  onToggleMonth,
  onSelectAllMonths,
  onClearSelectedMonths,
  onSelectSheet,
  onSort,
  onChangePriority,
  onInspectCell,
  onClearData,
}) => {
  const selectedMonthSet = useMemo(() => new Set(selectedMonthKeys), [selectedMonthKeys]);
  const selectedRowSet = useMemo(() => new Set(selectedRowKeys), [selectedRowKeys]);

  const visibleMonths = useMemo(
    () => allMonths.filter((m) => selectedMonthSet.has(m.key)),
    [allMonths, selectedMonthSet]
  );

  const visibleMonthKeys = useMemo(
    () => visibleMonths.map((m) => m.key),
    [visibleMonths]
  );

  const columnTotals = useMemo(() => {
    const byMonth: Record<string, number> = {};
    visibleMonths.forEach((m) => {
      byMonth[m.key] = 0;
    });
    let avgSum = 0;
    rows.forEach((row) => {
      avgSum += computeRoundedUpMonthlyAvg(row.monthlyQty, visibleMonthKeys);
      visibleMonths.forEach((m) => {
        byMonth[m.key] += row.monthlyQty[m.key] ?? 0;
      });
    });
    return { byMonth, avgSum };
  }, [visibleMonths, visibleMonthKeys, rows]);

  const monthOptions = useMemo<SlicerOption[]>(
    () =>
      allMonths.map((m) => ({
        value: m.key,
        label: m.label,
      })),
    [allMonths]
  );

  const hasMonthFilter =
    allMonths.length > 0 && selectedMonthKeys.length < allMonths.length;
  const hasRowSlicer =
    (consigneeOptions.length > 0 &&
      selectedConsignees.length < consigneeOptions.length) ||
    (portOptions.length > 0 && selectedPorts.length < portOptions.length);
  const hasAnyFilter = hasMonthFilter || hasRowSlicer;

  const handleResetAllFilters = () => {
    onSelectAllMonths();
    onResetSlicers();
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 text-blue-200/80 shrink-0" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-white shrink-0" />
    ) : (
      <ArrowDown className="h-3 w-3 text-white shrink-0" />
    );
  };

  return (
    <div className="space-y-3">
      {/* Unified Slicers & Actions Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Dropdown Checkbox Slicers (Months, Consignee Name, Port) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mr-1 whitespace-nowrap shrink-0">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <span>Filters</span>
          </div>

          <DropdownCheckboxSlicer
            label="Months"
            options={monthOptions}
            selectedValues={selectedMonthKeys}
            onToggleValue={onToggleMonth}
            onSelectAll={onSelectAllMonths}
            onClearAll={onClearSelectedMonths}
          />

          <DropdownCheckboxSlicer
            label="Consignee Name"
            options={consigneeOptions}
            selectedValues={selectedConsignees}
            onToggleValue={onToggleConsignee}
            onSelectAll={onSelectAllConsignees}
            onClearAll={onClearConsignees}
          />

          <DropdownCheckboxSlicer
            label="Port"
            options={portOptions}
            selectedValues={selectedPorts}
            onToggleValue={onTogglePort}
            onSelectAll={onSelectAllPorts}
            onClearAll={onClearPorts}
          />

          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 px-1.5 py-1 whitespace-nowrap shrink-0"
            >
              Reset filters
            </button>
          )}

          {hasRowSlicer && (
            <span className="text-xs text-slate-500 font-mono tabular-nums pl-1 whitespace-nowrap shrink-0">
              · {rows.length.toLocaleString()} of{' '}
              {totalUnfilteredRowCount.toLocaleString()} rows
            </span>
          )}
        </div>

        {/* Right: Combine SKUs, Color Code Toggle, Optional Sheet Switcher + Clear */}
        <div className="flex items-center gap-2 shrink-0">
          {selectedRowKeys.length >= 2 ? (
            <>
              <button
                type="button"
                onClick={onOpenCombineModal}
                className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-white bg-blue-700 border border-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <Merge className="h-3.5 w-3.5 shrink-0" />
                <span>Combine ({selectedRowKeys.length})</span>
              </button>
              <button
                type="button"
                onClick={onClearSelectedRows}
                className="h-8 px-2 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Deselect
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenCombineModal}
              title="Combine rows with updated packing or barcodes into one SKU"
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                mergeGroupCount > 0
                  ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100/70'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Merge className="h-3.5 w-3.5 shrink-0" />
              <span>
                {mergeGroupCount > 0
                  ? `Combine SKUs · ${mergeGroupCount}`
                  : 'Combine SKUs'}
              </span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={colorCodeEnabled}
            onClick={onToggleColorCode}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
              colorCodeEnabled
                ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100/70'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" />
            <span>Color Code: {colorCodeEnabled ? 'On' : 'Off'}</span>
          </button>

          {sheetNames.length > 1 && (
            <select
              aria-label="Select Excel worksheet"
              value={activeSheet}
              onChange={(e) => onSelectSheet(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {sheetNames.map((name) => (
                <option key={name} value={name}>
                  Sheet: {name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onClearData}
            aria-label="Clear current table data"
            className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:text-red-700 hover:border-red-200 hover:bg-red-50/50 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Main Output Table (Columns A -> F, Dynamic Filtered Months G+, Last Column Monthly Average Ordered) */}
      <div className="bg-white border border-slate-300 rounded-lg overflow-hidden">
        {visibleMonths.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-2.5">
            <p className="text-sm text-slate-600">
              No months selected. Pick one or more months from the Months filter to display monthly quantities.
            </p>
            <button
              type="button"
              onClick={onSelectAllMonths}
              className="px-3.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100/70 transition-colors"
            >
              Select all months
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-2.5">
            <p className="text-sm text-slate-600">
              No rows match your current Consignee Name and Port slicer selections.
            </p>
            <button
              type="button"
              onClick={onResetSlicers}
              className="px-3.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100/70 transition-colors"
            >
              Reset slicers
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[calc(100vh-198px)] data-grid-scroll">
            <table className="table-fixed w-max min-w-full border-collapse text-left">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[#1D4ED8] text-white text-xs font-semibold">
                  {/* Selection Checkbox Column */}
                  <th
                    className="w-[34px] px-2 py-2.5 border-r border-blue-600/80 text-center"
                    title="Select 2 or more rows to combine products"
                  >
                    <span className="sr-only">Select</span>
                  </th>

                  {/* Col A: Customer Name (reduced 50%: 180px -> 90px) */}
                  <th className="w-[90px] px-2 py-2.5 border-r border-blue-600/80 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSort('customerName')}
                      title="Customer Name"
                      className="w-full min-w-0 inline-flex items-center justify-between gap-1 text-left hover:text-blue-100 overflow-hidden"
                    >
                      <span className="truncate">Customer Name</span>
                      {renderSortIcon('customerName')}
                    </button>
                  </th>

                  {/* Col B: Consignee Name (reduced 50%: 190px -> 95px) */}
                  <th className="w-[95px] px-2 py-2.5 border-r border-blue-600/80 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSort('consigneeName')}
                      title="Consignee Name"
                      className="w-full min-w-0 inline-flex items-center justify-between gap-1 text-left hover:text-blue-100 overflow-hidden"
                    >
                      <span className="truncate">Consignee Name</span>
                      {renderSortIcon('consigneeName')}
                    </button>
                  </th>

                  {/* Col C: Port (input Column M) */}
                  <th className="w-[110px] px-2 py-2.5 border-r border-blue-600/80 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSort('port')}
                      title="Port (Input Column M)"
                      className="w-full min-w-0 inline-flex items-center justify-between gap-1 text-left hover:text-blue-100 overflow-hidden"
                    >
                      <span className="truncate">Port</span>
                      {renderSortIcon('port')}
                    </button>
                  </th>

                  {/* Col C: Priority (reduced 10%: 84px -> 76px) */}
                  <th
                    className="w-[76px] px-1.5 py-2.5 border-r border-blue-600/80 text-right overflow-hidden"
                    title="Suggested Priority (same year in selected months): 4+ ordered months = 1, 2–3 = 2, ≤1 = 3"
                  >
                    <button
                      type="button"
                      onClick={() => onSort('priority')}
                      className="w-full min-w-0 inline-flex items-center justify-end gap-1 hover:text-blue-100 whitespace-nowrap"
                    >
                      <span>Priority</span>
                      {renderSortIcon('priority')}
                    </button>
                  </th>

                  {/* Col D: Barcode (increased proportionally: 115px -> 123px) */}
                  <th className="w-[123px] px-2.5 py-2.5 border-r border-blue-600/80 text-right overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSort('barcode')}
                      title="Barcode"
                      className="w-full min-w-0 inline-flex items-center justify-end gap-1 hover:text-blue-100 overflow-hidden"
                    >
                      <span className="truncate">Barcode</span>
                      {renderSortIcon('barcode')}
                    </button>
                  </th>

                  {/* Col F: Product Full Name (expanded by +214px to 520px) */}
                  <th className="w-[520px] px-3 py-2.5 border-r border-blue-600/80 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSort('productFullName')}
                      className="w-full inline-flex items-center justify-between gap-2 text-left hover:text-blue-100 whitespace-nowrap"
                    >
                      <span>Product Full Name</span>
                      {renderSortIcon('productFullName')}
                    </button>
                  </th>

                  {/* Col G: Last Price Offered (most recent from input Col J) */}
                  <th
                    className="w-[126px] px-2.5 py-2.5 border-r border-blue-600/80 text-right whitespace-nowrap"
                    title="Most recent unit price available from input Column J"
                  >
                    <button
                      type="button"
                      onClick={() => onSort('lastUnitPrice')}
                      className="w-full inline-flex items-center justify-end gap-1 hover:text-blue-100 whitespace-nowrap"
                    >
                      <span>Last Price Offered</span>
                      {renderSortIcon('lastUnitPrice')}
                    </button>
                  </th>

                  {/* Col H: Currency (from input Col L) */}
                  <th
                    className="w-[84px] px-2 py-2.5 border-r border-blue-600/80 text-center whitespace-nowrap"
                    title="Currency from input Column L"
                  >
                    <button
                      type="button"
                      onClick={() => onSort('currency')}
                      className="w-full inline-flex items-center justify-center gap-1 hover:text-blue-100 whitespace-nowrap"
                    >
                      <span>Currency</span>
                      {renderSortIcon('currency')}
                    </button>
                  </th>

                  {/* Col I: Date Offered (DD/MM/YYYY from input Col B of most recent price) */}
                  <th
                    className="w-[106px] px-2.5 py-2.5 border-r border-blue-600/80 text-right whitespace-nowrap"
                    title="Date of last price offered (DD/MM/YYYY from input Column B)"
                  >
                    <button
                      type="button"
                      onClick={() => onSort('dateOffered')}
                      className="w-full inline-flex items-center justify-end gap-1 hover:text-blue-100 whitespace-nowrap"
                    >
                      <span>Date Offered</span>
                      {renderSortIcon('dateOffered')}
                    </button>
                  </th>

                  {/* Col J onwards: Filtered Month Columns */}
                  {visibleMonths.map((m) => (
                    <th
                      key={m.key}
                      className="w-[126px] px-3 py-2.5 border-r border-blue-600/80 text-right whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => onSort(m.key)}
                        className="w-full inline-flex items-center justify-end gap-1.5 hover:text-blue-100 whitespace-nowrap"
                      >
                        <span>{m.label}</span>
                        {renderSortIcon(m.key)}
                      </button>
                    </th>
                  ))}

                  {/* Last Column: Monthly Average Ordered (rounded up to nearest 1) */}
                  <th className="sticky right-0 z-30 bg-[#1E40AF] w-[172px] px-3.5 py-2.5 border-l border-blue-500/80 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSort('monthlyAverage')}
                      className="w-full inline-flex items-center justify-end gap-1.5 hover:text-blue-100 whitespace-nowrap"
                    >
                      <span>Monthly Average Ordered</span>
                      {renderSortIcon('monthlyAverage')}
                    </button>
                  </th>
                </tr>
              </thead>

              <tbody className="text-xs text-slate-900">
                {rows.map((row) => {
                  const tone = getPriorityRowClasses(row.priority, colorCodeEnabled);
                  const avg = computeRoundedUpMonthlyAvg(row.monthlyQty, visibleMonthKeys);
                  const suggested = computeSuggestedPriority(
                    row.monthlyQty,
                    visibleMonthKeys
                  );
                  const yearSummary = Object.entries(suggested.countsByYear)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([yr, cnt]) => `${yr}: ${cnt} ${cnt === 1 ? 'month' : 'months'}`)
                    .join(', ');
                  const priorityTooltip = yearSummary
                    ? `Suggested Priority ${suggested.priority} (${yearSummary} · 4+ = P1, 2–3 = P2, ≤1 = P3)`
                    : `Suggested Priority ${suggested.priority} (0 ordered months in selection · 4+ = P1, 2–3 = P2, ≤1 = P3)`;

                  const isSelected = selectedRowSet.has(row.rowKey);

                  return (
                    <tr
                      key={row.rowKey}
                      className={`group border-b ${tone.borderColor} ${tone.rowBg} transition-colors duration-100`}
                    >
                      {/* Row Select Checkbox */}
                      <td
                        className={`w-[34px] min-w-[34px] max-w-[34px] px-2 py-1.5 border-r ${tone.borderColor} text-center`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelectRow(row.rowKey)}
                          aria-label={`Select ${row.productFullName} to combine`}
                          className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700 focus:ring-blue-700 cursor-pointer align-middle"
                        />
                      </td>

                      {/* A: Customer Name */}
                      <td
                        className={`w-[90px] min-w-[90px] max-w-[90px] px-2.5 py-1.5 border-r ${tone.borderColor} text-slate-900 truncate`}
                        title={row.customerName}
                      >
                        {row.customerName}
                      </td>

                      {/* B: Consignee Name */}
                      <td
                        className={`w-[95px] min-w-[95px] max-w-[95px] px-2.5 py-1.5 border-r ${tone.borderColor} text-slate-900 truncate`}
                        title={row.consigneeName}
                      >
                        {row.consigneeName}
                      </td>

                      {/* C: Port (Input Column M) */}
                      <td
                        className={`w-[110px] min-w-[110px] max-w-[110px] px-2.5 py-1.5 border-r ${tone.borderColor} text-slate-900 truncate`}
                        title={row.port}
                      >
                        {row.port}
                      </td>

                      {/* C: Priority (suggested from same-year txns, manually overridable) */}
                      <td
                        className={`w-[76px] min-w-[76px] max-w-[76px] px-1.5 py-1 border-r ${tone.borderColor} font-mono tabular-nums text-right whitespace-nowrap`}
                        title={priorityTooltip}
                      >
                        <select
                          aria-label={`Priority for ${row.productFullName}`}
                          value={row.priority}
                          onChange={(e) => onChangePriority(row.rowKey, e.target.value)}
                          className="w-full bg-transparent text-right font-mono tabular-nums text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-700 rounded cursor-pointer px-1 py-0.5"
                        >
                          <option value="">—</option>
                          <option value="1">1</option>
                          <option value="2">2</option>
                          <option value="3">3</option>
                        </select>
                      </td>

                      {/* D: Barcode */}
                      <td
                        className={`w-[123px] min-w-[123px] max-w-[123px] px-2.5 py-1.5 border-r ${tone.borderColor} font-mono tabular-nums text-right text-slate-900 truncate`}
                        title={row.barcode}
                      >
                        {row.barcode}
                      </td>

                      {/* E: Product Full Name */}
                      <td
                        className={`min-w-[520px] px-3 py-1.5 border-r ${tone.borderColor} text-slate-900 whitespace-nowrap`}
                        title={row.productFullName}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span>{row.productFullName}</span>
                          {row.mergeGroupId && row.mergedSources && row.mergedSources.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onEditMergeGroup(row.mergeGroupId!)}
                              title={`Combined from: ${row.mergedSources
                                .map((s) => `${s.productFullName} (${s.barcode})`)
                                .join(' + ')}`}
                              className="text-[11px] font-medium text-slate-600 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              · {row.mergedSources.length} combined
                            </button>
                          )}
                        </div>
                      </td>

                      {/* G: Last Price Offered */}
                      <td
                        className={`w-[126px] min-w-[126px] max-w-[126px] px-2.5 py-1.5 border-r ${tone.borderColor} font-mono tabular-nums text-right text-slate-900 whitespace-nowrap`}
                        title={
                          row.lastUnitPrice !== null
                            ? `${formatPriceOffered(row.lastUnitPrice)}${row.currency ? ` ${row.currency}` : ''}`
                            : undefined
                        }
                      >
                        {formatPriceOffered(row.lastUnitPrice)}
                      </td>

                      {/* H: Currency */}
                      <td
                        className={`w-[84px] min-w-[84px] max-w-[84px] px-2 py-1.5 border-r ${tone.borderColor} font-mono text-center text-slate-800 whitespace-nowrap truncate`}
                        title={row.currency}
                      >
                        {row.currency}
                      </td>

                      {/* I: Date Offered (DD/MM/YYYY) */}
                      <td
                        className={`w-[106px] min-w-[106px] max-w-[106px] px-2.5 py-1.5 border-r ${tone.borderColor} font-mono tabular-nums text-right text-slate-800 whitespace-nowrap`}
                        title={row.dateOffered}
                      >
                        {row.dateOffered}
                      </td>

                      {/* J+: Monthly Sum of Column I (click to inspect source Excel rows) */}
                      {visibleMonths.map((m) => {
                        const qty = row.monthlyQty[m.key] ?? 0;
                        return (
                          <td
                            key={m.key}
                            className={`px-3 py-1.5 border-r ${tone.borderColor} font-mono tabular-nums text-right text-slate-900 whitespace-nowrap`}
                          >
                            {qty > 0 ? (
                              <button
                                type="button"
                                onClick={() => onInspectCell(row, m)}
                                title="Click to inspect source Excel rows"
                                className="w-full text-right hover:underline decoration-slate-500 underline-offset-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700 rounded cursor-pointer"
                              >
                                {qty.toLocaleString()}
                              </button>
                            ) : (
                              ''
                            )}
                          </td>
                        );
                      })}

                      {/* Last Column: Monthly Average Ordered (ceil to nearest 1) */}
                      <td
                        className={`sticky right-0 z-10 px-3.5 py-1.5 border-l ${tone.borderColor} ${tone.stickyBg} font-mono tabular-nums font-semibold text-right text-slate-900 whitespace-nowrap`}
                      >
                        {avg > 0 ? avg.toLocaleString() : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Sticky Totals Footer */}
              {rows.length > 0 && (
                <tfoot className="sticky bottom-0 z-20">
                  <tr className="bg-slate-100 border-t-2 border-slate-300 text-xs font-semibold text-slate-900">
                    <td className="px-2 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300 whitespace-nowrap">
                      Total
                    </td>
                    <td className="px-3 py-2 border-r border-slate-300 text-slate-600 font-mono tabular-nums whitespace-nowrap">
                      {rows.length.toLocaleString()} rows
                    </td>
                    <td className="px-3 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300" />
                    <td className="px-3 py-2 border-r border-slate-300" />
                    {visibleMonths.map((m) => {
                      const total = columnTotals.byMonth[m.key] ?? 0;
                      return (
                        <td
                          key={m.key}
                          className="px-3 py-2 border-r border-slate-300 font-mono tabular-nums text-right whitespace-nowrap"
                        >
                          {total > 0 ? total.toLocaleString() : ''}
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-30 bg-slate-200/85 px-3.5 py-2 border-l border-slate-300 font-mono tabular-nums text-right whitespace-nowrap">
                      {columnTotals.avgSum > 0 ? columnTotals.avgSum.toLocaleString() : ''}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
