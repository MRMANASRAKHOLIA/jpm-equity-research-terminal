/**
 * DEMONSTRATION DATASET.
 *
 * Every figure in this file is a SYNTHETIC demonstration value created to
 * exercise the calculation engine, charts and valuation models. None of these
 * figures are reported JPMorgan Chase & Co. results. They are classified as
 * DEMONSTRATION throughout the application and must never be presented as
 * actual company results. Real data is imported by the user (CSV/XLSX) from
 * official sources listed on the Data Sources page.
 *
 * Internal consistency guarantees (enforced by tests):
 *  - Balance sheet balances (assets − liabilities − equity = 0).
 *  - Cash-flow statement ties to the change in cash on the balance sheet.
 *  - Net interest income = interest income − interest expense.
 *  - Noninterest revenue = sum of its four components.
 *  - Segment revenues/expenses/net income sum to consolidated totals (managed basis).
 */

import type { FiscalPeriod, SegmentRow } from '../../types';
import type { PeriodData, PeriodInputs } from '../../engine/forecasting';

export interface QuarterlyPoint {
  period: string; // e.g. '2024Q1'
  calendarYear: number;
  quarter: number;
  netInterestIncome: number;
  netIncome: number;
  netChargeOffRate: number;
  cet1Ratio: number;
  loans: number;
  deposits: number;
  netYield: number;
}

type RawInputs = Omit<PeriodInputs, 'retainedEarnings' | 'changesInOperatingAssetsAndLiabilities'>;

interface RawYear {
  period: FiscalPeriod;
  data: RawInputs;
  segments?: Omit<SegmentRow, 'basis'>[];
}

/* ------------------------------------------------------------------ */
/* FY2021–FY2025 (demonstration actuals)                               */
/* ------------------------------------------------------------------ */

