/**
 * Pure financial calculation engine — income statement.
 * All functions are side-effect free and independent of presentation.
 */

export interface IncomeInputs {
  interestIncome: number;
  interestExpense: number;
  noninterestRevenue: number; // sum of components
  investmentBankingRevenue: number;
  marketsRevenue: number;
  assetManagementRevenue: number;
  fiduciaryAndOtherRevenue: number;
  compensationExpense: number;
  occupancyExpense: number;
  technologyExpense: number;
  professionalServicesExpense: number;
  otherNoninterestExpense: number;
  provisionForCreditLosses: number;
  effectiveTaxRate: number; // decimal, e.g. 0.21
  preferredDividends: number;
  basicWeightedAvgShares: number; // millions
  dilutedWeightedAvgShares: number; // millions
  /** Reported totals (SEC XBRL) — preferred over component sums when present. */
  noninterestIncomeTotal?: number;
  noninterestExpenseTotal?: number;
}

export interface IncomeStatementResult {
  netInterestIncome: number;
  totalNetRevenue: number;
  totalNoninterestExpense: number;
  preProvisionNetRevenue: number;
  incomeBeforeTaxes: number;
  incomeTaxExpense: number;
  netIncome: number;
  netIncomeToCommon: number;
  basicEps: number | null;
  dilutedEps: number | null;
  efficiencyRatio: number | null;
}

export const noninterestRevenueComponents = (i: IncomeInputs): number =>
  i.investmentBankingRevenue + i.marketsRevenue + i.assetManagementRevenue + i.fiduciaryAndOtherRevenue;

/**
 * Total noninterest income: prefer the SEC-reported total when the components
 * are not individually tagged (banks file segment-level revenue with custom
 * company tags that the EDGAR companyfacts API does not expose).
 */
export function totalNoninterestRevenue(i: IncomeInputs): number {
  return i.noninterestIncomeTotal ?? noninterestRevenueComponents(i);
}

/** Total noninterest expense: prefer the reported total when available. */
export function totalNoninterestExpenseOf(i: IncomeInputs): number {
  return (
    i.noninterestExpenseTotal ??
    i.compensationExpense +
      i.occupancyExpense +
      i.technologyExpense +
      i.professionalServicesExpense +
      i.otherNoninterestExpense
  );
}

/** NII = Interest income − Interest expense. */
export function computeNetInterestIncome(interestIncome: number, interestExpense: number): number {
  return interestIncome - interestExpense;
}

/**
 * Full income-statement cascade from raw inputs.
 * Throws on non-finite inputs so callers surface data errors explicitly.
 */
export function computeIncomeStatement(inputs: IncomeInputs): IncomeStatementResult {
  assertFinite(inputs as unknown as Record<string, unknown>);
  const netInterestIncome = computeNetInterestIncome(inputs.interestIncome, inputs.interestExpense);
  // Reported total (SEC XBRL) wins when present; otherwise the explicit
  // noninterestRevenue field set by the caller (component datasets).
  const totalNetRevenue = netInterestIncome + (inputs.noninterestIncomeTotal ?? inputs.noninterestRevenue);
  const totalNoninterestExpense = totalNoninterestExpenseOf(inputs);
  const preProvisionNetRevenue = totalNetRevenue - totalNoninterestExpense;
  const incomeBeforeTaxes = preProvisionNetRevenue - inputs.provisionForCreditLosses;
  const rate = clamp01(inputs.effectiveTaxRate);
  const incomeTaxExpense = incomeBeforeTaxes * rate;
  const netIncome = incomeBeforeTaxes - incomeTaxExpense;
  const netIncomeToCommon = netIncome - inputs.preferredDividends;
  const basicEps = inputs.basicWeightedAvgShares > 0 ? netIncomeToCommon / inputs.basicWeightedAvgShares : null;
  const dilutedEps =
    inputs.dilutedWeightedAvgShares > 0 ? netIncomeToCommon / inputs.dilutedWeightedAvgShares : null;
  const efficiencyRatio = totalNetRevenue !== 0 ? totalNoninterestExpense / totalNetRevenue : null;

  return {
    netInterestIncome,
    totalNetRevenue,
    totalNoninterestExpense,
    preProvisionNetRevenue,
    incomeBeforeTaxes,
    incomeTaxExpense,
    netIncome,
    netIncomeToCommon,
    basicEps,
    dilutedEps,
    efficiencyRatio,
  };
}

/** Efficiency ratio = total noninterest expense / total net revenue. */
export function computeEfficiencyRatio(noninterestExpense: number, netRevenue: number): number | null {
  if (!Number.isFinite(netRevenue) || netRevenue === 0) return null;
  return noninterestExpense / netRevenue;
}

/** ROE = net income attributable to common / average common equity. */
export function computeRoe(netIncomeToCommon: number, averageCommonEquity: number): number | null {
  if (!Number.isFinite(averageCommonEquity) || averageCommonEquity === 0) return null;
  return netIncomeToCommon / averageCommonEquity;
}

/** ROTCE = net income attributable to common / average tangible common equity. */
export function computeRotce(netIncomeToCommon: number, averageTangibleCommonEquity: number): number | null {
  if (!Number.isFinite(averageTangibleCommonEquity) || averageTangibleCommonEquity === 0) return null;
  return netIncomeToCommon / averageTangibleCommonEquity;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(Math.max(v, 0), 1);
}

function assertFinite(obj: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number' && !Number.isFinite(v)) {
      throw new Error(`Non-finite input: ${k}`);
    }
  }
}
