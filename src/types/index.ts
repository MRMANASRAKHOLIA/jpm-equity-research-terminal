/**
 * Core financial types for the JR Terminal.
 * Shared contract between data layer, calculation engine and UI.
 */

/* ------------------------------------------------------------------ */
/* Periods                                                             */
/* ------------------------------------------------------------------ */

export type FiscalPeriod =
  | 'FY2021'
  | 'FY2022'
  | 'FY2023'
  | 'FY2024'
  | 'FY2025'
  | 'FY2026E'
  | 'FY2027E'
  | 'FY2028E'
  | 'FY2029E'
  | 'FY2030E'
  | 'FY2031E';

export type PeriodType = 'ACTUAL' | 'ESTIMATE' | 'FORECAST';

export const ALL_PERIODS: FiscalPeriod[] = [
  'FY2021',
  'FY2022',
  'FY2023',
  'FY2024',
  'FY2025',
  'FY2026E',
  'FY2027E',
  'FY2028E',
  'FY2029E',
  'FY2030E',
  'FY2031E',
];

export const ACTUAL_PERIODS: FiscalPeriod[] = ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025'];

/** FY2026 is an estimate built from nine-month actuals + estimated Q4. */
export const ESTIMATE_PERIODS: FiscalPeriod[] = ['FY2026E'];

export const FORECAST_PERIODS: FiscalPeriod[] = [
  'FY2027E',
  'FY2028E',
  'FY2029E',
  'FY2030E',
  'FY2031E',
];

export function periodType(p: FiscalPeriod): PeriodType {
  if (ACTUAL_PERIODS.includes(p)) return 'ACTUAL';
  if (ESTIMATE_PERIODS.includes(p)) return 'ESTIMATE';
  return 'FORECAST';
}

export function periodYear(p: FiscalPeriod): number {
  return Number(p.replace('FY', '').replace('E', ''));
}

export function isActual(p: FiscalPeriod): boolean {
  return periodType(p) === 'ACTUAL';
}

/* ------------------------------------------------------------------ */
/* Data classification & provenance                                    */
/* ------------------------------------------------------------------ */

export type DataClassification =
  | 'REPORTED_ACTUAL'
  | 'USER_ENTERED'
  | 'MODEL_CALCULATED'
  | 'FORECAST'
  | 'DEMONSTRATION'
  /**
   * The metric has no reliable source in the loaded dataset (e.g. the EDGAR
   * companyfacts API does not expose it). Value is a zero placeholder that is
   * never displayed or summed — rows render an em dash with an explanation.
   */
  | 'NOT_TAGGED';

export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'USER_ATTESTED' | 'NOT_APPLICABLE';

export type ReportingBasis = 'GAAP' | 'MANAGED' | 'FTE' | 'REGULATORY' | 'N/A';

export type Unit = 'USD_M' | 'USD_B' | 'USD' | 'RATIO_PCT' | 'RATIO_X' | 'SHARES_M' | 'EPS';

export interface SourceRef {
  sourceName: string;
  sourceUrl?: string;
  pageOrTable?: string;
  publicationDate?: string;
  retrievalDate?: string;
}

/** A single traceable financial observation (imported, manual or demo). */
export interface FinancialObservation {
  id: string;
  ticker: string;
  metricId: string;
  metricLabel: string;
  period: FiscalPeriod;
  periodType: PeriodType;
  value: number | null;
  unit: Unit;
  reportingBasis: ReportingBasis;
  classification: DataClassification;
  verification: VerificationStatus;
  source?: SourceRef;
  /**
   * Partial-year marker: SEC YTD facts (Jan–Sep) stored against FY2026E are
   * excluded from full-year overrides and consumed only by the
   * nine-months-actual + modelled-Q4 estimate builder.
   */
  periodBasis?: 'FULL_YEAR' | 'YTD_9M';
}

/* ------------------------------------------------------------------ */
/* Statement row model                                                 */
/* ------------------------------------------------------------------ */

export type RowKind = 'input' | 'formula';
export type RowEmphasis = 'normal' | 'subtotal' | 'total';

