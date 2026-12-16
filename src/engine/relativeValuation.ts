/**
 * Relative (multiple-based) valuation against a peer set.
 * No peer values are hard-coded here — peers supply their own imported data.
 */

export interface MultipleInput {
  /** Trailing or forward EPS (USD). */
  eps?: number | null;
  bookValuePerShare?: number | null;
  tangibleBookValuePerShare?: number | null;
  /** Peer multiple to apply (already computed, e.g. median P/E). */
  multiple: number | null;
}

export interface ImpliedValue {
  method: 'P/E' | 'P/B' | 'P/TBV';
  impliedPrice: number | null;
  errors: string[];
}

/** Implied price = multiple × per-share metric. Null on missing/invalid inputs. */
export function impliedFromMultiple(
  method: 'P/E' | 'P/B' | 'P/TBV',
  multiple: number | null,
  perShareMetric: number | null,
): ImpliedValue {
  const errors: string[] = [];
  if (multiple == null || !Number.isFinite(multiple)) errors.push(`${method}: peer multiple unavailable.`);
  else if (multiple <= 0) errors.push(`${method}: peer multiple must be positive.`);
  if (perShareMetric == null || !Number.isFinite(perShareMetric)) errors.push(`${method}: per-share metric unavailable.`);
  else if (perShareMetric <= 0) errors.push(`${method}: per-share metric must be positive.`);
  if (errors.length > 0) return { method, impliedPrice: null, errors };
  return { method, impliedPrice: multiple! * perShareMetric!, errors: [] };
}

export function peImplied(eps: number | null, peerPe: number | null): ImpliedValue {
  return impliedFromMultiple('P/E', peerPe, eps);
}

export function pbImplied(bookValuePerShare: number | null, peerPb: number | null): ImpliedValue {
  return impliedFromMultiple('P/B', peerPb, bookValuePerShare);
}

export function ptbvImplied(tangibleBookValuePerShare: number | null, peerPtbv: number | null): ImpliedValue {
  return impliedFromMultiple('P/TBV', peerPtbv, tangibleBookValuePerShare);
}

/** Median of a numeric array (ignores nulls). Returns null for empty input. */
export function median(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 === 0 ? (v[mid - 1] + v[mid]) / 2 : v[mid];
}

/** Mean of a numeric array (ignores nulls). Returns null for empty input. */
export function mean(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => x != null && Number.isFinite(x));
  if (v.length === 0) return null;
  return v.reduce((s, x) => s + x, 0) / v.length;
}

/**
 * Compute a peer multiple from price and a per-share metric.
 * Returns null (never Infinity) for non-positive denominators.
 */
export function computeMultiple(price: number | null | undefined, perShareMetric: number | null | undefined): number | null {
  if (price == null || perShareMetric == null) return null;
  if (!Number.isFinite(price) || !Number.isFinite(perShareMetric)) return null;
  if (perShareMetric <= 0 || price <= 0) return null;
  return price / perShareMetric;
}

export interface ValuationRangePoint {
  label: string;
  value: number | null;
  weight?: number;
}

/**
 * Weighted valuation range. Only produced when the user supplies weights;
 * weights are normalised, and the range returns null if no weights are given.
 */
export function weightedValuation(
  points: ValuationRangePoint[],
): { weighted: number | null; low: number | null; high: number | null; normalizedWeights: number[]; errors: string[] } {
  const errors: string[] = [];
  const valid = points.filter((p) => p.value != null && Number.isFinite(p.value));
  const values = valid.map((p) => p.value as number);
  const low = values.length ? Math.min(...values) : null;
  const high = values.length ? Math.max(...values) : null;

  const withWeights = valid.filter((p) => p.weight != null && Number.isFinite(p.weight) && (p.weight as number) > 0);
  if (withWeights.length === 0) {
    return { weighted: null, low, high, normalizedWeights: [], errors: ['No user-defined weights supplied.'] };
  }
  const total = withWeights.reduce((s, p) => s + (p.weight as number), 0);
  if (total <= 0) {
    return { weighted: null, low, high, normalizedWeights: [], errors: ['Weights must sum to a positive value.'] };
  }
  const normalizedWeights = withWeights.map((p) => (p.weight as number) / total);
  const weighted = withWeights.reduce((s, p, i) => s + (p.value as number) * normalizedWeights[i], 0);
  if (!Number.isFinite(weighted)) errors.push('Weighted value is not finite.');
  return { weighted, low, high, normalizedWeights, errors };
}