const RAW_YEARS: RawYear[] = [
  {
    period: 'FY2021',
    data: {
      interestIncome: 70_000,
      interestExpense: 18_500,
      investmentBankingRevenue: 12_600,
      marketsRevenue: 21_500,
      assetManagementRevenue: 14_800,
      fiduciaryAndOtherRevenue: 17_100,
      compensationExpense: 41_000,
      occupancyExpense: 3_100,
      technologyExpense: 8_600,
      professionalServicesExpense: 3_600,
      otherNoninterestExpense: 13_500,
      provisionForCreditLosses: -3_000,
      effectiveTaxRate: 0.21,
      preferredDividends: 1_700,
      basicWeightedAvgShares: 3_050,
      dilutedWeightedAvgShares: 3_060,

      cashAndDueFromBanks: 300_000,
      depositsWithBanks: 400_000,
      tradingAssets: 550_000,
      investmentSecurities: 580_000,
      loans: 1_080_000,
      allowanceForCreditLosses: 21_500,
      premisesAndEquipment: 15_000,
      goodwill: 68_500,
      intangibleAssets: 5_000,
      otherAssets: 90_000,
      deposits: 1_850_000,
      federalFundsPurchased: 70_000,
      repurchaseAgreements: 150_000,
      shortTermBorrowings: 90_000,
      longTermDebt: 300_000,
      otherLiabilities: 257_000,
      preferredStock: 30_000,
      commonStock: 3_200,
      additionalPaidInCapital: 85_000,
      accumulatedOtherComprehensiveIncome: -25_000,
      treasuryStock: -110_000,

      depreciationAndAmortisation: 4_200,
      stockBasedCompensation: 1_800,
      securitiesPurchasesAndSales: -45_000,
      capitalExpenditures: -4_600,
      dividendsPaid: -6_800,
      shareRepurchases: -25_000,
      debtIssuanceAndRepayments: 8_000,

      averageInterestEarningAssets: 2_540_000,
      averageInterestBearingLiabilities: 1_520_000,
      averageLoans: 1_050_000,
      averageDeposits: 1_780_000,
      interestBearingDeposits: 1_160_000,
      noninterestBearingDeposits: 690_000,

      nonperformingLoans: 6_500,
      nonperformingAssets: 9_500,
      grossChargeOffs: 8_000,
      recoveries: 2_500,

      cet1Capital: 214_500,
      tier1Capital: 220_000,
      totalCapital: 302_000,
      riskWeightedAssets: 1_650_000,
      leverageExposure: 3_300_000,
      liquidityCoverageRatio: 125,
      commonSharesOutstanding: 3_040,
    },
  },
  {
    period: 'FY2022',
    data: {
      interestIncome: 84_000,
      interestExpense: 24_000,
      investmentBankingRevenue: 6_900,
      marketsRevenue: 18_300,
      assetManagementRevenue: 15_400,
      fiduciaryAndOtherRevenue: 17_600,
      compensationExpense: 43_500,
      occupancyExpense: 3_250,
      technologyExpense: 9_600,
      professionalServicesExpense: 3_800,
      otherNoninterestExpense: 14_200,
      provisionForCreditLosses: 2_800,
      effectiveTaxRate: 0.24,
      preferredDividends: 1_700,
      basicWeightedAvgShares: 3_010,
      dilutedWeightedAvgShares: 3_020,

      cashAndDueFromBanks: 320_000,
      depositsWithBanks: 430_000,
      tradingAssets: 570_000,
      investmentSecurities: 620_000,
      loans: 1_130_000,
      allowanceForCreditLosses: 20_000,
      premisesAndEquipment: 15_500,
      goodwill: 68_700,
      intangibleAssets: 4_800,
      otherAssets: 95_000,
      deposits: 1_960_000,
      federalFundsPurchased: 65_000,
      repurchaseAgreements: 160_000,
      shortTermBorrowings: 95_000,
      longTermDebt: 320_000,
      otherLiabilities: 262_000,
      preferredStock: 30_000,
      commonStock: 3_200,
      additionalPaidInCapital: 90_000,
      accumulatedOtherComprehensiveIncome: -30_000,
      treasuryStock: -135_000,

      depreciationAndAmortisation: 4_500,
      stockBasedCompensation: 1_900,
      securitiesPurchasesAndSales: -30_000,
      capitalExpenditures: -5_000,
      dividendsPaid: -7_500,
      shareRepurchases: -20_000,
      debtIssuanceAndRepayments: 5_000,

      averageInterestEarningAssets: 2_640_000,
      averageInterestBearingLiabilities: 1_640_000,
      averageLoans: 1_105_000,
      averageDeposits: 1_905_000,
      interestBearingDeposits: 1_235_000,
      noninterestBearingDeposits: 725_000,

      nonperformingLoans: 7_200,
      nonperformingAssets: 10_500,
      grossChargeOffs: 7_500,
      recoveries: 2_400,

      cet1Capital: 227_000,
      tier1Capital: 233_000,
      totalCapital: 318_000,
      riskWeightedAssets: 1_720_000,
      leverageExposure: 3_500_000,
      liquidityCoverageRatio: 118,
      commonSharesOutstanding: 3_005,
    },
  },
  {
    period: 'FY2023',
    data: {
      interestIncome: 137_000,
      interestExpense: 53_000,
      investmentBankingRevenue: 7_700,
      marketsRevenue: 21_000,
      assetManagementRevenue: 16_700,
      fiduciaryAndOtherRevenue: 19_300,
      compensationExpense: 50_500,
      occupancyExpense: 3_450,
      technologyExpense: 11_200,
      professionalServicesExpense: 4_200,
      otherNoninterestExpense: 15_400,
      provisionForCreditLosses: 6_900,
      effectiveTaxRate: 0.22,
      preferredDividends: 1_700,
      basicWeightedAvgShares: 3_000,
      dilutedWeightedAvgShares: 3_010,

      cashAndDueFromBanks: 340_000,
      depositsWithBanks: 455_000,
      tradingAssets: 600_000,
      investmentSecurities: 640_000,
      loans: 1_190_000,
      allowanceForCreditLosses: 22_500,
      premisesAndEquipment: 16_000,
      goodwill: 68_700,
      intangibleAssets: 4_600,
      otherAssets: 100_000,
      deposits: 2_075_000,
      federalFundsPurchased: 60_000,
      repurchaseAgreements: 175_000,
      shortTermBorrowings: 90_000,
      longTermDebt: 345_000,
      otherLiabilities: 251_800,
      preferredStock: 30_000,
      commonStock: 3_200,
      additionalPaidInCapital: 95_000,
      accumulatedOtherComprehensiveIncome: -45_000,
      treasuryStock: -150_000,

      depreciationAndAmortisation: 4_900,
      stockBasedCompensation: 2_100,
      securitiesPurchasesAndSales: -25_000,
      capitalExpenditures: -5_500,
      dividendsPaid: -14_000,
      shareRepurchases: -15_000,
      debtIssuanceAndRepayments: 6_000,

      averageInterestEarningAssets: 2_760_000,
      averageInterestBearingLiabilities: 1_830_000,
      averageLoans: 1_160_000,
      averageDeposits: 2_018_000,
      interestBearingDeposits: 1_310_000,
      noninterestBearingDeposits: 765_000,

      nonperformingLoans: 9_800,
      nonperformingAssets: 14_000,
      grossChargeOffs: 9_500,
      recoveries: 3_000,

      cet1Capital: 245_000,
      tier1Capital: 251_500,
      totalCapital: 340_000,
      riskWeightedAssets: 1_830_000,
      leverageExposure: 3_680_000,
      liquidityCoverageRatio: 112,
      commonSharesOutstanding: 2_985,
    },
  },
  {
    period: 'FY2024',
    data: {
      interestIncome: 158_000,
      interestExpense: 65_000,
      investmentBankingRevenue: 9_400,
      marketsRevenue: 24_700,
      assetManagementRevenue: 18_100,
      fiduciaryAndOtherRevenue: 21_600,
      compensationExpense: 56_500,
      occupancyExpense: 3_600,
      technologyExpense: 12_800,
      professionalServicesExpense: 4_700,
      otherNoninterestExpense: 16_600,
      provisionForCreditLosses: 6_200,
      effectiveTaxRate: 0.23,
      preferredDividends: 1_700,
      basicWeightedAvgShares: 2_965,
      dilutedWeightedAvgShares: 2_975,

      cashAndDueFromBanks: 360_000,
      depositsWithBanks: 480_000,
      tradingAssets: 640_000,
      investmentSecurities: 665_000,
      loans: 1_265_000,
      allowanceForCreditLosses: 23_000,
      premisesAndEquipment: 16_500,
      goodwill: 68_700,
      intangibleAssets: 4_400,
      otherAssets: 108_000,
      deposits: 2_205_000,
      federalFundsPurchased: 55_000,
      repurchaseAgreements: 185_000,
      shortTermBorrowings: 100_000,
      longTermDebt: 365_000,
      otherLiabilities: 254_600,
      preferredStock: 30_000,
      commonStock: 3_200,
      additionalPaidInCapital: 100_000,
      accumulatedOtherComprehensiveIncome: -35_000,
      treasuryStock: -165_000,

      depreciationAndAmortisation: 5_300,
      stockBasedCompensation: 2_300,
      securitiesPurchasesAndSales: -20_000,
      capitalExpenditures: -6_000,
      dividendsPaid: -15_500,
      shareRepurchases: -18_000,
      debtIssuanceAndRepayments: 7_000,

      averageInterestEarningAssets: 2_900_000,
      averageInterestBearingLiabilities: 1_985_000,
      averageLoans: 1_228_000,
      averageDeposits: 2_140_000,
      interestBearingDeposits: 1_400_000,
      noninterestBearingDeposits: 805_000,

      nonperformingLoans: 9_000,
      nonperformingAssets: 13_000,
      grossChargeOffs: 10_500,
      recoveries: 3_600,

      cet1Capital: 260_000,
      tier1Capital: 267_000,
      totalCapital: 357_000,
      riskWeightedAssets: 1_930_000,
      leverageExposure: 3_870_000,
      liquidityCoverageRatio: 115,
      commonSharesOutstanding: 2_960,
    },
  },
  {
    period: 'FY2025',
    data: {
      interestIncome: 168_000,
      interestExpense: 68_000,
      investmentBankingRevenue: 10_800,
      marketsRevenue: 26_500,
      assetManagementRevenue: 19_700,
      fiduciaryAndOtherRevenue: 23_500,
      compensationExpense: 61_000,
      occupancyExpense: 3_750,
      technologyExpense: 14_100,
      professionalServicesExpense: 5_100,
      otherNoninterestExpense: 17_800,
      provisionForCreditLosses: 5_400,
      effectiveTaxRate: 0.22,
      preferredDividends: 1_700,
      basicWeightedAvgShares: 2_935,
      dilutedWeightedAvgShares: 2_945,

      cashAndDueFromBanks: 385_000,
      depositsWithBanks: 505_000,
      tradingAssets: 675_000,
      investmentSecurities: 690_000,
      loans: 1_340_000,
      allowanceForCreditLosses: 24_500,
      premisesAndEquipment: 17_000,
      goodwill: 68_700,
      intangibleAssets: 4_300,
      otherAssets: 115_000,
      deposits: 2_345_000,
      federalFundsPurchased: 50_000,
      repurchaseAgreements: 200_000,
      shortTermBorrowings: 105_000,
      longTermDebt: 385_000,
      otherLiabilities: 245_500,
      preferredStock: 30_000,
      commonStock: 3_200,
      additionalPaidInCapital: 105_000,
      accumulatedOtherComprehensiveIncome: -25_000,
      treasuryStock: -180_000,

      depreciationAndAmortisation: 5_700,
      stockBasedCompensation: 2_500,
      securitiesPurchasesAndSales: -18_000,
      capitalExpenditures: -6_500,
      dividendsPaid: -16_500,
      shareRepurchases: -17_000,
      debtIssuanceAndRepayments: 8_000,

      averageInterestEarningAssets: 3_040_000,
      averageInterestBearingLiabilities: 2_110_000,
      averageLoans: 1_295_000,
      averageDeposits: 2_270_000,
      interestBearingDeposits: 1_490_000,
      noninterestBearingDeposits: 855_000,

      nonperformingLoans: 8_400,
      nonperformingAssets: 12_000,
      grossChargeOffs: 11_000,
      recoveries: 4_000,

      cet1Capital: 268_000,
      tier1Capital: 275_000,
      totalCapital: 368_000,
      riskWeightedAssets: 2_030_000,
      leverageExposure: 4_050_000,
      liquidityCoverageRatio: 121,
      commonSharesOutstanding: 2_940,
    },
  },
];

