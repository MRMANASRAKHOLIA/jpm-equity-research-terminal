/**
 * Pure regulatory-capital & tangible-equity calculations.
 */

/** CET1 ratio = CET1 capital / risk-weighted assets. */
export function computeCet1Ratio(cet1Capital: number, riskWeightedAssets: number): number | null {
  if (!Number.isFinite(cet1Capital) || !Number.isFinite(riskWeightedAssets)) return null;
  if (riskWeightedAssets === 0) return null;
  return cet1Capital / riskWeightedAssets;
}

/** Tier 1 capital ratio. */
export function computeTier1Ratio(tier1Capital: number, riskWeightedAssets: number): number | null {
  if (!Number.isFinite(tier1Capital) || !Number.isFinite(riskWeightedAssets)) return null;
  if (riskWeightedAssets === 0) return null;
  return tier1Capital / riskWeightedAssets;
}

/** Total capital ratio = total capital / RWA. */
export function computeTotalCapitalRatio(totalCapital: number, riskWeightedAssets: number): number | null {
  if (!Number.isFinite(totalCapital) || !Number.isFinite(riskWeightedAssets)) return null;
  if (riskWeightedAssets === 0) return null;
  return totalCapital / riskWeightedAssets;
}

/** Supplementary leverage ratio = tier 1 capital / total leverage exposure. */
export function computeLeverageRatio(tier1Capital: number, leverageExposure: number): number | null {
  if (!Number.isFinite(tier1Capital) || !Number.isFinite(leverageExposure)) return null;
  if (leverageExposure === 0) return null;
  return tier1Capital / leverageExposure;
}

/**
 * Regulatory headroom (percentage points) = reported ratio − requirement.
 * Only meaningful when a verified requirement has been supplied by the caller —
 * this function intentionally does not embed any assumed minimum.
 */
export function regulatoryHeadroom(reportedRatio: number | null, requirement: number | null): number | null {
  if (reportedRatio == null || requirement == null) return null;
  return reportedRatio - requirement;
}

/** Tangible common equity = common equity − goodwill & intangibles. */
export function computeTangibleCommonEquity(commonEquity: number, goodwillAndIntangibles: number): number {
  return commonEquity - goodwillAndIntangibles;
}

/** TBVPS = tangible common equity / common shares outstanding. */
export function computeTbvps(tangibleCommonEquity: number, commonSharesOutstanding: number): number | null {
  if (!Number.isFinite(tangibleCommonEquity) || !Number.isFinite(commonSharesOutstanding)) return null;
  if (commonSharesOutstanding === 0) return null;
  return tangibleCommonEquity / commonSharesOutstanding;
}

/** Dividend payout ratio = dividends paid to common / net income to common. */
export function computePayoutRatio(dividendsPaid: number, netIncomeToCommon: number): number | null {
  if (!Number.isFinite(dividendsPaid) || !Number.isFinite(netIncomeToCommon)) return null;
  if (netIncomeToCommon === 0) return null;
  return dividendsPaid / netIncomeToCommon;
}

/** Capital generated: retained after dividends and buybacks. */
export function capitalRetention(
  netIncomeToCommon: number,
  dividendsPaid: number,
  shareRepurchases: number,
): number {
  return netIncomeToCommon - dividendsPaid - shareRepurchases;
}
