/**
 * Pure credit-risk calculations.
 * Denominators follow standard bank-reported methodology; functions return null
 * on missing/zero denominators so the UI can display "n/a" rather than a fake figure.
 */

export interface ChargeOffInput {
  grossChargeOffs: number;
  recoveries: number;
}

/** Net charge-offs = gross charge-offs − recoveries. */
export function computeNetChargeOffs(grossChargeOffs: number, recoveries: number): number {
  return grossChargeOffs - recoveries;
}

/**
 * Annualised net charge-off rate = NCOs / average loans × (basisDays / periodDays).
 * Returns null when average loans are 0 or inputs are missing.
 */
export function computeNcoRate(
  netChargeOffs: number,
  averageLoans: number,
  periodDays = 365,
  basisDays = 365,
): number | null {
  if (!Number.isFinite(netChargeOffs) || !Number.isFinite(averageLoans)) return null;
  if (averageLoans === 0 || periodDays === 0) return null;
  const rate = (netChargeOffs / averageLoans) * (basisDays / periodDays);
  return Number.isFinite(rate) ? rate : null;
}

/** NPL ratio = nonperforming loans / total loans. */
export function computeNplRatio(nonperformingLoans: number, totalLoans: number): number | null {
  if (!Number.isFinite(nonperformingLoans) || !Number.isFinite(totalLoans)) return null;
  if (totalLoans === 0) return null;
  return nonperformingLoans / totalLoans;
}

/** NPAs (including OREO) / total assets. */
export function computeNpaRatio(nonperformingAssets: number, totalAssets: number): number | null {
  if (!Number.isFinite(nonperformingAssets) || !Number.isFinite(totalAssets)) return null;
  if (totalAssets === 0) return null;
  return nonperformingAssets / totalAssets;
}

/** Allowance coverage ratio = allowance for credit losses / total loans. */
export function computeAllowanceCoverage(allowance: number, totalLoans: number): number | null {
  if (!Number.isFinite(allowance) || !Number.isFinite(totalLoans)) return null;
  if (totalLoans === 0) return null;
  return allowance / totalLoans;
}

/** Allowance / NPLs (coverage of nonperforming loans). */
export function computeAllowanceToNpl(allowance: number, nonperformingLoans: number): number | null {
  if (!Number.isFinite(allowance) || !Number.isFinite(nonperformingLoans)) return null;
  if (nonperformingLoans === 0) return null;
  return allowance / nonperformingLoans;
}

/** Provision rate = provision for credit losses / average loans (annualised). */
export function computeProvisionRate(
  provision: number,
  averageLoans: number,
  periodDays = 365,
  basisDays = 365,
): number | null {
  if (!Number.isFinite(provision) || !Number.isFinite(averageLoans)) return null;
  if (averageLoans === 0 || periodDays === 0) return null;
  return (provision / averageLoans) * (basisDays / periodDays);
}

export interface DelinquencyBucket {
  label: string;
  balance: number;
  priorBalance?: number;
}

/** Delinquency share of a bucket within total loans. */
export function delinquencyShare(bucket: number, totalLoans: number): number | null {
  if (!Number.isFinite(bucket) || !Number.isFinite(totalLoans) || totalLoans === 0) return null;
  return bucket / totalLoans;
}
