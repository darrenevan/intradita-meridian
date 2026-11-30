import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

export interface SlicerOption {
  value: string;
  label?: string;
  count?: number;
}

interface DropdownCheckboxSlicerProps {
  label: string;
  options: SlicerOption[];
  selectedValues: string[];
  onToggleValue: (value: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
}

export const DropdownCheckboxSlicer: React.FC<DropdownCheckboxSlicerProps> = ({
  label,
  options,
  selectedValues,
  onToggleValue,
  onSelectAll,
  onClearAll,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);
  const optionLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of options) {
      map.set(opt.value, opt.label ?? (opt.value || '(Blank)'));
    }
    return map;
  }, [options]);

  const allSelected =
    options.length > 0 && selectedValues.length === options.length;
  const isFiltered = !allSelected;

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const display = opt.label ?? (opt.value || '(Blank)');
      return (
        display.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q)
      );
    });
  }, [options, query]);

  const summaryText = useMemo(() => {
    if (options.length === 0) return 'None';
    if (allSelected) return 'All';
    if (selectedValues.length === 0) return 'None';
    if (selectedValues.length === 1) {
      return optionLabelMap.get(selectedValues[0]) ?? (selectedValues[0] || '(Blank)');
    }
    return `${selectedValues.length} / ${options.length}`;
  }, [options.length, allSelected, selectedValues, optionLabelMap]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
          isFiltered
            ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100/70'
            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        <span className="text-slate-500 font-normal">{label}:</span>
        <span className="max-w-[140px] truncate">{summaryText}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Filter by ${label}`}
          className="absolute left-0 top-full mt-1.5 z-40 w-68 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden"
        >
          {/* Quick Select Actions */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSelectAll}
                disabled={allSelected}
                className="font-medium text-blue-700 hover:text-blue-800 disabled:opacity-40 whitespace-nowrap"
              >
                Select All
              </button>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onClearAll}
                disabled={selectedValues.length === 0}
                className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40 whitespace-nowrap"
              >
                Clear
              </button>
            </div>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
              {selectedValues.length}/{options.length}
            </span>
          </div>

          {/* Search input inside dropdown when list is long */}
          {options.length > 6 && (
            <div className="p-2 border-b border-slate-100">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  className="w-full h-7 pl-7 pr-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-700 focus:border-blue-700"
                />
              </div>
            </div>
          )}

          {/* Checkbox List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 data-grid-scroll">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-5 text-center text-xs text-slate-500">
                No matching options.
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selectedSet.has(opt.value);
                const displayLabel = opt.label ?? (opt.value || '(Blank)');
                return (
                  <label
                    key={opt.value || '__blank__'}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-blue-50/40 text-slate-900 hover:bg-blue-50/80'
                        : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleValue(opt.value)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700 shrink-0 cursor-pointer"
                      />
                      <span
                        className={`truncate ${
                          !opt.value && !opt.label ? 'italic text-slate-400' : ''
                        }`}
                        title={displayLabel}
                      >
                        {displayLabel}
                      </span>
                    </div>
                    {opt.count !== undefined && (
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                        {opt.count.toLocaleString()}
                      </span>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
