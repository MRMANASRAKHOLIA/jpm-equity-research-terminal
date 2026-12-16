/**
 * Import pipeline: CSV/XLSX → raw records → normalised rows → validated
 * preview (duplicates, missing values, invalid numbers) → observations.
 * Supports LONG layout (metricId, period, value) and WIDE layout
 * (metricId, FY2021, FY2022, …).
 */

import * as XLSX from 'xlsx';
import {
  importRowSchema,
  normalisePeriod,
  type ImportIssue,
  type ImportPreview,
  type ImportRow,
  type RawImportRecord,
} from '../schemas/importSchema';
import type { FinancialObservation, FiscalPeriod } from '../../types';
import { metricLabel, METRIC_BY_ID } from '../metricCatalog';
import { ALL_PERIODS } from '../../types';

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

export function parseCsvText(text: string): RawImportRecord[] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (nonEmpty.length < 2) return [];
  const header = nonEmpty[0].map((h) => h.trim());
  return nonEmpty.slice(1).map((r) => {
    const rec: RawImportRecord = {};
    header.forEach((h, i) => {
      rec[h] = (r[i] ?? '').trim();
    });
    return rec;
  });
}

export async function readSpreadsheet(file: File): Promise<{
  records: RawImportRecord[];
  sheets: string[];
  error?: string;
}> {
  try {
    if (file.name.toLowerCase().endsWith('.csv')) {
      const text = await file.text();
      return { records: parseCsvText(text), sheets: [file.name] };
    }
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const first = wb.SheetNames[0];
    if (!first) return { records: [], sheets: [], error: 'Workbook contains no sheets.' };
    const records = XLSX.utils.sheet_to_json<RawImportRecord>(wb.Sheets[first], { defval: '' });
    if (records.length === 0) {
      // SheetJS is lenient: corrupt files often "parse" into an empty sheet
      // instead of throwing, so an empty result must be reported explicitly.
      return {
        records: [],
        sheets: wb.SheetNames,
        error: 'No data rows found in the first sheet — the file may be corrupt, empty, or missing a header row.',
      };
    }
    return { records, sheets: wb.SheetNames };
  } catch (err) {
    return { records: [], sheets: [], error: err instanceof Error ? err.message : 'Could not read file.' };
  }
}

/* ------------------------------------------------------------------ */
/* Layout detection & normalisation                                    */
/* ------------------------------------------------------------------ */

export type ImportLayout = 'LONG' | 'WIDE' | 'UNKNOWN';

const PERIOD_KEY_RE = /^(FY)?\d{2,4}(A|E|F)?$/i;

function pickKey(rec: RawImportRecord, candidates: string[]): string | undefined {
  const keys = Object.keys(rec);
  for (const c of candidates) {
    const hit = keys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === c.toLowerCase());
    if (hit) return hit;
  }
  return undefined;
}

export function detectLayout(records: RawImportRecord[]): ImportLayout {
  if (records.length === 0) return 'UNKNOWN';
  const rec = records[0];
  const metricKey = pickKey(rec, ['metricId', 'metric', 'metricid', 'lineItem', 'item']);
  const periodKey = pickKey(rec, ['period', 'fiscalPeriod', 'year']);
  const valueKey = pickKey(rec, ['value', 'amount', 'figure']);
  if (metricKey && periodKey && valueKey) return 'LONG';
  const keys = Object.keys(rec);
  if (metricKey && keys.some((k) => PERIOD_KEY_RE.test(k) && normalisePeriod(k))) return 'WIDE';
  return 'UNKNOWN';
}

export interface NormaliseOptions {
  ticker: string;
  unit: ImportRow['unit'];
  reportingBasis: ImportRow['reportingBasis'];
  classification: ImportRow['classification'];
  sourceName?: string;
  sourceUrl?: string;
  pageOrTable?: string;
  publicationDate?: string;
  retrievalDate?: string;
}

/** Convert raw records (either layout) into flat long-form records. */
export function toLongRecords(records: RawImportRecord[]): { long: RawImportRecord[]; issues: ImportIssue[] } {
  const layout = detectLayout(records);
  const issues: ImportIssue[] = [];
  if (layout === 'LONG') return { long: records, issues };
  if (layout === 'UNKNOWN') {
    issues.push({
      row: 0,
      field: '_layout',
      severity: 'error',
      message:
        'Could not detect layout. LONG needs columns metricId + period + value; WIDE needs a metric column plus period columns (e.g. FY2021).',
    });
    return { long: [], issues };
  }

  const metricKey = pickKey(records[0], ['metricId', 'metric', 'metricid', 'lineItem', 'item'])!;
  const labelKey = pickKey(records[0], ['label', 'description', 'name', 'metricLabel']);
  const long: RawImportRecord[] = [];

  records.forEach((rec, idx) => {
    const metricId = String(rec[metricKey] ?? '').trim();
    if (!metricId) {
      issues.push({ row: idx + 2, field: metricKey, severity: 'error', message: 'Missing metric id.', record: rec });
      return;
    }
    for (const key of Object.keys(rec)) {
      if (key === metricKey || key === labelKey) continue;
      const period = normalisePeriod(key);
      if (!period) continue;
      long.push({
        ticker: rec['ticker'],
        metricId,
        metricLabel: rec[labelKey ?? ''],
        period: key,
        value: rec[key],
      });
    }
  });

  return { long, issues };
}

