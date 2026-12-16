import type { FiscalPeriod, NumberDisplay, PeriodType } from '../types';

export interface FormatOptions {
  display?: NumberDisplay;
  decimals?: number;
  pctDecimals?: number;
}

const DEFAULTS: Required<FormatOptions> = {
  display: 'MILLIONS',
  decimals: 0,
  pctDecimals: 1,
};

/** Convert USD millions to the selected display unit. */
function scale(value: number, display: NumberDisplay): number {
  switch (display) {
    case 'FULL':
      return value * 1_000_000;
    case 'BILLIONS':
      return value / 1_000;
    case 'MILLIONS':
    default:
      return value;
  }
}

/**
 * Format a numeric financial value.
 * Negative values are rendered in parentheses, per institutional convention.
 * Returns '—' for null / undefined / non-finite values.
 */
export function fmtNumber(value: number | null | undefined, opts: FormatOptions = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const { display, decimals } = { ...DEFAULTS, ...opts };
  const v = scale(value, display);
  const abs = Math.abs(v);
  const body = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return v < 0 ? `(${body})` : body;
}

/** Format a ratio expressed as a decimal (0.085 → "8.5%"). */
export function fmtPct(value: number | null | undefined, opts: FormatOptions = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const { pctDecimals } = { ...DEFAULTS, ...opts };
  const body = (value * 100).toLocaleString('en-US', {
    minimumFractionDigits: pctDecimals,
    maximumFractionDigits: pctDecimals,
  });
  return `${body}%`;
}

/** Format a percentage-point number already expressed in percent (8.5 → "8.5%"). */
export function fmtPctPoints(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const body = value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${body}%`;
}

/** Format a per-share dollar value. */
export function fmtUsd(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const body = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${value < 0 ? '(' : ''}$${body}${value < 0 ? ')' : ''}`;
}

/** Format a ratio multiplier (12.4 → "12.4x"). */
export function fmtMultiple(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}x`;
}

/** Signed change with colour class: 'pos' | 'neg' | 'flat'. */
export function changeClass(current: number | null | undefined, previous: number | null | undefined): string {
  if (current == null || previous == null) return 'text-terminal-dim';
  if (current > previous) return 'pos';
  if (current < previous) return 'neg';
  return 'text-terminal-muted';
}

/** Absolute + percent change between two values (percent null when base is 0). */
export function computeChange(
  current: number | null | undefined,
  previous: number | null | undefined,
): { abs: number | null; pct: number | null } {
  if (current == null || previous == null) return { abs: null, pct: null };
  const abs = current - previous;
  const pct = previous === 0 ? null : abs / Math.abs(previous);
  return { abs, pct };
}

export function periodLabel(p: FiscalPeriod): string {
  return p;
}

export function periodTypeLabel(t: PeriodType): string {
  return t === 'ACTUAL' ? 'ACTUAL' : t === 'ESTIMATE' ? 'ESTIMATE' : 'FORECAST';
}

/** Safe division — returns null for 0/0 or x/0 instead of Infinity/NaN. */
export function safeDiv(numerator: number | null | undefined, denominator: number | null | undefined): number | null {
  if (numerator == null || denominator == null) return null;
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return null;
  if (denominator === 0) return null;
  const r = numerator / denominator;
  return Number.isFinite(r) ? r : null;
}

export function safeGrowth(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current == null || previous == null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

export function round(value: number, decimals = 2): number {
  const shifted = Number(`${value}e${decimals}`);
  const rounded = Math.round(shifted);
  return Number(`${rounded}e-${decimals}`);
}
