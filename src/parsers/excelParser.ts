import * as XLSX from 'xlsx';
import type {
  ManualColumnMapping,
  ParseDiagnostics,
  ParsedStatementResult,
  StatementSource,
  TransactionRecord,
} from '../types/wrapped';
import { computeDateSpan, parseTabularRows, type RowArray } from './tabularParser';

export async function parseExcelFile(
  file: File,
  manualMapping?: ManualColumnMapping
): Promise<ParsedStatementResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const allTransactions: TransactionRecord[] = [];
  let detectedSource: StatementSource = 'bank_csv';
  const warnings: string[] = [];

  let totalRowsScanned = 0;
  let skippedCount = 0;
  const skippedSamples: string[] = [];
  let needsMapping = false;
  let fallbackPreviewRows: Array<Array<string | number | null>> | undefined;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<RowArray>(sheet, { header: 1, raw: true, defval: '' });
    if (rows.length < 2) continue;
    const parsed = parseTabularRows(rows, file.name, manualMapping);
    if (parsed.transactions.length > 0) {
      allTransactions.push(...parsed.transactions);
      detectedSource = parsed.detectedSource;
      if (parsed.diagnostics) {
        totalRowsScanned += parsed.diagnostics.totalRowsScanned;
        skippedCount += parsed.diagnostics.skippedCount;
        for (const s of parsed.diagnostics.skippedSamples) {
          if (skippedSamples.length < 5) skippedSamples.push(s);
        }
      }
    } else {
      if (parsed.needsColumnMapping) {
        needsMapping = true;
        if (!fallbackPreviewRows && parsed.previewRows) {
          fallbackPreviewRows = parsed.previewRows;
        }
      }
      if (parsed.warnings.length > 0) {
        warnings.push(...parsed.warnings);
      }
    }
  }

  if (allTransactions.length === 0 && needsMapping) {
    return {
      transactions: [],
      detectedSource,
      warnings: warnings.length > 0 ? [warnings[0]] : ['Could not auto-detect spreadsheet columns.'],
      needsColumnMapping: true,
      previewRows: fallbackPreviewRows,
    };
  }

  const diagnostics: ParseDiagnostics = {
    totalRowsScanned,
    parsedCount: allTransactions.length,
    skippedCount,
    skippedSamples,
    dateSpan: computeDateSpan(allTransactions),
  };

  return {
    transactions: allTransactions,
    detectedSource,
    diagnostics,
    warnings: allTransactions.length > 0 ? [] : warnings,
  };
}
