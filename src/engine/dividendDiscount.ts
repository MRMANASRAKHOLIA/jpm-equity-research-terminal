/**
 * Dividend Discount Model (Gordon multi-stage).
 *
 *   V0 = Σ_{t=1..n} D_t / (1+Ke)^t  +  TV / (1+Ke)^n
 *   TV = D_{n+1} / (Ke − g),  D_{n+1} = D_n × (1+g)
 *
 * Validation rules:
 *  - Ke must strictly exceed terminal growth g (else TV is undefined/negative).
 *  - Dividends must be non-negative unless the caller explicitly models an
 *    unusual adjustment (allowNegativeDividends).
 */

export interface DdmInput {
  /** Dividends per share by year, index 0 = year 1. */
  dividendsPerShare: number[];
  costOfEquity: number;
  terminalGrowth: number;
  /** Explicit forecast horizon (defaults to dividends.length). */
  horizonYears?: number;
  allowNegativeDividends?: boolean;
}

export interface DdmResult {
  pvDividends: number;
  terminalValue: number;
  pvTerminalValue: number;
  valuePerShare: number;
  dividendYieldOnPrice: number | null;
  impliedKe: number | null;
  errors: string[];
  valid: boolean;
}

export function validateDdm(input: DdmInput): string[] {
  const errors: string[] = [];
  const { costOfEquity, terminalGrowth, dividendsPerShare } = input;

  if (!Number.isFinite(costOfEquity)) errors.push('Cost of equity must be a finite number.');
  if (!Number.isFinite(terminalGrowth)) errors.push('Terminal growth must be a finite number.');
  if (Number.isFinite(costOfEquity) && Number.isFinite(terminalGrowth) && costOfEquity <= terminalGrowth) {
    errors.push(
      `Cost of equity (${(costOfEquity * 100).toFixed(2)}%) must be greater than terminal growth (${(terminalGrowth * 100).toFixed(2)}%).`,
    );
  }
  if (dividendsPerShare.length === 0) errors.push('At least one forecast dividend is required.');
  if (!input.allowNegativeDividends) {
    const negatives = dividendsPerShare.filter((d) => d < 0);
    if (negatives.length > 0) {
      errors.push('Dividends cannot be negative unless modelled as an explicit unusual adjustment.');
    }
  }
  if (dividendsPerShare.some((d) => !Number.isFinite(d))) {
    errors.push('Dividend stream contains non-finite values.');
  }
  return errors;
}

export function computeDdm(input: DdmInput): DdmResult {
  const errors = validateDdm(input);
  const n = input.horizonYears ?? input.dividendsPerShare.length;
  const ke = input.costOfEquity;
  const g = input.terminalGrowth;

  const empty: DdmResult = {
    pvDividends: 0,
    terminalValue: 0,
    pvTerminalValue: 0,
    valuePerShare: 0,
    dividendYieldOnPrice: null,
    impliedKe: null,
    errors,
    valid: false,
  };

  if (errors.length > 0) return empty;

  let pvDividends = 0;
  for (let t = 1; t <= n; t++) {
    const d = input.dividendsPerShare[t - 1];
    if (d === undefined) {
      return { ...empty, errors: [...errors, `Missing dividend for year ${t}.`] };
    }
    pvDividends += d / (1 + ke) ** t;
  }

  const lastDividend = input.dividendsPerShare[n - 1];
  const terminalValue = (lastDividend * (1 + g)) / (ke - g);
  const pvTerminalValue = terminalValue / (1 + ke) ** n;
  const valuePerShare = pvDividends + pvTerminalValue;

  return {
    pvDividends,
    terminalValue,
    pvTerminalValue,
    valuePerShare,
    dividendYieldOnPrice: valuePerShare > 0 ? lastDividend / valuePerShare : null,
    impliedKe: null,
    errors: [],
    valid: Number.isFinite(valuePerShare),
  };
}

/**
 * Solve the cost of equity that equates a dividend stream to a target price
 * (Newton-free bisection). Returns null when no solution exists in range.
 */
export function solveImpliedKe(dividendsPerShare: number[], targetPrice: number, g: number): number | null {
  if (targetPrice <= 0 || dividendsPerShare.length === 0) return null;
  let lo = g + 0.0001;
  let hi = 1.0;
  const value = (ke: number) =>
    computeDdm({ dividendsPerShare, costOfEquity: ke, terminalGrowth: g }).valuePerShare;
  if (value(lo) < targetPrice) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (value(mid) > targetPrice) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
