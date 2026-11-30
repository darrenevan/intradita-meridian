import React, { useEffect, useMemo, useState } from 'react';
import { X, Merge, Search, Unlink, Pencil, AlertTriangle } from 'lucide-react';
import { MonthColumn, OutputTableRow, ProductMergeGroup } from '../types/sales';
import {
  computeRoundedUpMonthlyAvg,
  computeSuggestedPriority,
} from '../utils/excelParser';

interface CombineProductsModalProps {
  open: boolean;
  onClose: () => void;
  baseRows: OutputTableRow[];
  mergeGroups: ProductMergeGroup[];
  initialSelectedRowKeys: string[];
  editingGroupId: string | null;
  selectedMonths: MonthColumn[];
  onSaveMergeGroup: (group: ProductMergeGroup) => void;
  onUnmergeGroup: (groupId: string) => void;
}

function getLatestActiveMonthKey(row: OutputTableRow): string {
  let latest = '';
  for (const [mKey, qty] of Object.entries(row.monthlyQty)) {
    if (qty > 0 && mKey > latest) {
      latest = mKey;
    }
  }
  return latest;
}

export const CombineProductsModal: React.FC<CombineProductsModalProps> = ({
  open,
  onClose,
  baseRows,
  mergeGroups,
  initialSelectedRowKeys,
  editingGroupId,
  selectedMonths,
  onSaveMergeGroup,
  onUnmergeGroup,
}) => {
  const [activeTab, setActiveTab] = useState<'combine' | 'manage'>('combine');
  const [activeEditId, setActiveEditId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pickedKeys, setPickedKeys] = useState<string[]>([]);
  const [primaryKey, setPrimaryKey] = useState<string>('');
  const [targetBarcode, setTargetBarcode] = useState<string>('');
  const [targetProductFullName, setTargetProductFullName] = useState<string>('');

  const baseByKey = useMemo(() => {
    const map = new Map<string, OutputTableRow>();
    baseRows.forEach((r) => map.set(r.rowKey, r));
    return map;
  }, [baseRows]);

  const selectedMonthKeys = useMemo(
    () => selectedMonths.map((m) => m.key),
    [selectedMonths]
  );

  // Keys belonging to OTHER merge groups (not the one currently being edited)
  const lockedByOtherGroup = useMemo(() => {
    const map = new Map<string, ProductMergeGroup>();
    for (const g of mergeGroups) {
      if (g.id === activeEditId) continue;
      for (const key of g.sourceRowKeys) {
        map.set(key, g);
      }
    }
    return map;
  }, [mergeGroups, activeEditId]);

  const loadGroupForEditing = (group: ProductMergeGroup) => {
    setActiveTab('combine');
    setActiveEditId(group.id);
    setPickedKeys([...group.sourceRowKeys]);
    setPrimaryKey(group.primaryRowKey);
    setTargetBarcode(group.targetBarcode);
    setTargetProductFullName(group.targetProductFullName);
    setSearchQuery('');
  };

  useEffect(() => {
    if (!open) return;

    if (editingGroupId) {
      const existing = mergeGroups.find((g) => g.id === editingGroupId);
      if (existing) {
        loadGroupForEditing(existing);
        return;
      }
    }

    // Expand any pre-selected keys (including already-merged table rows)
    const expandedKeys: string[] = [];
    const seen = new Set<string>();
    let absorbedEditId: string | null = null;

    for (const key of initialSelectedRowKeys) {
      if (key.startsWith('merge:')) {
        const gId = key.slice('merge:'.length);
        const foundGroup = mergeGroups.find((g) => g.id === gId);
        if (foundGroup) {
          if (!absorbedEditId) absorbedEditId = foundGroup.id;
          for (const srcKey of foundGroup.sourceRowKeys) {
            if (!seen.has(srcKey) && baseByKey.has(srcKey)) {
              seen.add(srcKey);
              expandedKeys.push(srcKey);
            }
          }
        }
      } else if (!seen.has(key) && baseByKey.has(key)) {
        seen.add(key);
        expandedKeys.push(key);
      }
    }

    setActiveTab('combine');
    setActiveEditId(absorbedEditId);
    setSearchQuery('');
    setPickedKeys(expandedKeys);

    if (expandedKeys.length > 0) {
      // Prefer the SKU with the most recent active transaction month (typical for updated packing)
      const pickedRowsList = expandedKeys
        .map((k) => baseByKey.get(k))
        .filter((r): r is OutputTableRow => Boolean(r));
      const mostRecent = [...pickedRowsList].sort((a, b) =>
        getLatestActiveMonthKey(b).localeCompare(getLatestActiveMonthKey(a))
      )[0];
      if (mostRecent) {
        setPrimaryKey(mostRecent.rowKey);
        setTargetBarcode(mostRecent.barcode);
        setTargetProductFullName(mostRecent.productFullName);
      }
    } else {
      setPrimaryKey('');
      setTargetBarcode('');
      setTargetProductFullName('');
    }
  }, [open, editingGroupId, initialSelectedRowKeys, mergeGroups, baseByKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const pickedRows = useMemo(
    () =>
      pickedKeys
        .map((k) => baseByKey.get(k))
        .filter((r): r is OutputTableRow => Boolean(r)),
    [pickedKeys, baseByKey]
  );

  // Ensure primaryKey stays valid if user unchecks the current primary row
  useEffect(() => {
    if (pickedRows.length === 0) {
      if (primaryKey !== '') {
        setPrimaryKey('');
        setTargetBarcode('');
        setTargetProductFullName('');
      }
      return;
    }
    if (!pickedRows.some((r) => r.rowKey === primaryKey)) {
      const mostRecent = [...pickedRows].sort((a, b) =>
        getLatestActiveMonthKey(b).localeCompare(getLatestActiveMonthKey(a))
      )[0];
      setPrimaryKey(mostRecent.rowKey);
      setTargetBarcode(mostRecent.barcode);
      setTargetProductFullName(mostRecent.productFullName);
    }
  }, [pickedRows, primaryKey]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pickedSet = new Set(pickedKeys);

    const list = baseRows.filter((row) => {
      if (!q) return true;
      return (
        row.productFullName.toLowerCase().includes(q) ||
        row.barcode.toLowerCase().includes(q) ||
        row.customerName.toLowerCase().includes(q) ||
        row.consigneeName.toLowerCase().includes(q) ||
        row.port.toLowerCase().includes(q)
      );
    });

    // Show currently picked rows at top for immediate visibility
    return [...list].sort((a, b) => {
      const aPicked = pickedSet.has(a.rowKey) ? 0 : 1;
      const bPicked = pickedSet.has(b.rowKey) ? 0 : 1;
      if (aPicked !== bPicked) return aPicked - bPicked;
      const custCmp = a.customerName.localeCompare(b.customerName);
      if (custCmp !== 0) return custCmp;
      const portCmp = a.port.localeCompare(b.port);
      if (portCmp !== 0) return portCmp;
      return a.productFullName.localeCompare(b.productFullName);
    });
  }, [baseRows, searchQuery, pickedKeys]);

  const spansMultipleCustomers = useMemo(() => {
    if (pickedRows.length < 2) return false;
    const keys = new Set(
      pickedRows.map(
        (r) =>
          `${r.customerName.toLowerCase()}||${r.consigneeName.toLowerCase()}||${r.port.toLowerCase()}`
      )
    );
    return keys.size > 1;
  }, [pickedRows]);

  const uniqueBarcodes = useMemo(() => {
    const set = new Set<string>();
    pickedRows.forEach((r) => {
      if (r.barcode) set.add(r.barcode);
    });
    return Array.from(set);
  }, [pickedRows]);

  // Live combined preview metrics
  const previewMetrics = useMemo(() => {
    const combinedMonthlyQty: Record<string, number> = {};
    for (const row of pickedRows) {
      for (const [mKey, qty] of Object.entries(row.monthlyQty)) {
        combinedMonthlyQty[mKey] = (combinedMonthlyQty[mKey] ?? 0) + qty;
      }
    }
    const activeMonths = selectedMonths
      .map((m) => ({
        month: m,
        qty: combinedMonthlyQty[m.key] ?? 0,
      }))
      .filter((entry) => entry.qty > 0);
    const totalQty = activeMonths.reduce((acc, e) => acc + e.qty, 0);
    const monthlyAverage = computeRoundedUpMonthlyAvg(
      combinedMonthlyQty,
      selectedMonthKeys
    );
    const suggested = computeSuggestedPriority(
      combinedMonthlyQty,
      selectedMonthKeys
    );
    return { activeMonths, totalQty, monthlyAverage, suggested };
  }, [pickedRows, selectedMonths, selectedMonthKeys]);

  if (!open) return null;

  const togglePickRow = (rowKey: string) => {
    setPickedKeys((prev) =>
      prev.includes(rowKey)
        ? prev.filter((k) => k !== rowKey)
        : [...prev, rowKey]
    );
  };

  const handleSelectPrimary = (row: OutputTableRow) => {
    setPrimaryKey(row.rowKey);
    setTargetBarcode(row.barcode);
    setTargetProductFullName(row.productFullName);
  };

  const canConfirm =
    pickedRows.length >= 2 &&
    primaryKey !== '' &&
    targetBarcode.trim() !== '' &&
    targetProductFullName.trim() !== '';

  const handleConfirm = () => {
    if (!canConfirm) return;
    const groupId =
      activeEditId ??
      `grp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    onSaveMergeGroup({
      id: groupId,
      sourceRowKeys: pickedRows.map((r) => r.rowKey),
      primaryRowKey: primaryKey,
      targetBarcode: targetBarcode.trim(),
      targetProductFullName: targetProductFullName.trim(),
    });
    onClose();
  };

  const startNewCombine = () => {
    setActiveTab('combine');
    setActiveEditId(null);
    setPickedKeys([]);
    setPrimaryKey('');
    setTargetBarcode('');
    setTargetProductFullName('');
    setSearchQuery('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="combine-products-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-white border border-slate-200 rounded-lg shadow-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="combine-products-title"
              className="text-base font-semibold text-slate-900"
            >
              Combine Products (Updated Packing / Barcode)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Merge two or more product rows, keep the packing and barcode you want, and automatically sum monthly quantities and recalculate averages.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close combine products modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tab Bar (only shown when existing merge groups exist) */}
        {mergeGroups.length > 0 && (
          <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('combine')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'combine'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {activeEditId ? 'Edit Combined Product' : 'Combine Products'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'manage'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Combined Groups ({mergeGroups.length})
              </button>
            </div>
            {activeEditId && activeTab === 'combine' && (
              <button
                type="button"
                onClick={startNewCombine}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                + Combine different products
              </button>
            )}
          </div>
        )}

        {/* Body */}
        {activeTab === 'manage' ? (
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 data-grid-scroll">
            {mergeGroups.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No combined products yet.
              </div>
            ) : (
              mergeGroups.map((group) => {
                const members = group.sourceRowKeys
                  .map((k) => baseByKey.get(k))
                  .filter((r): r is OutputTableRow => Boolean(r));
                const primary =
                  members.find((m) => m.rowKey === group.primaryRowKey) ??
                  members[0];
                return (
                  <div
                    key={group.id}
                    className="border border-slate-200 rounded-md p-4 bg-white"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">
                          {group.targetProductFullName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono tabular-nums text-slate-700">
                            {group.targetBarcode}
                          </span>
                          {primary && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{primary.customerName}</span>
                              <span aria-hidden="true">·</span>
                              <span>{primary.consigneeName}</span>
                              {primary.port && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{primary.port}</span>
                                </>
                              )}
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{members.length} SKUs combined</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadGroupForEditing(group)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onUnmergeGroup(group.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 whitespace-nowrap shrink-0"
                        >
                          <Unlink className="h-3.5 w-3.5" />
                          <span>Unmerge</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1">
                      <div className="text-[11px] font-medium text-slate-500">
                        Source rows included
                      </div>
                      {members.map((m) => (
                        <div
                          key={m.rowKey}
                          className="text-xs text-slate-700 flex items-center justify-between gap-3"
                        >
                          <span className="truncate">{m.productFullName}</span>
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            {m.barcode}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5 data-grid-scroll">
            {/* Step 1: Select 2+ products */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-2">
                <label
                  htmlFor="combine-sku-search"
                  className="text-xs font-semibold text-slate-800"
                >
                  1. Select products to combine ({pickedRows.length} selected)
                </label>
                {pickedRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickedKeys([])}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Clear selection
                  </button>
                )}
              </div>

              <div className="relative mb-2">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="combine-sku-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find by product name, packing, barcode, consignee, or port..."
                  className="w-full h-9 pl-8 pr-3 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                />
              </div>

              <div className="border border-slate-200 rounded-md max-h-48 overflow-y-auto divide-y divide-slate-100 data-grid-scroll">
                {filteredCandidates.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    No matching products found.
                  </div>
                ) : (
                  filteredCandidates.map((row) => {
                    const checked = pickedKeys.includes(row.rowKey);
                    const otherGroup = lockedByOtherGroup.get(row.rowKey);
                    const disabled = Boolean(otherGroup);
                    const rowTotal = selectedMonthKeys.reduce(
                      (sum, mk) => sum + (row.monthlyQty[mk] ?? 0),
                      0
                    );

                    return (
                      <label
                        key={row.rowKey}
                        className={`flex items-center gap-3 px-3 py-2 text-xs transition-colors ${
                          disabled
                            ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                            : checked
                            ? 'bg-blue-50/70 text-slate-900 cursor-pointer'
                            : 'bg-white hover:bg-slate-50 text-slate-800 cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => togglePickRow(row.rowKey)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium truncate">
                            {row.productFullName}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                            <span className="font-mono tabular-nums">
                              {row.barcode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{row.customerName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{row.consigneeName}</span>
                            {row.port && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{row.port}</span>
                              </>
                            )}
                            {otherGroup && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-700">
                                  In another combined group
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="font-mono tabular-nums text-slate-600 shrink-0 text-right">
                          {rowTotal > 0 ? `${rowTotal.toLocaleString()} qty` : '0 qty'}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Step 2: Choose which packing / barcode to keep */}
            {pickedRows.length >= 2 && (
              <div>
                <div className="text-xs font-semibold text-slate-800 mb-2">
                  2. Choose which packing &amp; barcode to keep
                </div>

                {spansMultipleCustomers && (
                  <div className="mb-2.5 px-3 py-2 bg-amber-50 border border-amber-200 rounded-md flex items-center gap-2 text-xs text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>
                      Selected rows belong to different customers, consignees, or ports. The combined row will use the Customer, Consignee &amp; Port from the product you choose to keep below.
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  {pickedRows.map((row) => {
                    const isPrimary = row.rowKey === primaryKey;
                    const latestMonth = getLatestActiveMonthKey(row);
                    return (
                      <label
                        key={row.rowKey}
                        className={`flex items-start gap-3 px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                          isPrimary
                            ? 'bg-blue-50/70 border-blue-600'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="keep-primary-sku"
                          checked={isPrimary}
                          onChange={() => handleSelectPrimary(row)}
                          className="mt-0.5 h-3.5 w-3.5 text-blue-700 border-slate-300 focus:ring-blue-700 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900">
                            {row.productFullName}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-mono tabular-nums text-slate-800">
                              {row.barcode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{row.customerName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{row.consigneeName}</span>
                            {row.port && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{row.port}</span>
                              </>
                            )}
                            {latestMonth && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-slate-500">
                                  Latest: {latestMonth}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Optional mix-and-match / edit kept barcode & full name */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="kept-barcode-select"
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      Kept Barcode
                    </label>
                    {uniqueBarcodes.length > 1 ? (
                      <select
                        id="kept-barcode-select"
                        value={targetBarcode}
                        onChange={(e) => setTargetBarcode(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      >
                        {uniqueBarcodes.map((bc) => (
                          <option key={bc} value={bc}>
                            {bc}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="kept-barcode-select"
                        type="text"
                        value={targetBarcode}
                        onChange={(e) => setTargetBarcode(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="kept-product-name-input"
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      Kept Product Full Name (with Packing)
                    </label>
                    <input
                      id="kept-product-name-input"
                      type="text"
                      value={targetProductFullName}
                      onChange={(e) => setTargetProductFullName(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Live Combined Sum & Monthly Average Preview */}
            {pickedRows.length >= 2 && (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                  <span className="text-xs font-semibold text-slate-800">
                    Combined Output Preview
                  </span>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span>
                      Total Qty:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {previewMetrics.totalQty.toLocaleString()}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Monthly Average Ordered:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {previewMetrics.monthlyAverage > 0
                          ? previewMetrics.monthlyAverage.toLocaleString()
                          : '—'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Suggested Priority:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {previewMetrics.suggested.priority}
                      </strong>
                    </span>
                  </div>
                </div>

                {previewMetrics.activeMonths.length === 0 ? (
                  <div className="pt-2.5 text-xs text-slate-500">
                    No quantities ordered in the currently selected months.
                  </div>
                ) : (
                  <div className="pt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {previewMetrics.activeMonths.map(({ month, qty }) => (
                      <div key={month.key} className="flex items-center gap-1.5">
                        <span className="text-slate-500">{month.shortLabel}:</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {qty.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          {activeTab === 'manage' ? (
            <>
              <span className="text-xs text-slate-500">
                Unmerging immediately restores the original separate rows and quantities.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                {activeEditId && (
                  <button
                    type="button"
                    onClick={() => {
                      onUnmergeGroup(activeEditId);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800 whitespace-nowrap"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    <span>Unmerge this group</span>
                  </button>
                )}
                {!activeEditId && (
                  <span className="text-xs text-slate-500">
                    {pickedRows.length < 2
                      ? 'Select at least 2 products to combine.'
                      : 'Monthly sums, averages, and priority will update automatically.'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  <Merge className="h-3.5 w-3.5" />
                  <span>
                    {activeEditId
                      ? 'Save Combined Product'
                      : `Combine ${pickedRows.length >= 2 ? pickedRows.length : ''} Products`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
