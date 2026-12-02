import React from 'react';
import { X } from 'lucide-react';
import { ContributingTransaction, MonthColumn, OutputTableRow } from '../types/sales';

interface CellAuditModalProps {
  row: OutputTableRow | null;
  month: MonthColumn | null;
  onClose: () => void;
}

export const CellAuditModal: React.FC<CellAuditModalProps> = ({
  row,
  month,
  onClose,
}) => {
  if (!row || !month) return null;

  const transactions: ContributingTransaction[] =
    row.monthlyTransactions[month.key] ?? [];
  const totalQty = transactions.reduce((acc, t) => acc + t.qty, 0);
  const isCombinedRow = Boolean(row.mergedSources && row.mergedSources.length > 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cell-audit-title"
    >
      <div className="w-full max-w-3xl max-h-[85vh] bg-white border border-slate-200 rounded-lg shadow-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="cell-audit-title"
              className="text-base font-semibold text-slate-900"
            >
              {month.label} · {totalQty.toLocaleString()} total qty ({transactions.length}{' '}
              {transactions.length === 1 ? 'row' : 'rows'})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {row.customerName} · {row.consigneeName}
              {row.port ? ` · ${row.port}` : ''} ·{' '}
              <span className="font-mono tabular-nums">{row.barcode}</span> · {row.productFullName}
              {isCombinedRow && row.mergedSources
                ? ` · ${row.mergedSources.length} products combined`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction breakdown"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contributing Excel Rows Table */}
        <div className="overflow-y-auto flex-1 data-grid-scroll">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="px-4 py-2.5 whitespace-nowrap">Excel Row</th>
                {isCombinedRow && (
                  <th className="px-4 py-2.5 whitespace-nowrap">Source SKU / Packing</th>
                )}
                <th className="px-4 py-2.5 whitespace-nowrap">Col B (Raw Date)</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Parsed As</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Col I (Qty)</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Col J (Price)</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Col M (Port)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-800">
              {transactions.map((t, idx) => (
                <tr key={`${t.excelRowNumber}-${idx}`} className="hover:bg-slate-50">
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">
                    Row {t.excelRowNumber}
                    {t.isHiddenInExcel ? ' (hidden)' : ''}
                  </td>
                  {isCombinedRow && (
                    <td className="px-4 py-2 font-sans text-slate-700 max-w-[240px]">
                      <div className="truncate font-medium">
                        {t.sourceProductFullName ?? row.productFullName}
                      </div>
                      {t.sourceBarcode && (
                        <div className="font-mono tabular-nums text-[11px] text-slate-500">
                          {t.sourceBarcode}
                        </div>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-2 whitespace-nowrap">
                    {t.rawDateDisplay}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <span>{t.parsedDateISO}</span>
                    <span className="ml-1.5 font-sans text-[11px] text-slate-400">
                      {t.dateFormatNote}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right font-semibold text-slate-900 whitespace-nowrap">
                    {t.qty.toLocaleString()}
                  </td>
                  <td className="px-4 py-2 text-right text-slate-600 whitespace-nowrap">
                    {t.unitPrice !== null
                      ? `${t.unitPrice.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 4,
                        })}${t.currency ? ` ${t.currency}` : ''}`
                      : ''}
                  </td>
                  <td className="px-4 py-2 font-sans text-slate-700 truncate max-w-[160px]">
                    {t.destination}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-200 font-semibold text-slate-900 font-mono tabular-nums">
                <td colSpan={isCombinedRow ? 4 : 3} className="px-4 py-2.5 font-sans">
                  Sum of Column I
                </td>
                <td className="px-4 py-2.5 text-right">
                  {totalQty.toLocaleString()}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Click any monthly quantity cell in the table to verify source Excel rows.</span>
          <button
            type="button"
            onClick={onClose}
            className="font-medium text-slate-700 hover:text-slate-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
