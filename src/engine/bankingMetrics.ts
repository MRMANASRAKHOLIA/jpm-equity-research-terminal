/**
 * Pure banking metric calculations (NII, net yield, loans, deposits, efficiency).
 * All ratios return null on zero/missing denominators — never Infinity or NaN.
 */

export interface RateYieldInput {
  interestIncome: number;
  interestExpense: number;
  /** Period length in days (365/360 for annualisation choice is caller's). */
  periodDays?: number;
  basisDays?: number;
}

/**
 * Annualised net yield = NII / average interest-earning assets × (basisDays / periodDays).
 * Defaults: annual (365/365). Returns null when average assets are 0 or missing.
 */
export function computeNetYield(
  netInterestIncome: number,
  averageInterestEarningAssets: number,
  periodDays = 365,
  basisDays = 365,
): number | null {
  if (!Number.isFinite(netInterestIncome) || !Number.isFinite(averageInterestEarningAssets)) return null;
  if (averageInterestEarningAssets === 0 || periodDays === 0) return null;
  const annualised = (netInterestIncome / averageInterestEarningAssets) * (basisDays / periodDays);
  return Number.isFinite(annualised) ? annualised : null;
}

/** Annualised asset yield = interest income / average earning assets (annualised). */
export function computeAssetYield(
  interestIncome: number,
  averageInterestEarningAssets: number,
  periodDays = 365,
  basisDays = 365,
): number | null {
  return computeNetYield(interestIncome, averageInterestEarningAssets, periodDays, basisDays);
}

/** Annualised funding cost = interest expense / average interest-bearing liabilities. */
export function computeFundingCost(
  interestExpense: number,
  averageInterestBearingLiabilities: number,
  periodDays = 365,
  basisDays = 365,
): number | null {
  return computeNetYield(interestExpense, averageInterestBearingLiabilities, periodDays, basisDays);
}

/** Growth rate between two periods. Null if base is 0/missing. */
export function computeGrowth(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current == null || previous == null || !Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

/** Average of two period-end balances. */
export function averageBalance(beginning: number, ending: number): number {
  return (beginning + ending) / 2;
}

/** Period-average series helper: average of a values array. */
export function averageOf(values: number[]): number | null {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length === 0) return null;
  return valid.reduce((s, v) => s + v, 0) / valid.length;
}

/** Interest-earning assets mix share. Null on zero denominator. */
export function mixShare(part: number, total: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) return null;
  return part / total;
}

export interface SegmentResult {
  netRevenue: number;
  netIncome: number;
  contribution: number | null; // share of total net revenue
  growth: number | null;
}

/** Segment contribution to consolidated net revenue. */
export function segmentContribution(segmentRevenue: number, totalRevenue: number): number | null {
  return mixShare(segmentRevenue, totalRevenue);
}

/**
 * Managed-basis vs GAAP reconciliation helper.
 * Managed basis is a different reporting basis and must never be mixed with GAAP totals.
 */
export type ReportingBasisId = 'GAAP' | 'MANAGED' | 'FTE';

export function assertSameBasis(a: ReportingBasisId, b: ReportingBasisId): void {
  if (a !== b) {
    throw new Error(`Reporting basis mismatch: ${a} vs ${b}. GAAP and managed/FTE figures must not be combined.`);
  }
}
