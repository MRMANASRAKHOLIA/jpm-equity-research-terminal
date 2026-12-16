import { describe, it, expect } from 'vitest';
import {
  fmtNumber,
  fmtPct,
  fmtUsd,
  fmtMultiple,
  computeChange,
  changeClass,
  safeDiv,
  safeGrowth,
  round,
} from '../utils/format';
import { periodType, periodYear, isActual } from '../types';

describe('Number formatting', () => {
  it('renders negatives in parentheses', () => {
    expect(fmtNumber(-165_000)).toBe('(165,000)');
    expect(fmtNumber(165_000)).toBe('165,000');
    expect(fmtNumber(0)).toBe('0');
  });

  it('returns an em dash for null/undefined/NaN/Infinity', () => {
    expect(fmtNumber(null)).toBe('—');
    expect(fmtNumber(undefined)).toBe('—');
    expect(fmtNumber(NaN)).toBe('—');
    expect(fmtNumber(Infinity)).toBe('—');
  });

  it('respects display unit scaling', () => {
    expect(fmtNumber(1_500, { display: 'BILLIONS', decimals: 1 })).toBe('1.5');
    expect(fmtNumber(1_500, { display: 'MILLIONS' })).toBe('1,500');
    expect(fmtNumber(1_500, { display: 'FULL' })).toBe('1,500,000,000');
  });

  it('respects decimal precision', () => {
    expect(fmtNumber(1234.5678, { decimals: 2 })).toBe('1,234.57');
    expect(fmtNumber(-1234.5, { decimals: 1 })).toBe('(1,234.5)');
  });

  it('formats percentages, USD and multiples', () => {
    expect(fmtPct(0.1325)).toBe('13.3%'); // default 1 decimal, rounds
    expect(fmtPct(0.1325, { pctDecimals: 2 })).toBe('13.25%');
    expect(fmtPct(-0.05)).toBe('-5.0%');
    expect(fmtUsd(117.456)).toBe('$117.46');
    expect(fmtUsd(-3.5)).toBe('($3.50)');
    expect(fmtMultiple(12.34)).toBe('12.3x');
    expect(fmtPct(null)).toBe('—');
    expect(fmtUsd(null)).toBe('—');
    expect(fmtMultiple(null)).toBe('—');
  });

  it('computes changes and colour classes', () => {
    expect(computeChange(120, 100)).toEqual({ abs: 20, pct: 0.2 });
    expect(computeChange(80, 100)).toEqual({ abs: -20, pct: -0.2 });
    expect(computeChange(10, 0)).toEqual({ abs: 10, pct: null });
    expect(computeChange(null, 100)).toEqual({ abs: null, pct: null });
    expect(changeClass(120, 100)).toBe('pos');
    expect(changeClass(80, 100)).toBe('neg');
    expect(changeClass(100, 100)).toBe('text-terminal-muted');
    expect(changeClass(null, 100)).toBe('text-terminal-dim');
  });

  it('never returns Infinity or NaN from safe helpers', () => {
    expect(safeDiv(10, 0)).toBeNull();
    expect(safeDiv(0, 0)).toBeNull();
    expect(safeDiv(10, 4)).toBe(2.5);
    expect(safeDiv(null, 4)).toBeNull();
    expect(safeGrowth(110, 100)).toBeCloseTo(0.1, 8);
    expect(safeGrowth(10, 0)).toBeNull();
    expect(safeGrowth(10, null)).toBeNull();
    expect(round(1.005, 2)).toBe(1.01);
  });
});

describe('Period helpers', () => {
  it('classifies periods', () => {
    expect(periodType('FY2024')).toBe('ACTUAL');
    expect(periodType('FY2026E')).toBe('ESTIMATE');
    expect(periodType('FY2031E')).toBe('FORECAST');
    expect(isActual('FY2025')).toBe(true);
    expect(isActual('FY2027E')).toBe(false);
    expect(periodYear('FY2030E')).toBe(2030);
  });
});
