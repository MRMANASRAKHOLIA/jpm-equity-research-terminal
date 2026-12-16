/**
 * Zod schemas for imported financial data (CSV / XLSX / manual entry).
 * Every imported record must validate before it enters the data store.
 */

import { z } from 'zod';
import { ALL_PERIODS, type FiscalPeriod } from '../../types';

export const UNIT_VALUES = ['USD_M', 'USD_B', 'USD', 'RATIO_PCT', 'RATIO_X', 'SHARES_M', 'EPS'] as const;
export const BASIS_VALUES = ['GAAP', 'MANAGED', 'FTE', 'REGULATORY', 'N/A'] as const;
export const CLASSIFICATION_VALUES = [
  'REPORTED_ACTUAL',
  'USER_ENTERED',
  'MODEL_CALCULATED',
  'FORECAST',
  'DEMONSTRATION',
] as const;

/** Accepts FY2024, FY2024E, 2024, 2024A, 2024E, FY24 etc. */
export function normalisePeriod(raw: string): FiscalPeriod | null {
  const s = raw.trim().toUpperCase();
  const m = s.match(/^(?:FY)?(\d{2,4})(A|E|F)?$/);
  if (!m) return null;
  let year = Number(m[1]);
  if (m[1].length === 2) year = 2000 + year;
  const suffix = m[2];
  const candidate = suffix === 'E' || suffix === 'F' ? `FY${year}E` : `FY${year}`;
  const estimateLike = `FY${year}E`;
  if ((ALL_PERIODS as string[]).includes(candidate)) return candidate as FiscalPeriod;
  if ((ALL_PERIODS as string[]).includes(estimateLike)) return estimateLike as FiscalPeriod;
  return null;
}

const numberish = z
  .union([z.number(), z.string()])
  .transform((val, ctx) => {
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Value is not a finite number.' });
        return z.NEVER;
      }
      return val;
    }
    const trimmed = val.trim();
    const parenthesised = /^\(.*\)$/.test(trimmed);
    const cleaned = trimmed.replace(/[(),\s]/g, '').replace(/^-/, '');
    if (cleaned === '' || cleaned === '-' || cleaned.toUpperCase() === 'N/A' || cleaned === '—') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Value is empty or marked N/A.' });
      return z.NEVER;
    }
    const parsed = Number(parenthesised ? `-${cleaned}` : cleaned);
    if (!Number.isFinite(parsed)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Cannot parse "${val}" as a number.` });
      return z.NEVER;
    }
    return parsed;
  });

export const importRowSchema = z.object({
  ticker: z.string().min(1).transform((s) => s.toUpperCase()),
  metricId: z.string().min(1).transform((s) => s.trim()),
  metricLabel: z.string().optional(),
  period: z.string().min(1).transform((val, ctx) => {
    const p = normalisePeriod(val);
    if (!p) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unknown period "${val}".` });
      return z.NEVER;
    }
    return p;
  }),
  value: numberish,
  unit: z.enum(UNIT_VALUES).default('USD_M'),
  reportingBasis: z.enum(BASIS_VALUES).default('GAAP'),
  classification: z.enum(CLASSIFICATION_VALUES).default('USER_ENTERED'),
  sourceName: z.string().optional(),
  sourceUrl: z.string().url().optional().or(z.literal('')),
  pageOrTable: z.string().optional(),
  publicationDate: z.string().optional(),
  retrievalDate: z.string().optional(),
});

export type ImportRow = z.infer<typeof importRowSchema>;

/** Raw record as parsed from a sheet before validation. */
export interface RawImportRecord {
  [key: string]: string | number | null | undefined;
}

export interface ImportIssue {
  row: number;
  field: string;
  message: string;
  severity: 'error' | 'warning';
  record?: RawImportRecord;
}

export interface ImportPreview {
  valid: ImportRow[];
  issues: ImportIssue[];
  duplicates: ImportIssue[];
  missing: ImportIssue[];
  rowCount: number;
}