/* ------------------------------------------------------------------ */
/* Preview                                                             */
/* ------------------------------------------------------------------ */

export function buildImportPreview(records: RawImportRecord[], opts: NormaliseOptions): ImportPreview {
  const { long, issues: layoutIssues } = toLongRecords(records);
  const valid: ImportRow[] = [];
  const duplicates: ImportIssue[] = [];
  const missing: ImportIssue[] = [];
  const allIssues: ImportIssue[] = [...layoutIssues];
  const seen = new Map<string, number>();
  const validIndex = new Map<string, number>();

  long.forEach((rec, idx) => {
    const rowNo = idx + 2;
    const merged: RawImportRecord = {
      ticker: opts.ticker,
      unit: opts.unit,
      reportingBasis: opts.reportingBasis,
      classification: opts.classification,
      sourceName: opts.sourceName,
      sourceUrl: opts.sourceUrl,
      pageOrTable: opts.pageOrTable,
      publicationDate: opts.publicationDate,
      retrievalDate: opts.retrievalDate ?? new Date().toISOString().slice(0, 10),
      ...rec,
      metricLabel:
        (rec['metricLabel'] as string) ||
        metricLabel(String(rec['metricId'] ?? '')),
    };

    const rawValue = merged['value'];
    const isEmpty = rawValue == null || String(rawValue).trim() === '';
    if (isEmpty) {
      missing.push({
        row: rowNo,
        field: 'value',
        severity: 'warning',
        message: `Missing value for ${merged['metricId']} / ${merged['period']}.`,
        record: rec,
      });
      return;
    }

    const parsed = importRowSchema.safeParse(merged);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        allIssues.push({
          row: rowNo,
          field: issue.path.join('.') || 'value',
          severity: 'error',
          message: issue.message,
          record: rec,
        });
      }
      return;
    }

    const row = parsed.data;
    const dupKey = `${row.ticker}|${row.metricId}|${row.period}`;
    const firstRow = seen.get(dupKey);
    if (firstRow !== undefined) {
      duplicates.push({
        row: rowNo,
        field: 'duplicate',
        severity: 'warning',
        message: `Duplicate record for ${row.metricId} / ${row.period} (first seen row ${firstRow}). The last value wins.`,
        record: rec,
      });
      // Last value wins: replace the earlier row in place.
      const validIdx = validIndex.get(dupKey);
      if (validIdx !== undefined) valid[validIdx] = row;
      else valid.push(row);
    } else {
      seen.set(dupKey, rowNo);
      validIndex.set(dupKey, valid.length);
      valid.push(row);
    }

    if (!METRIC_BY_ID[row.metricId]) {
      allIssues.push({
        row: rowNo,
        field: 'metricId',
        severity: 'warning',
        message: `Metric "${row.metricId}" is not in the catalogue — it will be stored but will not drive statements.`,
        record: rec,
      });
    }
  });

  return {
    valid,
    issues: allIssues,
    duplicates,
    missing,
    rowCount: records.length,
  };
}

/* ------------------------------------------------------------------ */
/* Preview → observations                                              */
/* ------------------------------------------------------------------ */

let obsCounter = 0;

export function previewToObservations(preview: ImportPreview): FinancialObservation[] {
  return preview.valid.map((r) => ({
    id: `obs-${Date.now()}-${obsCounter++}`,
    ticker: r.ticker,
    metricId: r.metricId,
    metricLabel: r.metricLabel || metricLabel(r.metricId),
    period: r.period as FiscalPeriod,
    periodType: (ALL_PERIODS.includes(r.period as FiscalPeriod)
      ? r.period.endsWith('E')
        ? r.period === 'FY2026E'
          ? 'ESTIMATE'
          : 'FORECAST'
        : 'ACTUAL'
      : 'ACTUAL') as FinancialObservation['periodType'],
    value: r.value,
    unit: r.unit,
    reportingBasis: r.reportingBasis,
    classification: r.classification,
    verification: r.sourceName ? 'USER_ATTESTED' : 'UNVERIFIED',
    source: r.sourceName
      ? {
          sourceName: r.sourceName,
          sourceUrl: r.sourceUrl || undefined,
          pageOrTable: r.pageOrTable || undefined,
          publicationDate: r.publicationDate || undefined,
          retrievalDate: r.retrievalDate || undefined,
        }
      : undefined,
  }));
}
