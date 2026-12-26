import type { ManualColumnMapping, ParsedStatementResult } from '../types/wrapped';
import { PdfPasswordRequiredError } from './errors';
import { computeDateSpan, parseCsvFile } from './tabularParser';

export { PdfPasswordRequiredError };

function withDefaultDiagnostics(res: ParsedStatementResult): ParsedStatementResult {
  if (res.diagnostics || res.needsColumnMapping) return res;
  return {
    ...res,
    diagnostics: {
      totalRowsScanned: res.transactions.length,
      parsedCount: res.transactions.length,
      skippedCount: 0,
      skippedSamples: [],
      dateSpan: computeDateSpan(res.transactions),
    },
  };
}

export async function parseStatementFile(
  file: File,
  password?: string,
  manualMapping?: ManualColumnMapping
): Promise<ParsedStatementResult> {
  const ext = file.name.toLowerCase().split('.').pop() || '';

  if (ext === 'pdf') {
    const { parsePdfFile } = await import('./pdfParser');
    return withDefaultDiagnostics(await parsePdfFile(file, password));
  }
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    return parseCsvFile(file, manualMapping);
  }
  if (ext === 'xlsx' || ext === 'xls') {
    const { parseExcelFile } = await import('./excelParser');
    return parseExcelFile(file, manualMapping);
  }
  if (ext === 'html' || ext === 'htm' || ext === 'json') {
    const { parseTakeoutFile } = await import('./takeoutParser');
    return withDefaultDiagnostics(await parseTakeoutFile(file));
  }

  throw new Error(
    `Unsupported file type ".${ext}". Please upload PDF, CSV, XLSX, XLS, HTML, or JSON statements.`
  );
}

export function getPasswordHintForFile(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.includes('phonepe')) {
    return 'PhonePe usually uses your 10-digit mobile number.';
  }
  if (lower.includes('paytm')) {
    return 'Paytm usually uses your 10-digit mobile number or registered email.';
  }
  if (lower.includes('hdfc')) {
    return 'HDFC PDFs usually use your Customer ID.';
  }
  if (lower.includes('icici')) {
    return 'ICICI PDFs usually use first 4 letters of your name (lowercase) + DDMM of DOB.';
  }
  if (lower.includes('sbi')) {
    return 'SBI PDFs usually use the last 5 digits of your mobile + DDMMYY of DOB.';
  }
  if (lower.includes('axis')) {
    return 'Axis Bank PDFs usually use first 4 letters of your name (UPPER) + DDMM of DOB.';
  }
  return 'Enter the password used to open this statement PDF (often mobile number, Customer ID, or DOB format).';
}