/* ------------------------------------------------------------------ */
/* FY2026E: nine-month actuals + estimated Q4                          */
/* ------------------------------------------------------------------ */

const NINE_MONTH_2026: RawInputs = {
  interestIncome: 128_000,
  interestExpense: 51_000,
  investmentBankingRevenue: 8_400,
  marketsRevenue: 19_500,
  assetManagementRevenue: 14_900,
  fiduciaryAndOtherRevenue: 17_900,
  compensationExpense: 46_000,
  occupancyExpense: 2_850,
  technologyExpense: 10_800,
  professionalServicesExpense: 3_900,
  otherNoninterestExpense: 13_500,
  provisionForCreditLosses: 4_200,
  effectiveTaxRate: 0.22,
  preferredDividends: 1_275,
  basicWeightedAvgShares: 2_925,
  dilutedWeightedAvgShares: 2_935,

  cashAndDueFromBanks: 400_000,
  depositsWithBanks: 520_000,
  tradingAssets: 695_000,
  investmentSecurities: 705_000,
  loans: 1_385_000,
  allowanceForCreditLosses: 25_000,
  premisesAndEquipment: 17_300,
  goodwill: 68_700,
  intangibleAssets: 4_250,
  otherAssets: 120_000,
  deposits: 2_410_000,
  federalFundsPurchased: 50_000,
  repurchaseAgreements: 205_000,
  shortTermBorrowings: 108_000,
  longTermDebt: 390_000,
  otherLiabilities: 300_000,
  preferredStock: 30_000,
  commonStock: 3_200,
  additionalPaidInCapital: 106_500,
  accumulatedOtherComprehensiveIncome: -22_000,
  treasuryStock: -188_000,

  depreciationAndAmortisation: 4_300,
  stockBasedCompensation: 1_900,
  securitiesPurchasesAndSales: -13_000,
  capitalExpenditures: -4_900,
  dividendsPaid: -12_400,
  shareRepurchases: -13_000,
  debtIssuanceAndRepayments: 5_000,

  averageInterestEarningAssets: 2_475_000,
  averageInterestBearingLiabilities: 1_640_000,
  averageLoans: 1_012_000,
  averageDeposits: 1_780_000,
  interestBearingDeposits: 1_525_000,
  noninterestBearingDeposits: 885_000,

  nonperformingLoans: 8_600,
  nonperformingAssets: 12_400,
  grossChargeOffs: 8_400,
  recoveries: 3_100,

  cet1Capital: 274_000,
  tier1Capital: 281_500,
  totalCapital: 376_000,
  riskWeightedAssets: 2_090_000,
  leverageExposure: 4_160_000,
  liquidityCoverageRatio: 119,
  commonSharesOutstanding: 2_930,
};