export interface StatementRow {
  id: string;
  label: string;
  kind: RowKind;
  emphasis: RowEmphasis;
  /** Values in USD millions (or native unit for share/EPS rows). */
  values: Partial<Record<FiscalPeriod, number>>;
  unit?: Unit;
  note?: string;
  /** Formula description shown in the "formula vs input" legend / tooltip. */
  formula?: string;
  group?: string;
  /** Display multiplier: -1 renders contra accounts (e.g. allowance) as negatives. */
  sign?: number;
}

export type StatementType = 'income' | 'balance' | 'cashflow';

/** Managed-basis segment row (never combined with GAAP consolidated totals). */
export interface SegmentRow {
  id: 'CCB' | 'CIB' | 'AWM' | 'CORP';
  label: string;
  netRevenue: number;
  netIncome: number;
  expenses: number;
  basis: 'MANAGED';
}

export interface FinancialStatements {
  income: StatementRow[];
  balance: StatementRow[];
  cashflow: StatementRow[];
}

/* ------------------------------------------------------------------ */
/* Forecast assumptions                                                */
/* ------------------------------------------------------------------ */

export interface ForecastAssumptions {
  /* Revenue */
  loanGrowth: number;
  depositGrowth: number;
  interestEarningAssetGrowth: number;
  assetYield: number;
  fundingCost: number;
  netInterestMargin: number;
  investmentBankingGrowth: number;
  marketsGrowth: number;
  assetManagementGrowth: number;
  otherNoninterestRevenueGrowth: number;
  /* Expense */
  compensationGrowth: number;
  technologyGrowth: number;
  occupancyGrowth: number;
  otherOperatingGrowth: number;
  efficiencyRatio: number;
  /**
   * Growth applied to the REPORTED total noninterest income when the source
   * data provides only the total (SEC XBRL mode) rather than the four
   * revenue components. Unused in component-based (demo) datasets.
   */
  noninterestIncomeGrowth: number;
  /**
   * Growth applied to the REPORTED total noninterest expense when the source
   * data provides only the total (SEC XBRL mode). Unused in component-based
   * (demo) datasets.
   */
  noninterestExpenseGrowth: number;
  /* Credit */
  netChargeOffRate: number;
  provisionToLoans: number;
  nplRatio: number;
  allowanceCoverage: number;
  /* Capital */
  cet1Ratio: number;
  rwaGrowth: number;
  dividendPayoutRatio: number;
  shareRepurchasePctOfEquity: number;
  dilutedShareCount: number;
}

export type ForecastAssumptionKey = keyof ForecastAssumptions;

/* ------------------------------------------------------------------ */
/* Scenarios & valuation params                                        */
/* ------------------------------------------------------------------ */

export type ScenarioId = 'BULL' | 'BASE' | 'BEAR';

export interface ScenarioAssumptions {
  id: ScenarioId;
  label: string;
  loanGrowth: number;
  depositGrowth: number;
  netInterestMargin: number;
  fundingCost: number;
  noninterestRevenueGrowth: number;
  expenseGrowth: number;
  creditLossRate: number;
  costOfEquity: number;
  terminalGrowth: number;
}

export interface ValuationParams {
  costOfEquity: number;
  terminalGrowth: number;
  /** Explicit dividend per share overrides by year (USD), optional. */
  horizonYears: number;
}

export interface ValuationResult {
  method: 'DDM' | 'RESIDUAL_INCOME' | 'PE' | 'PTBV';
  valuePerShare: number | null;
  details: Record<string, unknown>;
  errors: string[];
}

export interface PeerCompany {
  ticker: string;
  name: string;
  /** Market data / fundamentals are only present when imported by the user. */
  metrics: Partial<Record<string, number>>;
  source?: SourceRef;
  asOf?: string;
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export type NumberDisplay = 'MILLIONS' | 'FULL' | 'BILLIONS';

export interface AppSettings {
  numberDisplay: NumberDisplay;
  decimals: number;
  pctDecimals: number;
  defaultValuation: 'DDM' | 'RESIDUAL_INCOME' | 'RELATIVE';
  defaultPeers: string[];
  defaultScenario: ScenarioId;
  defaultPeriod: FiscalPeriod;
  showDemoBanner: boolean;
}

export const DISCLAIMER =
  'Independent student research platform. Not affiliated with JPMorgan Chase & Co. Data is provided for educational and analytical purposes.';
