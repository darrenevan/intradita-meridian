import React, { useState } from 'react';
import { X, FileSpreadsheet, FileText, ClipboardCopy, Check } from 'lucide-react';
import { MonthColumn, OutputTableRow } from '../types/sales';
import {
  copyTsvForSheets,
  exportToCsv,
  exportToExcelWorkbook,
} from '../utils/exporters';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  selectedMonths: MonthColumn[];
  rows: OutputTableRow[];
  fileName: string;
  colorCodeEnabled: boolean;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  selectedMonths,
  rows,
  fileName,
  colorCodeEnabled,
}) => {
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleExcelDownload = () => {
    exportToExcelWorkbook(selectedMonths, rows, fileName, colorCodeEnabled);
    setStatusMessage(
      colorCodeEnabled
        ? 'Excel workbook (.xlsx) downloaded with priority row color coding.'
        : 'Excel workbook (.xlsx) downloaded.'
    );
  };

  const handleCsvDownload = () => {
    exportToCsv(selectedMonths, rows, fileName);
    setStatusMessage('Monthly analysis .csv downloaded (plain text, no colors).');
  };

  const handleCopyTsv = async () => {
    await copyTsvForSheets(selectedMonths, rows, colorCodeEnabled);
    setCopiedTsv(true);
    setStatusMessage(
      colorCodeEnabled
        ? 'Copied with priority color coding. Paste directly into Google Sheets or Excel (Ctrl+V / Cmd+V).'
        : 'Copied to clipboard. Paste directly into Google Sheets or Excel (Ctrl+V / Cmd+V).'
    );
    window.setTimeout(() => setCopiedTsv(false), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="export-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Export Monthly Analysis Table
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {rows.length} rows · {selectedMonths.length} selected months · Color Code:{' '}
              {colorCodeEnabled ? 'On' : 'Off'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Export Options */}
        <div className="divide-y divide-slate-200">
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <FileSpreadsheet className="h-5 w-5 text-blue-700 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">
                  Excel Workbook (.xlsx)
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Exports Columns A–I (Customer, Consignee, Port, Priority, Barcode, Product Full Name, Last Price Offered, Currency, Date Offered), your filtered month columns, and Monthly Average Ordered
                  {colorCodeEnabled ? ' with priority row colors applied.' : '.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExcelDownload}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Download .xlsx
            </button>
          </div>

          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <ClipboardCopy className="h-5 w-5 text-slate-600 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">
                  Copy for Google Sheets
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {colorCodeEnabled
                    ? 'Copies formatted table with priority row colors and blank zero cells so you can paste straight into Google Sheets.'
                    : 'Copies tab-separated columns with blank zero cells so you can paste straight into Google Sheets.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyTsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedTsv ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Copied</span>
                </>
              ) : (
                <span>Copy Table</span>
              )}
            </button>
          </div>

          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <FileText className="h-5 w-5 text-slate-600 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">
                  CSV File (.csv)
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Plain-text comma-separated export matching your active filters and sort order (CSV does not support cell colors).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCsvDownload}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Download .csv
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-600 truncate">
            {statusMessage ??
              (colorCodeEnabled
                ? 'Priority colors (green, yellow, red) are included in .xlsx and Google Sheets copy.'
                : 'Exports reflect your active filters, combined products, and priorities without row colors.')}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