const Q4_2026_ESTIMATE: RawInputs = {
  interestIncome: 44_000,
  interestExpense: 17_500,
  investmentBankingRevenue: 3_000,
  marketsRevenue: 7_000,
  assetManagementRevenue: 5_200,
  fiduciaryAndOtherRevenue: 6_300,
  compensationExpense: 15_800,
  occupancyExpense: 970,
  technologyExpense: 3_700,
  professionalServicesExpense: 1_350,
  otherNoninterestExpense: 4_600,
  provisionForCreditLosses: 1_400,
  effectiveTaxRate: 0.22,
  preferredDividends: 425,
  basicWeightedAvgShares: 2_920,
  dilutedWeightedAvgShares: 2_930,

  cashAndDueFromBanks: 410_000,
  depositsWithBanks: 535_000,
  tradingAssets: 710_000,
  investmentSecurities: 715_000,
  loans: 1_420_000,
  allowanceForCreditLosses: 25_500,
  premisesAndEquipment: 17_500,
  goodwill: 68_700,
  intangibleAssets: 4_200,
  otherAssets: 123_000,
  deposits: 2_455_000,
  federalFundsPurchased: 50_000,
  repurchaseAgreements: 210_000,
  shortTermBorrowings: 110_000,
  longTermDebt: 395_000,
  otherLiabilities: 287_900,
  preferredStock: 30_000,
  commonStock: 3_200,
  additionalPaidInCapital: 108_000,
  accumulatedOtherComprehensiveIncome: -20_000,
  treasuryStock: -195_000,

  depreciationAndAmortisation: 1_450,
  stockBasedCompensation: 650,
  securitiesPurchasesAndSales: -5_000,
  capitalExpenditures: -1_600,
  dividendsPaid: -4_100,
  shareRepurchases: -4_000,
  debtIssuanceAndRepayments: 3_000,

  averageInterestEarningAssets: 837_500,
  averageInterestBearingLiabilities: 555_000,
  averageLoans: 342_000,
  averageDeposits: 605_000,
  interestBearingDeposits: 1_550_000,
  noninterestBearingDeposits: 905_000,

  nonperformingLoans: 8_900,
  nonperformingAssets: 12_900,
  grossChargeOffs: 2_900,
  recoveries: 1_100,

  cet1Capital: 276_500,
  tier1Capital: 284_000,
  totalCapital: 379_500,
  riskWeightedAssets: 2_110_000,
  leverageExposure: 4_210_000,
  liquidityCoverageRatio: 117,
  commonSharesOutstanding: 2_925,
};

