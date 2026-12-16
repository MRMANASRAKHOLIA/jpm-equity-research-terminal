/**
 * Default model configuration (kept separate from the store so pure code and
 * tests can import defaults without touching browser persistence).
 */

import type { AppSettings, ForecastAssumptions } from '../types';

export const DEFAULT_ASSUMPTIONS: ForecastAssumptions = {
  loanGrowth: 0.04,
  depositGrowth: 0.04,
  interestEarningAssetGrowth: 0.04,
  assetYield: 0.045,
  fundingCost: 0.028,
  netInterestMargin: 0.03,
  investmentBankingGrowth: 0.06,
  marketsGrowth: 0.05,
  assetManagementGrowth: 0.06,
  otherNoninterestRevenueGrowth: 0.04,
  compensationGrowth: 0.04,
  technologyGrowth: 0.07,
  occupancyGrowth: 0.03,
  otherOperatingGrowth: 0.04,
  efficiencyRatio: 0.56,
  noninterestIncomeGrowth: 0.04,
  noninterestExpenseGrowth: 0.04,
  netChargeOffRate: 0.0055,
  provisionToLoans: 0.005,
  nplRatio: 0.0065,
  allowanceCoverage: 0.0185,
  cet1Ratio: 0.132,
  rwaGrowth: 0.04,
  dividendPayoutRatio: 0.3,
  shareRepurchasePctOfEquity: 0.04,
  dilutedShareCount: 2930,
};

export const DEFAULT_SETTINGS: AppSettings = {
  numberDisplay: 'MILLIONS',
  decimals: 0,
  pctDecimals: 1,
  defaultValuation: 'DDM',
  defaultPeers: ['BAC', 'C', 'WFC', 'GS', 'MS'],
  defaultScenario: 'BASE',
  defaultPeriod: 'FY2025',
  showDemoBanner: true,
};
