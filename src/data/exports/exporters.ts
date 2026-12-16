/**
 * Data export utilities: CSV, XLSX and JSON, all carrying source metadata.
 */

import * as XLSX from 'xlsx';
import type { FinancialObservation, FiscalPeriod } from '../../types';
import type { StatementRow } from '../../types';

export function downloadFile(filename: string, content: string | Blob, mime = 'text/plain;charset=utf-8'): void {
  const blob = typeof content === 'string' ? new Blob([content], { type: mime }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvEscape = (v: unknown): string => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Export multi-period statement rows to CSV (values as displayed numbers). */
export function statementToCsv(rows: StatementRow[], periods: FiscalPeriod[], meta: string[] = []): string {
  const header = ['Row', 'Kind', 'Formula / Note', ...periods];
  const lines = [meta.map((m) => `# ${m}`).join('\n'), header.map(csvEscape).join(',')];
  for (const row of rows) {
    const cells = [
      row.label,
      row.kind === 'formula' ? 'FORMULA' : 'INPUT',
      row.formula ?? row.note ?? '',
      ...periods.map((p) => {
        const v = row.values[p];
        return v == null ? '' : v;
      }),
    ];
    lines.push(cells.map(csvEscape).join(','));
  }
  return lines.join('\n');
}

export function exportStatementCsv(
  rows: StatementRow[],
  periods: FiscalPeriod[],
  name: string,
  meta: string[] = [],
): void {
  downloadFile(`${name}.csv`, statementToCsv(rows, periods, meta), 'text/csv;charset=utf-8');
}

export function exportStatementXlsx(
  rows: StatementRow[],
  periods: FiscalPeriod[],
  name: string,
  meta: string[] = [],
): void {
  const data: (string | number)[][] = [meta.map((m) => `# ${m}`), ['Row', 'Kind', 'Formula / Note', ...periods]];
  for (const row of rows) {
    data.push([
      row.label,
      row.kind === 'formula' ? 'FORMULA' : 'INPUT',
      row.formula ?? row.note ?? '',
      ...periods.map((p) => row.values[p] ?? ''),
    ]);
  }
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  XLSX.writeFile(wb, `${name}.xlsx`);
}

/** Export observations (with full source attribution) as CSV. */
export function observationsToCsv(obs: FinancialObservation[]): string {
  const header = [
    'ticker',
    'metricId',
    'metricLabel',
    'period',
    'periodType',
    'value',
    'unit',
    'reportingBasis',
    'classification',
    'verification',
    'sourceName',
    'sourceUrl',
    'pageOrTable',
    'publicationDate',
    'retrievalDate',
  ];
  const lines = [header.join(',')];
  for (const o of obs) {
    lines.push(
      [
        o.ticker,
        o.metricId,
        o.metricLabel,
        o.period,
        o.periodType,
        o.value ?? '',
        o.unit,
        o.reportingBasis,
        o.classification,
        o.verification,
        o.source?.sourceName ?? '',
        o.source?.sourceUrl ?? '',
        o.source?.pageOrTable ?? '',
        o.source?.publicationDate ?? '',
        o.source?.retrievalDate ?? '',
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function exportObservationsCsv(obs: FinancialObservation[]): void {
  downloadFile('jr-terminal-observations.csv', observationsToCsv(obs), 'text/csv;charset=utf-8');
}

export function exportObservationsXlsx(obs: FinancialObservation[]): void {
  const header = [
    'ticker', 'metricId', 'metricLabel', 'period', 'periodType', 'value', 'unit',
    'reportingBasis', 'classification', 'verification', 'sourceName', 'sourceUrl',
    'pageOrTable', 'publicationDate', 'retrievalDate',
  ];
  const data = [header, ...obs.map((o) => [
    o.ticker, o.metricId, o.metricLabel, o.period, o.periodType, o.value ?? '', o.unit,
    o.reportingBasis, o.classification, o.verification, o.source?.sourceName ?? '',
    o.source?.sourceUrl ?? '', o.source?.pageOrTable ?? '', o.source?.publicationDate ?? '',
    o.source?.retrievalDate ?? '',
  ])];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'observations');
  XLSX.writeFile(wb, 'jr-terminal-observations.xlsx');
}

export function exportJson(filename: string, data: unknown): void {
  downloadFile(filename, JSON.stringify(data, null, 2), 'application/json');
}

/** Generic table export: columns + rows of primitives. */
export function exportGridCsv(
  filename: string,
  columns: { key: string; label: string }[],
  rows: Record<string, unknown>[],
  meta: string[] = [],
): void {
  const lines = [meta.map((m) => `# ${m}`).join('\n'), columns.map((c) => csvEscape(c.label)).join(',')];
  for (const r of rows) {
    lines.push(columns.map((c) => csvEscape(r[c.key])).join(','));
  }
  downloadFile(filename, lines.join('\n'), 'text/csv;charset=utf-8');
}