/* ------------------------------------------------------------------ */
/* Segment splits (MANAGED basis — never added to GAAP totals)         */
/* ------------------------------------------------------------------ */

const SEGMENT_SHARES: Record<string, { rev: number[]; ni: number[]; exp: number[] }> = {
  // [CCB, CIB, AWM, CORPORATE]; CORPORATE is the residual so totals tie.
  FY2021: { rev: [0.405, 0.36, 0.135, 0.1], ni: [0.53, 0.27, 0.15, 0.05], exp: [0.44, 0.33, 0.14, 0.09] },
  FY2022: { rev: [0.4, 0.37, 0.135, 0.095], ni: [0.5, 0.28, 0.16, 0.06], exp: [0.44, 0.33, 0.14, 0.09] },
  FY2023: { rev: [0.4, 0.375, 0.14, 0.085], ni: [0.52, 0.28, 0.15, 0.05], exp: [0.44, 0.33, 0.14, 0.09] },
  FY2024: { rev: [0.395, 0.38, 0.14, 0.085], ni: [0.53, 0.27, 0.15, 0.05], exp: [0.44, 0.33, 0.14, 0.09] },
  FY2025: { rev: [0.39, 0.385, 0.14, 0.085], ni: [0.53, 0.28, 0.14, 0.05], exp: [0.44, 0.33, 0.14, 0.09] },
  FY2026E: { rev: [0.39, 0.385, 0.14, 0.085], ni: [0.53, 0.28, 0.14, 0.05], exp: [0.44, 0.33, 0.14, 0.09] },
};

const SEGMENT_META = [
  { id: 'CCB' as const, label: 'Consumer & Community Banking' },
  { id: 'CIB' as const, label: 'Commercial & Investment Bank' },
  { id: 'AWM' as const, label: 'Asset & Wealth Management' },
  { id: 'CORP' as const, label: 'Corporate' },
];

/* ------------------------------------------------------------------ */
/* Builders                                                            */
/* ------------------------------------------------------------------ */

/** Total assets from raw components. */
function totalAssets(d: RawInputs): number {
  return (
    d.cashAndDueFromBanks +
    d.depositsWithBanks +
    d.tradingAssets +
    d.investmentSecurities +
    d.loans -
    d.allowanceForCreditLosses +
    d.premisesAndEquipment +
    d.goodwill +
    d.intangibleAssets +
    d.otherAssets
  );
}

function totalLiabilities(d: RawInputs): number {
  return (
    d.deposits +
    d.federalFundsPurchased +
    d.repurchaseAgreements +
    d.shortTermBorrowings +
    d.longTermDebt +
    d.otherLiabilities
  );
}

