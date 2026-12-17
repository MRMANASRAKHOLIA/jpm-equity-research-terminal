/**
 * Dataset assembly: merges the demonstration dataset with user-imported /
 * manually entered observations, applies the forecast engine, and produces
 * the resolved model consumed by every page.
 *
 * Precedence: USER_ENTERED / REPORTED_ACTUAL observations override demo values.
 * Classification of each value is tracked so the UI can label DEMO vs imported
 * vs model-calculated figures without ambiguity.
 */

import type { DataClassification, FiscalPeriod, SegmentRow } from '../types';
import { DEMO_DATASET, type DemoDataset } from '../data/demo/demoData';
import {
  derivePeriod,
  runForecast,
  type ForecastOptions,
  type PeriodInputs,
  type DerivedStatements,
} from './forecasting';
import type { ForecastAssumptions } from '../types';

export interface FinancialObservationLike {
  metricId: string;
  period: FiscalPeriod;
  value: number | null;
  classification: DataClassification;
  /** Only JPM observations drive the JPM model; other tickers are peer data. */
  ticker?: string;
  /**
   * Partial-year marker: year-to-date facts are consumed only by the
   * FY2026E estimate builder and must never override a full-year figure.
   */
  periodBasis?: 'FULL_YEAR' | 'YTD_9M';
}

export interface ResolvedPeriod {
  period: FiscalPeriod;
  inputs: PeriodInputs;
  derived: DerivedStatements;
  segments?: SegmentRow[];
  /** metricId → classification for values that are not model-calculated. */
  classifications: Record<string, DataClassification>;
  /** metricIds overridden by imported/manual data. */
  overrides: string[];
  /** True when every input value originates from the synthetic demo set. */
  isDemo: boolean;
}

export interface Model {
  resolved: Record<string, ResolvedPeriod>;
  order: FiscalPeriod[];
  warnings: string[];
}

const INPUT_KEYS: (keyof PeriodInputs)[] = [
  'interestIncome',
  'interestExpense',
  'noninterestIncomeTotal',
  'noninterestExpenseTotal',
  'investmentBankingRevenue',
  'marketsRevenue',
  'assetManagementRevenue',
  'fiduciaryAndOtherRevenue',
  'compensationExpense',
  'occupancyExpense',
  'technologyExpense',
  'professionalServicesExpense',
  'otherNoninterestExpense',
  'provisionForCreditLosses',
  'effectiveTaxRate',
  'preferredDividends',
  'basicWeightedAvgShares',
  'dilutedWeightedAvgShares',
  'cashAndDueFromBanks',
  'depositsWithBanks',
  'tradingAssets',
  'investmentSecurities',
  'loans',
  'allowanceForCreditLosses',
  'premisesAndEquipment',
  'goodwill',
  'intangibleAssets',
  'otherAssets',
  'deposits',
  'federalFundsPurchased',
  'repurchaseAgreements',
  'shortTermBorrowings',
  'longTermDebt',
  'otherLiabilities',
  'preferredStock',
  'commonStock',
  'additionalPaidInCapital',
  'retainedEarnings',
  'accumulatedOtherComprehensiveIncome',
  'treasuryStock',
  'depreciationAndAmortisation',
  'stockBasedCompensation',
  'changesInOperatingAssetsAndLiabilities',
  'securitiesPurchasesAndSales',
  'capitalExpenditures',
  'dividendsPaid',
  'shareRepurchases',
  'debtIssuanceAndRepayments',
  'averageInterestEarningAssets',
  'averageInterestBearingLiabilities',
  'averageLoans',
  'averageDeposits',
  'interestBearingDeposits',
  'noninterestBearingDeposits',
  'nonperformingLoans',
  'nonperformingAssets',
  'grossChargeOffs',
  'recoveries',
  'cet1Capital',
  'tier1Capital',
  'totalCapital',
  'riskWeightedAssets',
  'leverageExposure',
  'liquidityCoverageRatio',
  'commonSharesOutstanding',
];

export function isStatementField(key: string): boolean {
  return (INPUT_KEYS as string[]).includes(key);
}

export function statementFieldKeys(): string[] {
  return [...INPUT_KEYS];
}

