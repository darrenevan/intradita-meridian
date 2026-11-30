import React, { useState } from 'react';
import { Upload, Download } from 'lucide-react';
import MERIDIAN_LOGO_SRC from '../assets/images/meridian_logo_icon_1796030468343.jpg';

interface TopBarProps {
  fileName: string | null;
  isSample: boolean;
  rowCount: number;
  selectedMonthCount: number;
  totalMonthCount: number;
  hasData: boolean;
  onTriggerUpload: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  fileName,
  isSample,
  rowCount,
  selectedMonthCount,
  totalMonthCount,
  hasData,
  onTriggerUpload,
  onOpenExport,
}) => {
  const [logoError, setLogoError] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-15 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-6">
      {/* Left: Pictorial Logo Mark + Active File Context */}
      <div className="flex items-center gap-4 min-w-0">
        <div
          className="h-9 w-9 rounded-md overflow-hidden shrink-0 flex items-center justify-center bg-white"
          title="Meridian"
          aria-label="Meridian"
        >
          {!logoError ? (
            <img
              src={MERIDIAN_LOGO_SRC}
              alt="Meridian"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-9 w-9 object-contain"
            />
          ) : (
            <svg
              viewBox="0 0 36 36"
              className="h-8 w-8"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="18" cy="18" r="14" stroke="#1D4ED8" strokeWidth="3" />
              <path
                d="M27.5 10.5C25.5 20.5 19.5 27 11.5 28.5"
                stroke="#1D4ED8"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M18 11.5L20 16L24.5 18L20 20L18 24.5L16 20L11.5 18L16 16L18 11.5Z"
                stroke="#0F172A"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>

        {fileName && (
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 min-w-0 border-l border-slate-200 pl-4">
            <span className="font-medium text-slate-800 truncate max-w-[260px]" title={fileName}>
              {fileName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
              {rowCount.toLocaleString()} rows
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
              {selectedMonthCount}/{totalMonthCount} months
            </span>
            {isSample && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400 whitespace-nowrap shrink-0">Sample</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Right: Upload Excel & Export Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <Upload className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <span>Upload Excel</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          disabled={!hasData}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Export Sheets</span>
        </button>
      </div>
    </header>
  );
};