/**
 * Retained earnings is the balancing item so the demonstration balance
 * sheet always satisfies the accounting identity exactly.
 */
function plugRetainedEarnings(d: RawInputs): number {
  const equityItems =
    d.preferredStock +
    d.commonStock +
    d.additionalPaidInCapital +
    d.accumulatedOtherComprehensiveIncome +
    d.treasuryStock;
  return totalAssets(d) - totalLiabilities(d) - equityItems;
}

/**
 * Operating cash-flow residual so the cash-flow statement ties to the
 * period-over-period change in cash & due from banks + deposits with banks.
 */
function plugOperatingCashFlow(
  d: RawInputs,
  netIncome: number,
  beginningCash: number,
  endingCash: number,
): number {
  const investing = d.securitiesPurchasesAndSales + d.capitalExpenditures;
  const financing = d.dividendsPaid + d.shareRepurchases + d.debtIssuanceAndRepayments;
  const deltaCash = endingCash - beginningCash;
  const otherOperating =
    netIncome + d.depreciationAndAmortisation + d.provisionForCreditLosses + d.stockBasedCompensation;
  return deltaCash - investing - financing - otherOperating;
}

function buildSegments(
  key: string,
  netRevenue: number,
  netIncome: number,
  expenses: number,
): SegmentRow[] {
  const s = SEGMENT_SHARES[key];
  if (!s) return [];
  const make = (total: number, shares: number[]) => {
    const a = Math.round(total * shares[0]);
    const b = Math.round(total * shares[1]);
    const c = Math.round(total * shares[2]);
    return [a, b, c, total - a - b - c];
  };
  const rev = make(netRevenue, s.rev);
  const ni = make(netIncome, s.ni);
  const exp = make(expenses, s.exp);
  return SEGMENT_META.map((m, i) => ({
    id: m.id,
    label: m.label,
    netRevenue: rev[i],
    netIncome: ni[i],
    expenses: exp[i],
    basis: 'MANAGED' as const,
  }));
}

function noninterestRevenueOf(d: RawInputs): number {
  return d.investmentBankingRevenue + d.marketsRevenue + d.assetManagementRevenue + d.fiduciaryAndOtherRevenue;
}

function expensesOf(d: RawInputs): number {
  return (
    d.compensationExpense +
    d.occupancyExpense +
    d.technologyExpense +
    d.professionalServicesExpense +
    d.otherNoninterestExpense
  );
}

function netIncomeOf(d: RawInputs): number {
  const nii = d.interestIncome - d.interestExpense;
  const pretax = nii + noninterestRevenueOf(d) - expensesOf(d) - d.provisionForCreditLosses;
  return pretax * (1 - d.effectiveTaxRate);
}

/* ------------------------------------------------------------------ */
/* Credit detail: consumer vs wholesale split & delinquency (demo)     */
/* ------------------------------------------------------------------ */

export interface CreditDetailPoint {
  period: FiscalPeriod;
  grossChargeOffs: number;
  recoveries: number;
  consumerChargeOffs: number;
  wholesaleChargeOffs: number;
  /** Balances 30+ days past due (consumer + wholesale). */
  delinquency30Plus: number;
  /** Balances 90+ days past due. */
  delinquency90Plus: number;
}

