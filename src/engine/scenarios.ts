/**
 * Scenario engine: maps scenario-level assumptions onto the forecast engine
 * and produces scenario valuation outputs (DDM + residual income).
 */

import type { ForecastAssumptions, ScenarioAssumptions, ScenarioId } from '../types';
import { runForecast, type PeriodInputs, type ForecastOptions } from './forecasting';
import { computeDdm } from './dividendDiscount';
import { computeResidualIncome } from './residualIncome';

export const DEFAULT_SCENARIOS: Record<ScenarioId, ScenarioAssumptions> = {
  BULL: {
    id: 'BULL',
    label: 'BULL CASE',
    loanGrowth: 0.06,
    depositGrowth: 0.06,
    netInterestMargin: 0.033,
    fundingCost: 0.024,
    noninterestRevenueGrowth: 0.09,
    expenseGrowth: 0.035,
    creditLossRate: 0.0035,
    costOfEquity: 0.085,
    terminalGrowth: 0.03,
  },
  BASE: {
    id: 'BASE',
    label: 'BASE CASE',
    loanGrowth: 0.04,
    depositGrowth: 0.04,
    netInterestMargin: 0.03,
    fundingCost: 0.027,
    noninterestRevenueGrowth: 0.05,
    expenseGrowth: 0.04,
    creditLossRate: 0.0055,
    costOfEquity: 0.095,
    terminalGrowth: 0.025,
  },
  BEAR: {
    id: 'BEAR',
    label: 'BEAR CASE',
    loanGrowth: 0.01,
    depositGrowth: 0.015,
    netInterestMargin: 0.027,
    fundingCost: 0.03,
    noninterestRevenueGrowth: 0.0,
    expenseGrowth: 0.05,
    creditLossRate: 0.011,
    costOfEquity: 0.11,
    terminalGrowth: 0.015,
  },
};

/**
 * Overlay scenario-level assumptions onto the full forecast assumption set.
 * Scenario expense growth applies to all expense lines; scenario noninterest
 * revenue growth applies to all four fee-revenue lines.
 */
export function applyScenario(base: ForecastAssumptions, s: ScenarioAssumptions): ForecastAssumptions {
  return {
    ...base,
    loanGrowth: s.loanGrowth,
    depositGrowth: s.depositGrowth,
    netInterestMargin: s.netInterestMargin,
    fundingCost: s.fundingCost,
    investmentBankingGrowth: s.noninterestRevenueGrowth,
    marketsGrowth: s.noninterestRevenueGrowth,
    assetManagementGrowth: s.noninterestRevenueGrowth,
    otherNoninterestRevenueGrowth: s.noninterestRevenueGrowth,
    compensationGrowth: s.expenseGrowth,
    technologyGrowth: s.expenseGrowth,
    occupancyGrowth: s.expenseGrowth,
    otherOperatingGrowth: s.expenseGrowth,
    noninterestIncomeGrowth: s.noninterestRevenueGrowth,
    noninterestExpenseGrowth: s.expenseGrowth,
    netChargeOffRate: s.creditLossRate,
  };
}

export interface ScenarioOutcome {
  id: ScenarioId;
  label: string;
  assumptions: ScenarioAssumptions;
  forecast: ReturnType<typeof runForecast>;
  finalYear: {
    period: string;
    netRevenue: number;
    netIncome: number;
    eps: number;
    roe: number | null;
    cet1Ratio: number | null;
  } | null;
  ddm: { valuePerShare: number | null; errors: string[] };
  residualIncome: { valuePerShare: number | null; errors: string[] };
}

/** Run one scenario end-to-end: forecast + DDM + residual income. */
export function runScenario(
  baseInputs: PeriodInputs,
  baseAssumptions: ForecastAssumptions,
  scenario: ScenarioAssumptions,
  valuation: { currentCommonBookValue: number; sharesOutstanding: number },
  options?: ForecastOptions,
): ScenarioOutcome {
  const assumptions = applyScenario(baseAssumptions, scenario);
  const forecast = runForecast(baseInputs, assumptions, options);

  const niToCommon = forecast.years.map((y) => y.derived.income.netIncomeToCommon);
  const dividends = niToCommon.map((ni) => Math.max(0, ni * assumptions.dividendPayoutRatio));
  const dps = niToCommon.map((ni, i) => (assumptions.dilutedShareCount > 0 ? dividends[i] / assumptions.dilutedShareCount : 0));

  const ddm = computeDdm({
    dividendsPerShare: dps,
    costOfEquity: scenario.costOfEquity,
    terminalGrowth: scenario.terminalGrowth,
  });

  const ri = computeResidualIncome({
    currentCommonBookValue: valuation.currentCommonBookValue,
    netIncomeToCommon: niToCommon,
    dividendsToCommon: dividends,
    costOfEquity: scenario.costOfEquity,
    terminalGrowth: scenario.terminalGrowth,
    sharesOutstanding: valuation.sharesOutstanding,
  });

  const last = forecast.years[forecast.years.length - 1];
  const finalYear = last
    ? {
        period: last.period,
        netRevenue: last.derived.income.totalNetRevenue,
        netIncome: last.derived.income.netIncome,
        eps: last.derived.income.dilutedEps ?? 0,
        roe: last.derived.returnOnCommonEquity,
        cet1Ratio: last.derived.cet1Ratio,
      }
    : null;

  return {
    id: scenario.id,
    label: scenario.label,
    assumptions: scenario,
    forecast,
    finalYear,
    ddm: { valuePerShare: ddm.valid ? ddm.valuePerShare : null, errors: ddm.errors },
    residualIncome: { valuePerShare: ri.valid ? ri.valuePerShare : null, errors: ri.errors },
  };
}
