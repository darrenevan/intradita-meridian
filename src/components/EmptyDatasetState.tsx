import React from 'react';
import { Upload, FileSpreadsheet } from 'lucide-react';
import { downloadSampleExcelTemplate } from '../utils/sampleData';

interface EmptyDatasetStateProps {
  title?: string;
  description?: string;
  primaryActionLabel?: string;
  onTriggerUpload: () => void;
  onLoadSample: () => void;
}

export const EmptyDatasetState: React.FC<EmptyDatasetStateProps> = ({
  title = 'No sales workbook loaded',
  description = 'Upload an Excel (.xlsx, .xls) or CSV file containing order dates, barcodes, and quantities ordered to generate your monthly split matrix and trend visualizations.',
  primaryActionLabel = 'Upload Excel File',
  onTriggerUpload,
  onLoadSample,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-8 py-16 text-center max-w-2xl mx-auto my-8">
      <div className="mx-auto w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 mb-5">
        <FileSpreadsheet className="h-6 w-6" />
      </div>
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
        {description}
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          <Upload className="h-4 w-4" />
          <span>{primaryActionLabel}</span>
        </button>

        <button
          type="button"
          onClick={onLoadSample}
          className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          Load Sample Dataset
        </button>

        <button
          type="button"
          onClick={downloadSampleExcelTemplate}
          className="px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          Download .xlsx Template
        </button>
      </div>
    </div>
  );
};