/** Apply observation overrides onto a period's demo inputs. */
function resolveInputs(
  period: FiscalPeriod,
  demo: DemoDataset,
  observations: FinancialObservationLike[],
  opts?: { strict?: boolean },
): { inputs: PeriodInputs; classifications: Record<string, DataClassification>; overrides: string[] } {
  const base = demo.byPeriod.get(period);
  if (!base) {
    throw new Error(`No base data available for ${period}.`);
  }
  const inputs: PeriodInputs = { ...base.inputs };
  const classifications: Record<string, DataClassification> = {};
  const overrides: string[] = [];

  for (const key of INPUT_KEYS) classifications[key] = 'DEMONSTRATION';

  const periodObs = observations.filter(
    (o) =>
      o.period === period &&
      o.value != null &&
      o.periodBasis !== 'YTD_9M' &&
      (o.ticker == null || o.ticker === 'JPM'),
  );
  const observed = new Set<string>();
  for (const o of periodObs) {
    if ((INPUT_KEYS as string[]).includes(o.metricId) && o.value != null) {
      (inputs as unknown as Record<string, number>)[o.metricId] = o.value;
      classifications[o.metricId] = o.classification;
      overrides.push(o.metricId);
      observed.add(o.metricId);
    } else {
      classifications[o.metricId] = o.classification;
    }
  }

  // Real-data mode is strict: any statement input the source did not observe
  // for this period becomes an unavailable (NOT_TAGGED, zero placeholder)
  // instead of silently inheriting the demonstration base value.
  if (opts?.strict) {
    for (const key of INPUT_KEYS) {
      if (!observed.has(key)) {
        (inputs as unknown as Record<string, number>)[key] = 0;
        classifications[key] = 'NOT_TAGGED';
      }
    }
  }

  return { inputs, classifications, overrides };
}

export interface BuildModelParams {
  observations: FinancialObservationLike[];
  assumptions: ForecastAssumptions;
  options?: ForecastOptions;
  /** Restrict which historical periods are resolved (default: all with data). */
  periods?: FiscalPeriod[];
  /**
   * 'SEC' = real-data mode: demonstration segment splits are dropped (the
   * companyfacts API does not expose segment detail) and every period input
   * must come from an observation — the caller merges the SEC snapshot
   * observations in before user observations.
   */
  dataSource?: 'DEMO' | 'SEC';
}

/**
 * Input value for display/computation, or null when the value is a
 * NOT_TAGGED placeholder (a zero that stands in for data the source does
 * not expose and must never be shown or summed).
 */
export function inputOrNull(
  rp: Pick<ResolvedPeriod, 'inputs' | 'classifications'>,
  key: keyof PeriodInputs,
): number | null {
  return rp.classifications[key as string] === 'NOT_TAGGED' ? null : (rp.inputs[key] ?? null);
}

/** True when every listed input carries a real (non NOT_TAGGED) value. */
export function hasInputs(
  rp: Pick<ResolvedPeriod, 'inputs' | 'classifications'>,
  ...keys: (keyof PeriodInputs)[]
): boolean {
  return keys.every((k) => rp.classifications[k as string] !== 'NOT_TAGGED');
}

/**
 * Build the complete resolved model: historical/estimate periods from demo +
 * imports, forecast periods FY2027E–FY2031E from the forecast engine.
 */