function buildCreditDetail(): CreditDetailPoint[] {
  return RAW_YEARS.map((y) => {
    const d = y.data;
    const consumerShare = 0.62; // demonstration split
    const consumer = Math.round(d.grossChargeOffs * consumerShare);
    return {
      period: y.period,
      grossChargeOffs: d.grossChargeOffs,
      recoveries: d.recoveries,
      consumerChargeOffs: consumer,
      wholesaleChargeOffs: d.grossChargeOffs - consumer,
      delinquency30Plus: Math.round(d.loans * 0.018),
      delinquency90Plus: Math.round(d.loans * 0.0065),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Dataset assembly                                                    */
/* ------------------------------------------------------------------ */

export const OPENING_CASH_FY2020 = 640_000; // demonstration opening cash (cash + deposits with banks)

function buildYear(raw: RawYear, beginningCash: number): PeriodData {
  const d = { ...raw.data };
  const retainedEarnings = plugRetainedEarnings(d);
  const endingCash = d.cashAndDueFromBanks + d.depositsWithBanks;
  const ni = netIncomeOf(d);
  const operating = plugOperatingCashFlow(d, ni, beginningCash, endingCash);
  const netRevenue = d.interestIncome - d.interestExpense + noninterestRevenueOf(d);

  const inputs: PeriodInputs = {
    ...d,
    retainedEarnings,
    changesInOperatingAssetsAndLiabilities: operating,
  };

  return {
    period: raw.period,
    inputs,
    segments: buildSegments(raw.period, netRevenue, ni, expensesOf(d)),
  };
}

function buildEstimateParts(): { nineMonth: PeriodInputs; q4: PeriodInputs } {
  const nineMonth = {
    ...NINE_MONTH_2026,
    retainedEarnings: plugRetainedEarnings(NINE_MONTH_2026),
    changesInOperatingAssetsAndLiabilities: 0, // set precisely in buildEstimate()
  } as PeriodInputs;

  const q4 = {
    ...Q4_2026_ESTIMATE,
    retainedEarnings: plugRetainedEarnings(Q4_2026_ESTIMATE),
    changesInOperatingAssetsAndLiabilities: 0, // set precisely in buildEstimate()
  } as PeriodInputs;

  return { nineMonth, q4 };
}

function assembleYears(): PeriodData[] {
  let cash = OPENING_CASH_FY2020;
  const out: PeriodData[] = [];
  for (const raw of RAW_YEARS) {
    const built = buildYear(raw, cash);
    cash = raw.data.cashAndDueFromBanks + raw.data.depositsWithBanks;
    out.push(built);
  }
  return out;
}

function buildEstimate(): { nineMonth: PeriodInputs; q4: PeriodInputs; fullYear: PeriodInputs; segments: SegmentRow[] } {
  const { nineMonth: nineRaw, q4: q4Raw } = buildEstimateParts();

  // Operating plug: 9M ties FY2025-end cash → 9M-end cash; Q4 ties 9M-end → FY-end.
  const fy2025 = RAW_YEARS[4].data;
  const beginning9M = fy2025.cashAndDueFromBanks + fy2025.depositsWithBanks;
  const end9M = NINE_MONTH_2026.cashAndDueFromBanks + NINE_MONTH_2026.depositsWithBanks;
  const endFY = Q4_2026_ESTIMATE.cashAndDueFromBanks + Q4_2026_ESTIMATE.depositsWithBanks;

  const nineMonth: PeriodInputs = {
    ...nineRaw,
    changesInOperatingAssetsAndLiabilities: plugOperatingCashFlow(
      NINE_MONTH_2026,
      netIncomeOf(NINE_MONTH_2026),
      beginning9M,
      end9M,
    ),
  };
  const q4: PeriodInputs = {
    ...q4Raw,
    changesInOperatingAssetsAndLiabilities: plugOperatingCashFlow(
      Q4_2026_ESTIMATE,
      netIncomeOf(Q4_2026_ESTIMATE),
      end9M,
      endFY,
    ),
  };

  // Full-year estimate = 9M actual + estimated Q4 (balance-sheet items are period-end).
  const fullYear: PeriodInputs = {
    ...q4,
    interestIncome: nineMonth.interestIncome + q4.interestIncome,
    interestExpense: nineMonth.interestExpense + q4.interestExpense,
    investmentBankingRevenue: nineMonth.investmentBankingRevenue + q4.investmentBankingRevenue,
    marketsRevenue: nineMonth.marketsRevenue + q4.marketsRevenue,
    assetManagementRevenue: nineMonth.assetManagementRevenue + q4.assetManagementRevenue,
    fiduciaryAndOtherRevenue: nineMonth.fiduciaryAndOtherRevenue + q4.fiduciaryAndOtherRevenue,
    compensationExpense: nineMonth.compensationExpense + q4.compensationExpense,
    occupancyExpense: nineMonth.occupancyExpense + q4.occupancyExpense,
    technologyExpense: nineMonth.technologyExpense + q4.technologyExpense,
    professionalServicesExpense: nineMonth.professionalServicesExpense + q4.professionalServicesExpense,
    otherNoninterestExpense: nineMonth.otherNoninterestExpense + q4.otherNoninterestExpense,
    provisionForCreditLosses: nineMonth.provisionForCreditLosses + q4.provisionForCreditLosses,
    preferredDividends: nineMonth.preferredDividends + q4.preferredDividends,
    depreciationAndAmortisation: nineMonth.depreciationAndAmortisation + q4.depreciationAndAmortisation,
    stockBasedCompensation: nineMonth.stockBasedCompensation + q4.stockBasedCompensation,
    changesInOperatingAssetsAndLiabilities:
      nineMonth.changesInOperatingAssetsAndLiabilities + q4.changesInOperatingAssetsAndLiabilities,
    securitiesPurchasesAndSales: nineMonth.securitiesPurchasesAndSales + q4.securitiesPurchasesAndSales,
    capitalExpenditures: nineMonth.capitalExpenditures + q4.capitalExpenditures,
    dividendsPaid: nineMonth.dividendsPaid + q4.dividendsPaid,
    shareRepurchases: nineMonth.shareRepurchases + q4.shareRepurchases,
    debtIssuanceAndRepayments: nineMonth.debtIssuanceAndRepayments + q4.debtIssuanceAndRepayments,
    averageInterestEarningAssets: nineMonth.averageInterestEarningAssets + q4.averageInterestEarningAssets,
    averageInterestBearingLiabilities:
      nineMonth.averageInterestBearingLiabilities + q4.averageInterestBearingLiabilities,
    averageLoans: nineMonth.averageLoans + q4.averageLoans,
    averageDeposits: nineMonth.averageDeposits + q4.averageDeposits,
    grossChargeOffs: nineMonth.grossChargeOffs + q4.grossChargeOffs,
    recoveries: nineMonth.recoveries + q4.recoveries,
  };

  const netRevenue = fullYear.interestIncome - fullYear.interestExpense + noninterestRevenueOf(fullYear);
  const segments = buildSegments('FY2026E', netRevenue, netIncomeOf(fullYear), expensesOf(fullYear));

  return { nineMonth, q4, fullYear, segments };
}

/* ------------------------------------------------------------------ */
/* Quarterly demonstration series                                      */
/* ------------------------------------------------------------------ */

function buildQuarterly(): QuarterlyPoint[] {
  const factors = [0.24, 0.25, 0.25, 0.26, 0.245, 0.25, 0.25, 0.255]; // sums to 2.0 across 2 years
  const out: QuarterlyPoint[] = [];
  let i = 0;
  for (const year of [2024, 2025]) {
    const data = RAW_YEARS[year === 2024 ? 3 : 4].data;
    const nii = data.interestIncome - data.interestExpense;
    const ni = netIncomeOf(data);
    for (let q = 1; q <= 4; q++) {
      const f = factors[i];
      const half = f * 2; // share of the full year for this quarter
      const yieldBase = nii / data.averageInterestEarningAssets;
      out.push({
        period: `${year}Q${q}`,
        calendarYear: year,
        quarter: q,
        netInterestIncome: Math.round(nii * half),
        netIncome: Math.round(ni * half),
        netChargeOffRate:
          ((data.grossChargeOffs - data.recoveries) / data.averageLoans) * half * 4 +
          (q % 2 === 0 ? 0.0003 : -0.0003),
        cet1Ratio: data.cet1Capital / data.riskWeightedAssets + (q - 2.5) * 0.0006,
        loans: Math.round(data.loans * (0.94 + 0.015 * (i % 4) + (year === 2025 ? 0.03 : 0))),
        deposits: Math.round(data.deposits * (0.95 + 0.012 * (i % 4) + (year === 2025 ? 0.03 : 0))),
        netYield: yieldBase + (q - 2.5) * 0.0004,
      });
      i++;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Public dataset                                                      */
/* ------------------------------------------------------------------ */

export interface DemoDataset {
  periods: PeriodData[];
  byPeriod: Map<FiscalPeriod, PeriodData>;
  estimate: {
    nineMonth: PeriodInputs;
    q4: PeriodInputs;
    fullYear: PeriodInputs;
    segments: SegmentRow[];
  };
  quarterly: QuarterlyPoint[];
  creditDetail: CreditDetailPoint[];
  openingCashFy2020: number;
}

function build(): DemoDataset {
  const periods = assembleYears();
  const estimate = buildEstimate();
  const withEstimate: PeriodData[] = [
    ...periods,
    { period: 'FY2026E', inputs: estimate.fullYear, segments: estimate.segments },
  ];
  const byPeriod = new Map<FiscalPeriod, PeriodData>(withEstimate.map((p) => [p.period, p]));
  return {
    periods: withEstimate,
    byPeriod,
    estimate,
    quarterly: buildQuarterly(),
    creditDetail: buildCreditDetail(),
    openingCashFy2020: OPENING_CASH_FY2020,
  };
}

export const DEMO_DATASET: DemoDataset = build();

export const DEMO_DATA_NOTICE =
  'Synthetic demonstration dataset. These values are NOT reported JPMorgan Chase & Co. results. Import official figures via CSV/XLSX on the Settings page to replace them.';
