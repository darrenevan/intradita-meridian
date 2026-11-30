import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Upload } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { MonthlySplitTable, SortKey } from './components/MonthlySplitTable';
import { ExportModal } from './components/ExportModal';
import { CellAuditModal } from './components/CellAuditModal';
import { CombineProductsModal } from './components/CombineProductsModal';
import { EmptyDatasetState } from './components/EmptyDatasetState';
import {
  MonthColumn,
  OutputTableRow,
  ParsedSalesDataset,
  ProductMergeGroup,
} from './types/sales';
import {
  createSampleDataset,
  downloadSampleExcelTemplate,
} from './utils/sampleData';
import {
  applyProductMerges,
  buildMonthlySplitFromFixedColumns,
  computeRoundedUpMonthlyAvg,
  computeSuggestedPriority,
  parseExcelFile,
} from './utils/excelParser';

export default function App() {
  // Strictly in-memory one-off analysis (zero persistent storage)
  const [dataset, setDataset] = useState<ParsedSalesDataset | null>(() =>
    createSampleDataset()
  );
  const [priorityOverrides, setPriorityOverrides] = useState<Record<string, string>>({});
  const [mergeGroups, setMergeGroups] = useState<ProductMergeGroup[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);

  // Month filter state: null means "all detected months selected"
  const [selectedMonthKeys, setSelectedMonthKeys] = useState<string[] | null>(null);
  // Slicer states: null means "all values selected"
  const [selectedConsignees, setSelectedConsignees] = useState<string[] | null>(null);
  const [selectedPorts, setSelectedPorts] = useState<string[] | null>(null);

  const [sortKey, setSortKey] = useState<SortKey>('default');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [colorCodeEnabled, setColorCodeEnabled] = useState(true);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [combineModalOpen, setCombineModalOpen] = useState(false);
  const [editingMergeGroupId, setEditingMergeGroupId] = useState<string | null>(null);
  const [inspectedCell, setInspectedCell] = useState<{
    row: OutputTableRow;
    month: MonthColumn;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const splitResult = useMemo(() => {
    if (!dataset) return null;
    const sheetData = dataset.sheets[dataset.activeSheet];
    return buildMonthlySplitFromFixedColumns(sheetData);
  }, [dataset]);

  const effectiveSelectedMonthKeys = useMemo(() => {
    if (!splitResult) return [];
    if (selectedMonthKeys === null) {
      return splitResult.months.map((m) => m.key);
    }
    const available = new Set(splitResult.months.map((m) => m.key));
    return selectedMonthKeys.filter((k) => available.has(k));
  }, [splitResult, selectedMonthKeys]);

  const selectedMonths = useMemo(() => {
    if (!splitResult) return [];
    const set = new Set(effectiveSelectedMonthKeys);
    return splitResult.months.filter((m) => set.has(m.key));
  }, [splitResult, effectiveSelectedMonthKeys]);

  // Apply user-defined product merges (combining monthly sums & source transactions)
  const mergedRows = useMemo(() => {
    if (!splitResult) return [];
    return applyProductMerges(splitResult.rows, mergeGroups);
  }, [splitResult, mergeGroups]);

  // Apply suggested priority (based on same-year active months in selected months) + manual overrides
  const resolvedRows = useMemo(() => {
    if (mergedRows.length === 0) return [];
    return mergedRows.map((row) => {
      const hasOverride = priorityOverrides[row.rowKey] !== undefined;
      const suggested = computeSuggestedPriority(
        row.monthlyQty,
        effectiveSelectedMonthKeys
      );
      return {
        ...row,
        priority: hasOverride ? priorityOverrides[row.rowKey] : suggested.priority,
      };
    });
  }, [mergedRows, effectiveSelectedMonthKeys, priorityOverrides]);

  // Unique Consignee Name & Port slicer options (sorted alphabetically, with row counts)
  const consigneeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of resolvedRows) {
      counts.set(row.consigneeName, (counts.get(row.consigneeName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, count]) => ({ value, count }));
  }, [resolvedRows]);

  const portOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of resolvedRows) {
      counts.set(row.port, (counts.get(row.port) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, count]) => ({ value, count }));
  }, [resolvedRows]);

  const effectiveSelectedConsignees = useMemo(() => {
    const all = consigneeOptions.map((o) => o.value);
    if (selectedConsignees === null) return all;
    const available = new Set(all);
    return selectedConsignees.filter((v) => available.has(v));
  }, [consigneeOptions, selectedConsignees]);

  const effectiveSelectedPorts = useMemo(() => {
    const all = portOptions.map((o) => o.value);
    if (selectedPorts === null) return all;
    const available = new Set(all);
    return selectedPorts.filter((v) => available.has(v));
  }, [portOptions, selectedPorts]);

  const filteredRows = useMemo(() => {
    if (resolvedRows.length === 0) return [];
    const consigneeSet = new Set(effectiveSelectedConsignees);
    const portSet = new Set(effectiveSelectedPorts);
    return resolvedRows.filter(
      (row) => consigneeSet.has(row.consigneeName) && portSet.has(row.port)
    );
  }, [resolvedRows, effectiveSelectedConsignees, effectiveSelectedPorts]);

  const sortedRows = useMemo(() => {
    if (filteredRows.length === 0) return [];
    if (sortKey === 'default') {
      return [...filteredRows].sort((a, b) => {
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
    }

    return [...filteredRows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'customerName') {
        cmp = a.customerName.localeCompare(b.customerName);
      } else if (sortKey === 'consigneeName') {
        cmp = a.consigneeName.localeCompare(b.consigneeName);
      } else if (sortKey === 'port') {
        cmp = a.port.localeCompare(b.port);
      } else if (sortKey === 'priority') {
        const pa = a.priority ? Number(a.priority) : 999;
        const pb = b.priority ? Number(b.priority) : 999;
        if (!Number.isNaN(pa) && !Number.isNaN(pb) && pa !== pb) {
          cmp = pa - pb;
        } else {
          cmp = (a.priority || 'zzz').localeCompare(b.priority || 'zzz');
        }
      } else if (sortKey === 'barcode') {
        cmp = a.barcode.localeCompare(b.barcode, undefined, { numeric: true });
      } else if (sortKey === 'productFullName') {
        cmp = a.productFullName.localeCompare(b.productFullName);
      } else if (sortKey === 'monthlyAverage') {
        const avgA = computeRoundedUpMonthlyAvg(a.monthlyQty, effectiveSelectedMonthKeys);
        const avgB = computeRoundedUpMonthlyAvg(b.monthlyQty, effectiveSelectedMonthKeys);
        cmp = avgA - avgB;
      } else {
        cmp = (a.monthlyQty[sortKey] ?? 0) - (b.monthlyQty[sortKey] ?? 0);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filteredRows, sortKey, sortDir, effectiveSelectedMonthKeys]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      if (
        key === 'customerName' ||
        key === 'consigneeName' ||
        key === 'port' ||
        key === 'priority' ||
        key === 'barcode' ||
        key === 'productFullName'
      ) {
        setSortDir('asc');
      } else {
        setSortDir('desc');
      }
    }
  };

  const handleToggleConsignee = (value: string) => {
    const current = new Set(effectiveSelectedConsignees);
    if (current.has(value)) {
      current.delete(value);
    } else {
      current.add(value);
    }
    if (current.size === consigneeOptions.length) {
      setSelectedConsignees(null);
    } else {
      setSelectedConsignees(
        consigneeOptions.map((o) => o.value).filter((v) => current.has(v))
      );
    }
  };

  const handleTogglePort = (value: string) => {
    const current = new Set(effectiveSelectedPorts);
    if (current.has(value)) {
      current.delete(value);
    } else {
      current.add(value);
    }
    if (current.size === portOptions.length) {
      setSelectedPorts(null);
    } else {
      setSelectedPorts(
        portOptions.map((o) => o.value).filter((v) => current.has(v))
      );
    }
  };

  const handleResetSlicers = () => {
    setSelectedConsignees(null);
    setSelectedPorts(null);
  };

  const handleToggleMonth = (monthKey: string) => {
    if (!splitResult) return;
    const current = new Set(effectiveSelectedMonthKeys);
    if (current.has(monthKey)) {
      current.delete(monthKey);
    } else {
      current.add(monthKey);
    }
    const ordered = splitResult.months
      .map((m) => m.key)
      .filter((k) => current.has(k));
    setSelectedMonthKeys(ordered);
  };

  const handleSelectAllMonths = () => {
    setSelectedMonthKeys(null);
  };

  const handleClearSelectedMonths = () => {
    setSelectedMonthKeys([]);
  };

  const handleUploadFile = async (file: File) => {
    setIsParsing(true);
    setUploadError(null);
    setInspectedCell(null);
    try {
      const parsed = await parseExcelFile(file);
      const sheetData = parsed.sheets[parsed.activeSheet];
      const check = buildMonthlySplitFromFixedColumns(sheetData);
      if (check.rows.length === 0) {
        setUploadError(
          `Uploaded "${parsed.fileName}", but no valid transactions were found. Expected Column B = Date (DD/MM/YYYY), Column F = SKU Barcode, Column I = Qty Ordered.`
        );
      }
      setDataset(parsed);
      setPriorityOverrides({});
      setMergeGroups([]);
      setSelectedRowKeys([]);
      setCombineModalOpen(false);
      setEditingMergeGroupId(null);
      setSelectedMonthKeys(null);
      setSelectedConsignees(null);
      setSelectedPorts(null);
      setSortKey('default');
      setSortDir('asc');
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Could not read that file. Please upload a valid .xlsx, .xls, or .csv file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleSelectSheet = (sheetName: string) => {
    if (!dataset) return;
    setDataset({ ...dataset, activeSheet: sheetName });
    setPriorityOverrides({});
    setMergeGroups([]);
    setSelectedRowKeys([]);
    setCombineModalOpen(false);
    setEditingMergeGroupId(null);
    setSelectedMonthKeys(null);
    setSelectedConsignees(null);
    setSelectedPorts(null);
    setInspectedCell(null);
    setSortKey('default');
    setSortDir('asc');
  };

  const handleChangePriority = (rowKey: string, priority: string) => {
    setPriorityOverrides((prev) => ({
      ...prev,
      [rowKey]: priority,
    }));
  };

  const handleToggleSelectRow = (rowKey: string) => {
    setSelectedRowKeys((prev) =>
      prev.includes(rowKey) ? prev.filter((k) => k !== rowKey) : [...prev, rowKey]
    );
  };

  const handleClearSelectedRows = () => {
    setSelectedRowKeys([]);
  };

  const handleOpenCombineModal = () => {
    setEditingMergeGroupId(null);
    setCombineModalOpen(true);
  };

  const handleEditMergeGroup = (groupId: string) => {
    setEditingMergeGroupId(groupId);
    setCombineModalOpen(true);
  };

  const handleSaveMergeGroup = (newGroup: ProductMergeGroup) => {
    const newSourceSet = new Set(newGroup.sourceRowKeys);
    setMergeGroups((prev) => {
      // Remove any existing group being edited or whose members were absorbed
      const filtered = prev.filter(
        (g) =>
          g.id !== newGroup.id &&
          !g.sourceRowKeys.some((srcKey) => newSourceSet.has(srcKey))
      );
      return [...filtered, newGroup];
    });
    // Reset manual priority override for this combined row so suggested priority recalculates cleanly
    setPriorityOverrides((prev) => {
      const next = { ...prev };
      delete next[`merge:${newGroup.id}`];
      return next;
    });
    setSelectedRowKeys([]);
    setEditingMergeGroupId(null);
  };

  const handleUnmergeGroup = (groupId: string) => {
    setMergeGroups((prev) => prev.filter((g) => g.id !== groupId));
    setPriorityOverrides((prev) => {
      const next = { ...prev };
      delete next[`merge:${groupId}`];
      return next;
    });
    setSelectedRowKeys((prev) => prev.filter((k) => k !== `merge:${groupId}`));
    if (editingMergeGroupId === groupId) {
      setEditingMergeGroupId(null);
    }
  };

  const handleLoadSample = () => {
    setDataset(createSampleDataset());
    setPriorityOverrides({});
    setMergeGroups([]);
    setSelectedRowKeys([]);
    setCombineModalOpen(false);
    setEditingMergeGroupId(null);
    setSelectedMonthKeys(null);
    setSelectedConsignees(null);
    setSelectedPorts(null);
    setInspectedCell(null);
    setSortKey('default');
    setSortDir('asc');
    setUploadError(null);
  };

  const handleClearData = () => {
    setDataset(null);
    setPriorityOverrides({});
    setMergeGroups([]);
    setSelectedRowKeys([]);
    setCombineModalOpen(false);
    setEditingMergeGroupId(null);
    setSelectedMonthKeys(null);
    setSelectedConsignees(null);
    setSelectedPorts(null);
    setInspectedCell(null);
    setSortKey('default');
    setSortDir('asc');
    setUploadError(null);
    setExportModalOpen(false);
  };

  const triggerUpload = () => {
    fileInputRef.current?.click();
  };

  const hasData = Boolean(filteredRows.length > 0 && selectedMonths.length > 0);

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleUploadFile(file);
      }}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUploadFile(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Full-screen Drag Overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-blue-900/20 backdrop-blur-[1px] flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-white border-2 border-dashed border-blue-700 rounded-lg px-10 py-8 text-center shadow-lg">
            <Upload className="h-8 w-8 text-blue-700 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-900">
              Drop Excel or CSV file to build Monthly Analysis Table
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Reads fixed columns B (DD/MM/YYYY), D, E, F, G, H, I, J, M · Nothing is stored
            </div>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <TopBar
        fileName={dataset?.fileName ?? null}
        isSample={Boolean(dataset?.isSample)}
        rowCount={filteredRows.length}
        selectedMonthCount={selectedMonths.length}
        totalMonthCount={splitResult?.months.length ?? 0}
        hasData={hasData}
        onTriggerUpload={triggerUpload}
        onOpenExport={() => setExportModalOpen(true)}
      />

      {/* Quiet Sample Data Notice */}
      {dataset?.isSample && (
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            Showing sample data in your input schema (Col B: DD/MM/YYYY Date, D: Customer, E: Consignee, F: Barcode, G+H: Product &amp; Packing, I: Qty, M: Port). Click any monthly number to inspect source rows.
          </span>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={downloadSampleExcelTemplate}
              className="text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Download sample .xlsx
            </button>
            <button
              type="button"
              onClick={triggerUpload}
              className="font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
            >
              Upload your file →
            </button>
          </div>
        </div>
      )}

      {/* Upload Error Alert */}
      {uploadError && (
        <div className="px-4 sm:px-6 pt-4">
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-md px-4 py-2.5 flex items-center justify-between gap-4 text-xs text-red-800"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="font-medium hover:text-red-950 whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-6 py-4 w-full">
        {isParsing ? (
          <div className="bg-white border border-slate-200 rounded-lg px-6 py-20 text-center text-sm text-slate-600">
            Reading Excel file and aggregating monthly quantities...
          </div>
        ) : !dataset ? (
          <EmptyDatasetState
            title="Upload your sales Excel file"
            description="Drop an Excel (.xlsx, .xls) or CSV file anywhere on this page using your fixed column format (B: DD/MM/YYYY Date, D: Customer, E: Consignee, F: Barcode, G: Product Name, H: SKU Packing, I: Qty, J: Unit Price, M: Destination). One-off analysis—nothing is stored."
            primaryActionLabel="Upload Excel File"
            onTriggerUpload={triggerUpload}
            onLoadSample={handleLoadSample}
          />
        ) : !splitResult || splitResult.rows.length === 0 ? (
          <EmptyDatasetState
            title="No valid transactions found in this sheet"
            description="Verify that your file places Transaction Date (DD/MM/YYYY) in Column B, SKU Barcode in Column F, and Qty Ordered in Column I—or switch worksheets if your file has multiple tabs."
            primaryActionLabel="Upload Another File"
            onTriggerUpload={triggerUpload}
            onLoadSample={handleLoadSample}
          />
        ) : (
          <MonthlySplitTable
            allMonths={splitResult.months}
            selectedMonthKeys={effectiveSelectedMonthKeys}
            rows={sortedRows}
            totalUnfilteredRowCount={resolvedRows.length}
            consigneeOptions={consigneeOptions}
            selectedConsignees={effectiveSelectedConsignees}
            portOptions={portOptions}
            selectedPorts={effectiveSelectedPorts}
            sortKey={sortKey}
            sortDir={sortDir}
            sheetNames={dataset.sheetNames}
            activeSheet={dataset.activeSheet}
            selectedRowKeys={selectedRowKeys}
            mergeGroupCount={mergeGroups.length}
            colorCodeEnabled={colorCodeEnabled}
            onToggleColorCode={() => setColorCodeEnabled((v) => !v)}
            onToggleConsignee={handleToggleConsignee}
            onSelectAllConsignees={() => setSelectedConsignees(null)}
            onClearConsignees={() => setSelectedConsignees([])}
            onTogglePort={handleTogglePort}
            onSelectAllPorts={() => setSelectedPorts(null)}
            onClearPorts={() => setSelectedPorts([])}
            onResetSlicers={handleResetSlicers}
            onToggleSelectRow={handleToggleSelectRow}
            onClearSelectedRows={handleClearSelectedRows}
            onOpenCombineModal={handleOpenCombineModal}
            onEditMergeGroup={handleEditMergeGroup}
            onToggleMonth={handleToggleMonth}
            onSelectAllMonths={handleSelectAllMonths}
            onClearSelectedMonths={handleClearSelectedMonths}
            onSelectSheet={handleSelectSheet}
            onSort={handleSort}
            onChangePriority={handleChangePriority}
            onInspectCell={(row, month) => setInspectedCell({ row, month })}
            onClearData={handleClearData}
          />
        )}
      </main>

      {/* Cell Source-Row Audit Modal */}
      <CellAuditModal
        row={inspectedCell?.row ?? null}
        month={inspectedCell?.month ?? null}
        onClose={() => setInspectedCell(null)}
      />

      {/* Combine Products Modal */}
      {splitResult && (
        <CombineProductsModal
          open={combineModalOpen}
          onClose={() => {
            setCombineModalOpen(false);
            setEditingMergeGroupId(null);
          }}
          baseRows={splitResult.rows}
          mergeGroups={mergeGroups}
          initialSelectedRowKeys={selectedRowKeys}
          editingGroupId={editingMergeGroupId}
          selectedMonths={selectedMonths}
          onSaveMergeGroup={handleSaveMergeGroup}
          onUnmergeGroup={handleUnmergeGroup}
        />
      )}

      {/* Export Modal */}
      {splitResult && (
        <ExportModal
          open={exportModalOpen}
          onClose={() => setExportModalOpen(false)}
          selectedMonths={selectedMonths}
          rows={sortedRows}
          fileName={dataset?.fileName ?? 'Sales_Report'}
          colorCodeEnabled={colorCodeEnabled}
        />
      )}
    </div>
  );
}