export function buildModel(params: BuildModelParams): Model {
  const { observations, assumptions, options } = params;
  const dataSource = params.dataSource ?? 'DEMO';
  const demo = DEMO_DATASET;
  const warnings: string[] = [];
  const resolved: Record<string, ResolvedPeriod> = {};

  const historicalPeriods: FiscalPeriod[] = params.periods ?? demo.periods.map((p) => p.period);

  for (const period of historicalPeriods) {
    try {
      const { inputs, classifications, overrides } = resolveInputs(period, demo, observations, {
        strict: dataSource === 'SEC',
      });
      const prevPeriod = previousPeriodOf(period, demo);
      const prevInputs = prevPeriod ? resolved[prevPeriod]?.inputs : undefined;
      // Tangible equity/TBVPS need both goodwill and intangibles: when the
      // source did not tag them the derived values are null, not a partial
      // figure that overstates the tangible buffer.
      const intangiblesComplete =
        classifications['goodwill'] !== 'NOT_TAGGED' && classifications['intangibleAssets'] !== 'NOT_TAGGED';
      const derived = derivePeriod(inputs, prevInputs, { intangiblesComplete, classifications });
      const base = demo.byPeriod.get(period);
      resolved[period] = {
        period,
        inputs,
        derived,
        // SEC mode never displays synthetic segment splits.
        segments: dataSource === 'SEC' ? undefined : base?.segments,
        classifications,
        overrides,
        isDemo: overrides.length === 0,
      };
      if (Math.abs(derived.balance.imbalance) > derived.balance.tolerance) {
        warnings.push(
          `${period}: balance sheet does not balance (difference ${derived.balance.imbalance.toFixed(1)} USD m).`,
        );
      }
    } catch (err) {
      warnings.push(`${period}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Forecast FY2027E–FY2031E from the last resolved period (FY2026E or FY2025).
  const baseForForecast: FiscalPeriod = (['FY2026E', 'FY2025'] as FiscalPeriod[]).find((p) => resolved[p]) ?? 'FY2025';
  const baseResolved = resolved[baseForForecast];
  if (baseResolved) {
    // Inputs the source never exposed stay unavailable in the forecast
    // instead of being re-labelled as a model forecast of zero.
    const forecastClassifications: Record<string, DataClassification> = {};
    for (const key of INPUT_KEYS) {
      forecastClassifications[key] =
        baseResolved.classifications[key as string] === 'NOT_TAGGED' ? 'NOT_TAGGED' : 'FORECAST';
    }
    try {
      const forecast = runForecast(baseResolved.inputs, assumptions, {
        ...options,
        intangiblesComplete:
          baseResolved.classifications['goodwill'] !== 'NOT_TAGGED' &&
          baseResolved.classifications['intangibleAssets'] !== 'NOT_TAGGED',
        classifications: forecastClassifications,
      });
      for (const yr of forecast.years) {
        resolved[yr.period] = {
          period: yr.period,
          inputs: yr.inputs,
          derived: yr.derived,
          segments: dataSource === 'SEC' ? undefined : buildForecastSegments(yr),
          classifications: { ...forecastClassifications },
          overrides: [],
          isDemo: false,
        };
        warnings.push(...yr.warnings);
      }
    } catch (err) {
      warnings.push(`Forecast engine error: ${err instanceof Error ? err.message : String(err)}`);
    }
  } else {
    warnings.push('Forecast could not be built: no base period resolved.');
  }

  const order = Object.keys(resolved) as FiscalPeriod[];
  return { resolved, order, warnings };
}

function previousPeriodOf(period: FiscalPeriod, demo: DemoDataset): FiscalPeriod | null {
  const idx = demo.periods.findIndex((p) => p.period === period);
  return idx > 0 ? demo.periods[idx - 1].period : null;
}

/**
 * Forecast-period segments are allocated with the same managed-basis share
 * pattern as FY2025 so segment pages remain functional in forecast mode.
 * Labelled MANAGED and never combined with GAAP consolidated totals.
 */
function buildForecastSegments(yr: { inputs: PeriodInputs; derived: DerivedStatements }): SegmentRow[] {
  const rev = yr.derived.income.totalNetRevenue;
  const ni = yr.derived.income.netIncome;
  const exp = yr.derived.income.totalNoninterestExpense;
  const shares = { rev: [0.39, 0.385, 0.14, 0.085], ni: [0.53, 0.28, 0.14, 0.05], exp: [0.44, 0.33, 0.14, 0.09] };
  const make = (total: number, s: number[]) => {
    const a = Math.round(total * s[0]);
    const b = Math.round(total * s[1]);
    const c = Math.round(total * s[2]);
    return [a, b, c, total - a - b - c];
  };
  const r = make(rev, shares.rev);
  const n = make(ni, shares.ni);
  const e = make(exp, shares.exp);
  const meta = [
    { id: 'CCB' as const, label: 'Consumer & Community Banking' },
    { id: 'CIB' as const, label: 'Commercial & Investment Bank' },
    { id: 'AWM' as const, label: 'Asset & Wealth Management' },
    { id: 'CORP' as const, label: 'Corporate' },
  ];
  return meta.map((mm, i) => ({
    id: mm.id,
    label: mm.label,
    netRevenue: r[i],
    netIncome: n[i],
    expenses: e[i],
    basis: 'MANAGED' as const,
  }));
}

/** Non-statement observation values (ratios, market data) by metricId. */
export function observationValue(
  observations: FinancialObservationLike[],
  metricId: string,
  period: FiscalPeriod,
): { value: number; classification: DataClassification } | null {
  const matches = observations.filter((o) => o.metricId === metricId && o.period === period && o.value != null);
  if (matches.length === 0) return null;
  const last = matches[matches.length - 1];
  return { value: last.value as number, classification: last.classification };
}
