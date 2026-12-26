import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { AlertCircle, CheckCircle2, TableProperties, X } from 'lucide-react';
import type { ManualColumnMapping } from '../../types/wrapped';
import { parseTabularRows } from '../../parsers/tabularParser';

interface ColumnMapperModalProps {
  open: boolean;
  fileName: string;
  previewRows: Array<Array<string | number | null>>;
  onOpenChange: (open: boolean) => void;
  onApplyMapping: (mapping: ManualColumnMapping) => void;
}

type AmountMode = 'split' | 'single';

export function ColumnMapperModal({
  open,
  fileName,
  previewRows,
  onOpenChange,
  onApplyMapping,
}: ColumnMapperModalProps) {
  const defaultHeaderIndex = useMemo(() => {
    const idx = previewRows.findIndex(
      (row) => row.filter((c) => c !== null && String(c).trim() !== '').length >= 3
    );
    return idx >= 0 ? idx : 0;
  }, [previewRows]);

  const [headerIndex, setHeaderIndex] = useState(defaultHeaderIndex);
  const [amountMode, setAmountMode] = useState<AmountMode>('split');
  const [dateCol, setDateCol] = useState(0);
  const [descCol, setDescCol] = useState(1);
  const [debitCol, setDebitCol] = useState(2);
  const [creditCol, setCreditCol] = useState(-1);
  const [amountCol, setAmountCol] = useState(2);
  const [typeCol, setTypeCol] = useState(-1);
  const [timeCol, setTimeCol] = useState(-1);
  const [utrCol, setUtrCol] = useState(-1);

  useEffect(() => {
    if (!open) return;
    setHeaderIndex(defaultHeaderIndex);
    const colCount = previewRows[defaultHeaderIndex]?.length || 0;
    setDateCol(colCount > 0 ? 0 : -1);
    setDescCol(colCount > 1 ? 1 : -1);
    setDebitCol(colCount > 2 ? 2 : -1);
    setCreditCol(colCount > 3 ? 3 : -1);
    setAmountCol(colCount > 2 ? 2 : -1);
    setTypeCol(-1);
    setTimeCol(-1);
    setUtrCol(-1);
    setAmountMode(colCount >= 4 ? 'split' : 'single');
  }, [open, defaultHeaderIndex, previewRows]);

  const headerRow = previewRows[headerIndex] || [];
  const maxCols = useMemo(() => {
    let max = headerRow.length;
    for (const r of previewRows.slice(0, 12)) {
      if (r.length > max) max = r.length;
    }
    return max;
  }, [headerRow.length, previewRows]);

  const columnOptions = useMemo(
    () =>
      Array.from({ length: maxCols }, (_, idx) => {
        const raw = headerRow[idx];
        const label = raw !== null && raw !== undefined && String(raw).trim() !== ''
          ? String(raw).trim()
          : '(empty)';
        const trimmed = label.length > 26 ? `${label.slice(0, 25)}…` : label;
        return { value: idx, label: `Col ${idx + 1} — "${trimmed}"` };
      }),
    [headerRow, maxCols]
  );

  const draftMapping: ManualColumnMapping = useMemo(
    () => ({
      headerIndex,
      dateCol,
      descCol,
      debitCol: amountMode === 'split' ? debitCol : -1,
      creditCol: amountMode === 'split' ? creditCol : -1,
      amountCol: amountMode === 'single' ? amountCol : -1,
      typeCol: amountMode === 'single' ? typeCol : -1,
      timeCol,
      utrCol,
    }),
    [headerIndex, dateCol, descCol, amountMode, debitCol, creditCol, amountCol, typeCol, timeCol, utrCol]
  );

  const hasRequiredAmount =
    amountMode === 'split' ? debitCol !== -1 || creditCol !== -1 : amountCol !== -1;
  const isReady = dateCol !== -1 && descCol !== -1 && hasRequiredAmount;

  const sampleResult = useMemo(() => {
    if (!isReady || previewRows.length === 0) return null;
    return parseTabularRows(previewRows, fileName, draftMapping);
  }, [isReady, previewRows, fileName, draftMapping]);

  const sampleValidCount = sampleResult?.transactions.length ?? 0;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm transition-opacity duration-200 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[min(95vw,760px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[24px] border border-outline-variant bg-surface-container shadow-[0_32px_96px_rgba(0,0,0,0.65)] transition-[opacity,transform] duration-200 data-[starting-style]:opacity-0 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[ending-style]:scale-95 focus:outline-none">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-outline-variant px-6 py-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tertiary/15 text-tertiary">
                <TableProperties className="h-5 w-5" />
              </span>
              <div>
                <Dialog.Title className="font-display text-lg font-extrabold text-on-surface">
                  Map Columns — {fileName}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-on-surface-variant">
                  Click the header row below, then match your bank&apos;s columns. Everything stays 100% on-device.
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close
              aria-label="Close column mapper"
              className="press-scale rounded-full p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-5">
            {/* Interactive Row Preview Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface">1. Select header row (click a row)</span>
                <span className="font-mono text-tertiary">Row #{headerIndex + 1} selected</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
                <table className="w-full text-left font-mono text-[11px]">
                  <tbody>
                    {previewRows.slice(0, 12).map((row, rIdx) => {
                      const isHeader = rIdx === headerIndex;
                      return (
                        <tr
                          key={rIdx}
                          onClick={() => setHeaderIndex(rIdx)}
                          className={`cursor-pointer border-b border-outline-variant/40 transition-colors last:border-b-0 ${
                            isHeader
                              ? 'bg-primary-container/60 text-primary font-semibold'
                              : 'text-on-surface-variant hover:bg-surface-container-high/50'
                          }`}
                        >
                          <td className="px-2.5 py-1.5 text-[10px] opacity-70">{rIdx + 1}</td>
                          {Array.from({ length: Math.min(maxCols, 8) }, (_, cIdx) => (
                            <td key={cIdx} className="max-w-[140px] truncate px-2.5 py-1.5">
                              {row[cIdx] !== null && row[cIdx] !== undefined ? String(row[cIdx]) : ''}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Amount Mode Toggle */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-on-surface">2. Match statement columns</span>
                <div className="inline-flex rounded-full border border-outline-variant bg-surface-container-low p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setAmountMode('split')}
                    className={`rounded-full px-3 py-1 cursor-pointer ${
                      amountMode === 'split'
                        ? 'bg-pill-active text-on-pill-active'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Separate Debit &amp; Credit
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountMode('single')}
                    className={`rounded-full px-3 py-1 cursor-pointer ${
                      amountMode === 'single'
                        ? 'bg-pill-active text-on-pill-active'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Single Amount
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-on-surface-variant">Date column *</span>
                  <select
                    value={dateCol}
                    onChange={(e) => setDateCol(Number(e.target.value))}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value={-1}>— Select —</option>
                    {columnOptions.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-on-surface-variant">Description / Narration *</span>
                  <select
                    value={descCol}
                    onChange={(e) => setDescCol(Number(e.target.value))}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value={-1}>— Select —</option>
                    {columnOptions.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>

                {amountMode === 'split' ? (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold text-on-surface-variant">Debit / Withdrawal</span>
                      <select
                        value={debitCol}
                        onChange={(e) => setDebitCol(Number(e.target.value))}
                        className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value={-1}>— None —</option>
                        {columnOptions.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold text-on-surface-variant">Credit / Deposit</span>
                      <select
                        value={creditCol}
                        onChange={(e) => setCreditCol(Number(e.target.value))}
                        className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value={-1}>— None —</option>
                        {columnOptions.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold text-on-surface-variant">Amount column *</span>
                      <select
                        value={amountCol}
                        onChange={(e) => setAmountCol(Number(e.target.value))}
                        className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value={-1}>— Select —</option>
                        {columnOptions.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold text-on-surface-variant">Dr/Cr Type (optional)</span>
                      <select
                        value={typeCol}
                        onChange={(e) => setTypeCol(Number(e.target.value))}
                        className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value={-1}>— Auto-infer —</option>
                        {columnOptions.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-on-surface-variant">Time column (optional)</span>
                  <select
                    value={timeCol}
                    onChange={(e) => setTimeCol(Number(e.target.value))}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value={-1}>— None —</option>
                    {columnOptions.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-semibold text-on-surface-variant">UTR / Reference (optional)</span>
                  <select
                    value={utrCol}
                    onChange={(e) => setUtrCol(Number(e.target.value))}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value={-1}>— Extract from narration —</option>
                    {columnOptions.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Live Validation Preview */}
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                sampleValidCount > 0
                  ? 'border-primary/40 bg-primary-container text-on-primary-container'
                  : 'border-secondary/40 bg-secondary/10 text-secondary'
              }`}
            >
              {sampleValidCount > 0 ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="font-semibold">
                    {sampleValidCount} valid sample rows detected in the first {previewRows.length} rows.
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    No valid rows parsed yet with this mapping — check that your Header Row and Date/Amount columns match.
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-outline-variant px-6 py-4">
            <Dialog.Close className="press-scale rounded-full border border-outline-variant bg-surface-container-high px-4 py-2 text-xs font-semibold text-on-surface cursor-pointer">
              Cancel
            </Dialog.Close>
            <button
              type="button"
              disabled={!isReady}
              onClick={() => {
                onApplyMapping(draftMapping);
                onOpenChange(false);
              }}
              className="press-scale rounded-full bg-primary px-5 py-2 text-xs font-bold text-on-primary disabled:opacity-45 cursor-pointer"
            >
              Apply Mapping &amp; Parse
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
