/**
 * Forecast engine.
 *
 * FY2026E is built from nine-month actual results + an estimated Q4
 * (computeEstimateYear). FY2027–FY2031 are produced by runForecast() from
 * editable assumptions. All functions are pure; the UI never holds formulas.
 */

import { computeIncomeStatement, totalNoninterestRevenue, type IncomeInputs } from './incomeStatement';
import { computeBalanceSheet, computeCashFlow, type BalanceSheetInputs } from './balanceSheet';
import { computeNcoRate, computeAllowanceCoverage } from './creditRisk';
import { computeCet1Ratio, computeTbvps } from './capital';
import type { DataClassification, ForecastAssumptions, FiscalPeriod, SegmentRow } from '../types';

/* ------------------------------------------------------------------ */
/* Raw period inputs (the single source of truth per period)           */
/* ------------------------------------------------------------------ */

export interface PeriodInputs {
  /* Income statement */
  interestIncome: number;
  interestExpense: number;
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
  effectiveTaxRate: number;
  preferredDividends: number;
  basicWeightedAvgShares: number;
  dilutedWeightedAvgShares: number;
  /**
   * Reported total noninterest income (SEC XBRL `NoninterestIncome`). When
   * present the engine uses it instead of summing the four components, which
   * banks do not tag individually. See incomeStatement.ts.
   */
  noninterestIncomeTotal?: number;
  /** Reported total noninterest expense (`NoninterestExpense`). Same rule. */
  noninterestExpenseTotal?: number;

  /* Balance sheet */
  cashAndDueFromBanks: number;
  depositsWithBanks: number;
  tradingAssets: number;
  investmentSecurities: number;
  loans: number;
  allowanceForCreditLosses: number;
  premisesAndEquipment: number;
  goodwill: number;
  intangibleAssets: number;
  otherAssets: number;
  deposits: number;
  federalFundsPurchased: number;
  repurchaseAgreements: number;
  shortTermBorrowings: number;
  longTermDebt: number;
  otherLiabilities: number;
  preferredStock: number;
  commonStock: number;
  additionalPaidInCapital: number;
  retainedEarnings: number;
  accumulatedOtherComprehensiveIncome: number;
  treasuryStock: number; // negative

  /* Cash flow */
  depreciationAndAmortisation: number;
  stockBasedCompensation: number;
  changesInOperatingAssetsAndLiabilities: number;
  securitiesPurchasesAndSales: number;
  capitalExpenditures: number;
  dividendsPaid: number; // negative
  shareRepurchases: number; // negative
  debtIssuanceAndRepayments: number;

  /* Banking averages & deposits mix */
  averageInterestEarningAssets: number;
  averageInterestBearingLiabilities: number;
  averageLoans: number;
  averageDeposits: number;
  interestBearingDeposits: number;
  noninterestBearingDeposits: number;

  /* Credit */
  nonperformingLoans: number;
  nonperformingAssets: number;
  grossChargeOffs: number;
  recoveries: number;

  /* Capital */
  cet1Capital: number;
  tier1Capital: number;
  totalCapital: number;
  riskWeightedAssets: number;
  leverageExposure: number;
  liquidityCoverageRatio: number | null;
  commonSharesOutstanding: number;
}

export interface PeriodData {
  period: FiscalPeriod;
  inputs: PeriodInputs;
  segments?: SegmentRow[];
}

/* ------------------------------------------------------------------ */
/* Derived statements                                                  */
/* ------------------------------------------------------------------ */

export interface DerivedStatements {
  income: ReturnType<typeof computeIncomeStatement>;
  balance: ReturnType<typeof computeBalanceSheet>;
  cashflow: ReturnType<typeof computeCashFlow>;
  netInterestIncome: number;
  noninterestRevenue: number;
  /** TBVPS in USD using period-end tangible common equity & shares. */
  tbvps: number | null;
  bookValuePerShare: number | null;
  cet1Ratio: number | null;
  ncoRate: number | null;
  nplRatio: number | null;
  allowanceCoverage: number | null;
  netYield: number | null;
  returnOnCommonEquity: number | null;
}

function toIncomeInputs(p: PeriodInputs): IncomeInputs {
  return {
    interestIncome: p.interestIncome,
    interestExpense: p.interestExpense,
    noninterestRevenue:
      p.investmentBankingRevenue + p.marketsRevenue + p.assetManagementRevenue + p.fiduciaryAndOtherRevenue,
    investmentBankingRevenue: p.investmentBankingRevenue,
    marketsRevenue: p.marketsRevenue,
    assetManagementRevenue: p.assetManagementRevenue,
    fiduciaryAndOtherRevenue: p.fiduciaryAndOtherRevenue,
    compensationExpense: p.compensationExpense,
    occupancyExpense: p.occupancyExpense,
    technologyExpense: p.technologyExpense,
    professionalServicesExpense: p.professionalServicesExpense,
    otherNoninterestExpense: p.otherNoninterestExpense,
    provisionForCreditLosses: p.provisionForCreditLosses,
    effectiveTaxRate: p.effectiveTaxRate,
    preferredDividends: p.preferredDividends,
    basicWeightedAvgShares: p.basicWeightedAvgShares,
    dilutedWeightedAvgShares: p.dilutedWeightedAvgShares,
    noninterestIncomeTotal: p.noninterestIncomeTotal,
    noninterestExpenseTotal: p.noninterestExpenseTotal,
  };
}

function toBalanceInputs(p: PeriodInputs): BalanceSheetInputs {
  return {
    assets: {
      cashAndDueFromBanks: p.cashAndDueFromBanks,
      depositsWithBanks: p.depositsWithBanks,
      tradingAssets: p.tradingAssets,
      investmentSecurities: p.investmentSecurities,
      loans: p.loans,
      allowanceForCreditLosses: p.allowanceForCreditLosses,
      premisesAndEquipment: p.premisesAndEquipment,
      goodwill: p.goodwill,
      intangibleAssets: p.intangibleAssets,
      otherAssets: p.otherAssets,
    },
    liabilities: {
      deposits: p.deposits,
      federalFundsPurchased: p.federalFundsPurchased,
      repurchaseAgreements: p.repurchaseAgreements,
      shortTermBorrowings: p.shortTermBorrowings,
      longTermDebt: p.longTermDebt,
      otherLiabilities: p.otherLiabilities,
    },
    equity: {
      preferredStock: p.preferredStock,
      commonStock: p.commonStock,
      additionalPaidInCapital: p.additionalPaidInCapital,
      retainedEarnings: p.retainedEarnings,
      accumulatedOtherComprehensiveIncome: p.accumulatedOtherComprehensiveIncome,
      treasuryStock: p.treasuryStock,
    },
  };
}

/** Derive all calculated metrics for one period from its raw inputs.
 *
 * `intangiblesComplete` is false when goodwill or other intangibles are
 * NOT_TAGGED for the period: tangible common equity and TBVPS are then null
 * instead of a figure computed without the intangible deduction.
 *
 * `classifications` (per input key) nulls out every derived ratio whose
 * inputs the source never tagged — a NOT_TAGGED placeholder is a zero that
 * must never surface as a reported-looking ratio (0.00% NCO, 0.00% NPL…).
 */
export function derivePeriod(
  p: PeriodInputs,
  previous?: PeriodInputs,
  opts?: {
    intangiblesComplete?: boolean;
    classifications?: Record<string, DataClassification>;
  },
): DerivedStatements {
  const nt = (key: string) => opts?.classifications?.[key] === 'NOT_TAGGED';
  const income = computeIncomeStatement(toIncomeInputs(p));
  const balance = computeBalanceSheet(toBalanceInputs(p));
  if (opts?.intangiblesComplete === false) balance.tangibleCommonEquity = null;
  const cashflow = computeCashFlow({
    netIncome: income.netIncome,
    depreciationAndAmortisation: p.depreciationAndAmortisation,
    provisionForCreditLosses: p.provisionForCreditLosses,
    stockBasedCompensation: p.stockBasedCompensation,
    changesInOperatingAssetsAndLiabilities: p.changesInOperatingAssetsAndLiabilities,
    securitiesPurchasesAndSales: p.securitiesPurchasesAndSales,
    capitalExpenditures: p.capitalExpenditures,
    dividendsPaid: p.dividendsPaid,
    shareRepurchases: p.shareRepurchases,
    debtIssuanceAndRepayments: p.debtIssuanceAndRepayments,
  });

  const noninterestRevenue = totalNoninterestRevenue(toIncomeInputs(p));
  const netInterestIncome = income.netInterestIncome;

  const tbvps =
    balance.tangibleCommonEquity != null
      ? computeTbvps(balance.tangibleCommonEquity, p.commonSharesOutstanding)
      : null;
  const bookValuePerShare =
    p.commonSharesOutstanding > 0 ? balance.commonEquity / p.commonSharesOutstanding : null;
  const cet1Ratio =
    nt('cet1Capital') || nt('riskWeightedAssets') ? null : computeCet1Ratio(p.cet1Capital, p.riskWeightedAssets);
  const ncoRate =
    nt('grossChargeOffs') || nt('recoveries') || nt('averageLoans')
      ? null
      : computeNcoRate(p.grossChargeOffs - p.recoveries, p.averageLoans);
  const nplRatio = nt('nonperformingLoans') ? null : p.loans > 0 ? p.nonperformingLoans / p.loans : null;
  const allowanceCoverage =
    nt('allowanceForCreditLosses') || nt('loans') ? null : computeAllowanceCoverage(p.allowanceForCreditLosses, p.loans);
  const netYield =
    nt('averageInterestEarningAssets') || p.averageInterestEarningAssets <= 0
      ? null
      : netInterestIncome / p.averageInterestEarningAssets;
  const averageCommonEquity = previous
    ? (balance.commonEquity + computeBalanceSheet(toBalanceInputs(previous)).commonEquity) / 2
    : balance.commonEquity;
  const returnOnCommonEquity =
    averageCommonEquity !== 0 ? income.netIncomeToCommon / averageCommonEquity : null;

  return {
    income,
    balance,
    cashflow,
    netInterestIncome,
    noninterestRevenue,
    tbvps,
    bookValuePerShare,
    cet1Ratio,
    ncoRate,
    nplRatio,
    allowanceCoverage,
    netYield,
    returnOnCommonEquity,
  };
}

/* ------------------------------------------------------------------ */
/* FY2026E: nine-month actuals + estimated Q4                          */
/* ------------------------------------------------------------------ */

/** Sum two partial-year input sets (9M actual + Q4 estimate) into a full-year estimate. */
export function buildEstimateYearInputs(nineMonth: PeriodInputs, q4Estimate: PeriodInputs): PeriodInputs {
  const sum = (k: keyof PeriodInputs): number => {
    const a = nineMonth[k];
    const b = q4Estimate[k];
    if (typeof a === 'number' && typeof b === 'number') return a + b;
    return (a as number) ?? (b as number);
  };

  return {
    interestIncome: sum('interestIncome'),
    interestExpense: sum('interestExpense'),
    investmentBankingRevenue: sum('investmentBankingRevenue'),
    marketsRevenue: sum('marketsRevenue'),
    assetManagementRevenue: sum('assetManagementRevenue'),
    fiduciaryAndOtherRevenue: sum('fiduciaryAndOtherRevenue'),
    compensationExpense: sum('compensationExpense'),
    occupancyExpense: sum('occupancyExpense'),
    technologyExpense: sum('technologyExpense'),
    professionalServicesExpense: sum('professionalServicesExpense'),
    otherNoninterestExpense: sum('otherNoninterestExpense'),
    provisionForCreditLosses: sum('provisionForCreditLosses'),
    effectiveTaxRate: q4Estimate.effectiveTaxRate,
    preferredDividends: sum('preferredDividends'),
    basicWeightedAvgShares: nineMonth.basicWeightedAvgShares,
    dilutedWeightedAvgShares: nineMonth.dilutedWeightedAvgShares,

    cashAndDueFromBanks: q4Estimate.cashAndDueFromBanks,
    depositsWithBanks: q4Estimate.depositsWithBanks,
    tradingAssets: q4Estimate.tradingAssets,
    investmentSecurities: q4Estimate.investmentSecurities,
    loans: q4Estimate.loans,
    allowanceForCreditLosses: q4Estimate.allowanceForCreditLosses,
    premisesAndEquipment: q4Estimate.premisesAndEquipment,
    goodwill: q4Estimate.goodwill,
    intangibleAssets: q4Estimate.intangibleAssets,
    otherAssets: q4Estimate.otherAssets,
    deposits: q4Estimate.deposits,
    federalFundsPurchased: q4Estimate.federalFundsPurchased,
    repurchaseAgreements: q4Estimate.repurchaseAgreements,
    shortTermBorrowings: q4Estimate.shortTermBorrowings,
    longTermDebt: q4Estimate.longTermDebt,
    otherLiabilities: q4Estimate.otherLiabilities,
    preferredStock: q4Estimate.preferredStock,
    commonStock: q4Estimate.commonStock,
    additionalPaidInCapital: q4Estimate.additionalPaidInCapital,
    retainedEarnings: q4Estimate.retainedEarnings,
    accumulatedOtherComprehensiveIncome: q4Estimate.accumulatedOtherComprehensiveIncome,
    treasuryStock: q4Estimate.treasuryStock,

    depreciationAndAmortisation: sum('depreciationAndAmortisation'),
    stockBasedCompensation: sum('stockBasedCompensation'),
    changesInOperatingAssetsAndLiabilities: sum('changesInOperatingAssetsAndLiabilities'),
    securitiesPurchasesAndSales: sum('securitiesPurchasesAndSales'),
    capitalExpenditures: sum('capitalExpenditures'),
    dividendsPaid: sum('dividendsPaid'),
    shareRepurchases: sum('shareRepurchases'),
    debtIssuanceAndRepayments: sum('debtIssuanceAndRepayments'),

    averageInterestEarningAssets: sum('averageInterestEarningAssets'),
    averageInterestBearingLiabilities: sum('averageInterestBearingLiabilities'),
    averageLoans: sum('averageLoans'),
    averageDeposits: sum('averageDeposits'),
    interestBearingDeposits: q4Estimate.interestBearingDeposits,
    noninterestBearingDeposits: q4Estimate.noninterestBearingDeposits,

    nonperformingLoans: q4Estimate.nonperformingLoans,
    nonperformingAssets: q4Estimate.nonperformingAssets,
    grossChargeOffs: sum('grossChargeOffs'),
    recoveries: sum('recoveries'),

    cet1Capital: q4Estimate.cet1Capital,
    tier1Capital: q4Estimate.tier1Capital,
    totalCapital: q4Estimate.totalCapital,
    riskWeightedAssets: q4Estimate.riskWeightedAssets,
    leverageExposure: q4Estimate.leverageExposure,
    liquidityCoverageRatio: q4Estimate.liquidityCoverageRatio,
    commonSharesOutstanding: q4Estimate.commonSharesOutstanding,
  };
}

/* ------------------------------------------------------------------ */
/* FY2027E–FY2031E: assumption-driven forecast                         */
/* ------------------------------------------------------------------ */

export type ExpenseMode = 'GROWTH' | 'EFFICIENCY_TARGET';
export type ProvisionMode = 'COVERAGE_ROLL' | 'PROVISION_RATIO';

export interface ForecastOptions {
  expenseMode?: ExpenseMode;
  provisionMode?: ProvisionMode;
  /**
   * False when the base period's goodwill/intangibles are NOT_TAGGED: forecast
   * years then report null tangible equity / TBVPS instead of a figure
   * computed without the intangible deduction. Defaults to true.
   */
  intangiblesComplete?: boolean;
  /**
   * Per-input classifications of the base period (NOT_TAGGED keys inherited
   * by the forecast): derived ratios built from those inputs stay null in the
   * forecast years instead of turning a missing fact into a 0.00% ratio.
   */
  classifications?: Record<string, DataClassification>;
}

export interface ForecastYearResult {
  period: FiscalPeriod;
  inputs: PeriodInputs;
  derived: DerivedStatements;
  warnings: string[];
}

export interface ForecastResult {
  years: ForecastYearResult[];
  warnings: string[];
}

const FORECAST_PERIOD_LIST: FiscalPeriod[] = ['FY2027E', 'FY2028E', 'FY2029E', 'FY2030E', 'FY2031E'];

/**
 * Run the five-year forecast FY2027E–FY2031E from a base period (FY2025 actual
 * or FY2026E estimate) and a set of editable assumptions.
 */
export function runForecast(
  base: PeriodInputs,
  assumptions: ForecastAssumptions,
  options: ForecastOptions = {},
): ForecastResult {
  const expenseMode = options.expenseMode ?? 'GROWTH';
  const provisionMode = options.provisionMode ?? 'COVERAGE_ROLL';
  const years: ForecastYearResult[] = [];
  const warnings: string[] = [];

  const a = assumptions;
  validateAssumptions(a, warnings);

  let prev = cloneInputs(base);

  for (const period of FORECAST_PERIOD_LIST) {
    const w: string[] = [];
    const next = cloneInputs(prev);

    /* ---- Balance sheet drivers ---- */
    next.loans = prev.loans * (1 + a.loanGrowth);
    next.deposits = prev.deposits * (1 + a.depositGrowth);
    const earningAssetsPrevEnd = prev.loans + prev.investmentSecurities + prev.depositsWithBanks + prev.tradingAssets;
    const earningAssets = earningAssetsPrevEnd * (1 + a.interestEarningAssetGrowth);
    next.depositsWithBanks = prev.depositsWithBanks * (1 + a.interestEarningAssetGrowth);
    next.tradingAssets = prev.tradingAssets * (1 + a.interestEarningAssetGrowth * 0.5);
    // Investment securities balance the earning-asset target alongside loans, deposits with banks & trading assets.
    next.investmentSecurities = earningAssets - next.loans - next.depositsWithBanks - next.tradingAssets;
    if (next.investmentSecurities < 0) {
      w.push(`${period}: implied investment securities are negative — growth assumptions may be too aggressive.`);
    }
    next.cashAndDueFromBanks = prev.cashAndDueFromBanks * (1 + a.depositGrowth * 0.5);
    next.premisesAndEquipment = prev.premisesAndEquipment * (1 + a.occupancyGrowth);
    next.otherAssets = prev.otherAssets * (1 + a.interestEarningAssetGrowth);
    next.goodwill = prev.goodwill;
    next.intangibleAssets = prev.intangibleAssets;

    /* ---- Deposits mix (needed before funding averages) ---- */
    const interestBearingShare = prev.deposits > 0 ? prev.interestBearingDeposits / prev.deposits : 0.6;
    next.interestBearingDeposits = next.deposits * interestBearingShare;
    next.noninterestBearingDeposits = next.deposits - next.interestBearingDeposits;

    next.federalFundsPurchased = prev.federalFundsPurchased * (1 + a.interestEarningAssetGrowth * 0.5);
    next.repurchaseAgreements = prev.repurchaseAgreements * (1 + a.interestEarningAssetGrowth * 0.5);
    next.shortTermBorrowings = prev.shortTermBorrowings * (1 + a.interestEarningAssetGrowth * 0.5);
    next.longTermDebt = prev.longTermDebt;
    next.preferredStock = prev.preferredStock;
    next.commonStock = prev.commonStock;
    next.additionalPaidInCapital = prev.additionalPaidInCapital;
    next.accumulatedOtherComprehensiveIncome = prev.accumulatedOtherComprehensiveIncome;

    /* ---- Averages & credit ---- */
    next.averageLoans = (prev.loans + next.loans) / 2;
    next.averageDeposits = (prev.deposits + next.deposits) / 2;
    next.averageInterestEarningAssets = (earningAssetsPrevEnd + earningAssets) / 2;
    const interestBearingLiabilitiesEnd =
      next.interestBearingDeposits +
      next.federalFundsPurchased +
      next.repurchaseAgreements +
      next.shortTermBorrowings +
      0.5 * next.longTermDebt;
    next.averageInterestBearingLiabilities = (prev.averageInterestBearingLiabilities + interestBearingLiabilitiesEnd) / 2;
    const allowanceTarget = a.allowanceCoverage * next.loans;
    const netChargeOffs = a.netChargeOffRate * next.averageLoans;
    next.grossChargeOffs = netChargeOffs; // recoveries modelled at 0 in forecast
    next.recoveries = 0;
    next.nonperformingLoans = a.nplRatio * next.loans;
    next.nonperformingAssets = next.nonperformingLoans * 1.35;
    const prevAllowance = prev.allowanceForCreditLosses;

    /* ---- Income statement: revenue ---- */
    const nii = a.netInterestMargin * next.averageInterestEarningAssets;
    next.interestExpense = a.fundingCost * next.averageInterestBearingLiabilities;
    next.interestIncome = nii + next.interestExpense;
    next.investmentBankingRevenue = prev.investmentBankingRevenue * (1 + a.investmentBankingGrowth);
    next.marketsRevenue = prev.marketsRevenue * (1 + a.marketsGrowth);
    next.assetManagementRevenue = prev.assetManagementRevenue * (1 + a.assetManagementGrowth);
    next.fiduciaryAndOtherRevenue = prev.fiduciaryAndOtherRevenue * (1 + a.otherNoninterestRevenueGrowth);
    // Reported totals (SEC XBRL mode) — only present when components aren't.
    if (prev.noninterestIncomeTotal != null && next.noninterestIncomeTotal != null) {
      next.noninterestIncomeTotal = prev.noninterestIncomeTotal * (1 + a.noninterestIncomeGrowth);
    }

    /* ---- Income statement: expenses ---- */
    const expenseGrowthSet = {
      compensation: a.compensationGrowth,
      occupancy: a.occupancyGrowth,
      technology: a.technologyGrowth,
      other: a.otherOperatingGrowth,
    };
    let compensation = prev.compensationExpense * (1 + expenseGrowthSet.compensation);
    let occupancy = prev.occupancyExpense * (1 + expenseGrowthSet.occupancy);
    let technology = prev.technologyExpense * (1 + expenseGrowthSet.technology);
    let professional = prev.professionalServicesExpense * (1 + expenseGrowthSet.other);
    let otherOp = prev.otherNoninterestExpense * (1 + expenseGrowthSet.other);

    const noninterestRevenue =
      next.investmentBankingRevenue + next.marketsRevenue + next.assetManagementRevenue + next.fiduciaryAndOtherRevenue;
    const projectedRevenue = nii + noninterestRevenue;

    if (expenseMode === 'EFFICIENCY_TARGET') {
      const targetExpense = a.efficiencyRatio * projectedRevenue;
      const currentExpense = compensation + occupancy + technology + professional + otherOp;
      if (currentExpense > 0) {
        const scale = targetExpense / currentExpense;
        compensation *= scale;
        occupancy *= scale;
        technology *= scale;
        professional *= scale;
        otherOp *= scale;
      }
    }

    next.compensationExpense = compensation;
    next.occupancyExpense = occupancy;
    next.technologyExpense = technology;
    next.professionalServicesExpense = professional;
    next.otherNoninterestExpense = otherOp;

    // Reported total noninterest expense (SEC XBRL mode): grows with its own
    // assumption, or is set directly in efficiency-target mode.
    if (prev.noninterestExpenseTotal != null && next.noninterestExpenseTotal != null) {
      next.noninterestExpenseTotal = prev.noninterestExpenseTotal * (1 + a.noninterestExpenseGrowth);
      const totalRevenue = nii + (next.noninterestIncomeTotal ?? noninterestRevenue);
      if (expenseMode === 'EFFICIENCY_TARGET' && totalRevenue > 0) {
        next.noninterestExpenseTotal = a.efficiencyRatio * totalRevenue;
      }
    }

    /* ---- Provision ---- */
    if (provisionMode === 'PROVISION_RATIO') {
      next.provisionForCreditLosses = a.provisionToLoans * next.averageLoans;
      next.allowanceForCreditLosses = prevAllowance + next.provisionForCreditLosses - netChargeOffs;
    } else {
      next.allowanceForCreditLosses = allowanceTarget;
      next.provisionForCreditLosses = netChargeOffs + (next.allowanceForCreditLosses - prevAllowance);
      if (next.provisionForCreditLosses < 0) {
        next.provisionForCreditLosses = 0;
        w.push(`${period}: modelled provision floored at 0 (allowance release exceeded charge-offs).`);
      }
    }

    /* ---- Tax, shares, preferred ---- */
    next.effectiveTaxRate = prev.effectiveTaxRate;
    next.preferredDividends = prev.preferredDividends;
    next.dilutedWeightedAvgShares = a.dilutedShareCount;
    next.basicWeightedAvgShares = a.dilutedShareCount;

    /* ---- Derived income statement ---- */
    const income = computeIncomeStatement(toIncomeInputs(next));
    const niToCommon = income.netIncomeToCommon;

    /* ---- Dividends & buybacks ---- */
    const dividendsToCommon = Math.max(0, a.dividendPayoutRatio * niToCommon);
    next.dividendsPaid = -dividendsToCommon;
    // Buybacks modelled as % of prior-period common equity (cash outflow, negative).
    const prevCommonEquity = computeBalanceSheet(toBalanceInputs(prev)).commonEquity;
    const repurchase = a.shareRepurchasePctOfEquity * prevCommonEquity;
    next.shareRepurchases = -Math.max(0, repurchase);
    next.stockBasedCompensation = prev.stockBasedCompensation * (1 + a.compensationGrowth);
    next.depreciationAndAmortisation = prev.depreciationAndAmortisation * (1 + a.occupancyGrowth);
    next.capitalExpenditures = prev.capitalExpenditures * (1 + a.technologyGrowth * 0.5);
    next.debtIssuanceAndRepayments = prev.debtIssuanceAndRepayments;

    /* ---- Equity roll-forward ---- */
    const treasury = prev.treasuryStock + next.shareRepurchases; // buybacks negative
    const commonEquityTarget =
      prevCommonEquity + niToCommon + next.dividendsPaid + next.shareRepurchases;
    const totalEquityTarget = commonEquityTarget + next.preferredStock;
    // Retained earnings balances the equity section (transparent plug).
    next.treasuryStock = treasury;
    next.retainedEarnings =
      totalEquityTarget -
      next.preferredStock -
      next.commonStock -
      next.additionalPaidInCapital -
      next.accumulatedOtherComprehensiveIncome -
      next.treasuryStock;

    /* ---- Liabilities: other liabilities balances the sheet ---- */
    const assetsSum =
      next.cashAndDueFromBanks +
      next.depositsWithBanks +
      next.tradingAssets +
      next.investmentSecurities +
      next.loans -
      next.allowanceForCreditLosses +
      next.premisesAndEquipment +
      next.goodwill +
      next.intangibleAssets +
      next.otherAssets;
    const knownLiabs =
      next.deposits +
      next.federalFundsPurchased +
      next.repurchaseAgreements +
      next.shortTermBorrowings +
      next.longTermDebt;
    next.otherLiabilities = assetsSum - knownLiabs - totalEquityTarget;
    if (next.otherLiabilities < 0) {
      w.push(`${period}: balancing item (other liabilities) is negative — review balance-sheet assumptions.`);
    }

    /* ---- Capital ---- */
    next.riskWeightedAssets = prev.riskWeightedAssets * (1 + a.rwaGrowth);
    next.cet1Capital = a.cet1Ratio * next.riskWeightedAssets;
    next.tier1Capital = Math.max(next.cet1Capital, prev.tier1Capital * (1 + a.rwaGrowth));
    next.totalCapital = Math.max(next.tier1Capital, prev.totalCapital * (1 + a.rwaGrowth));
    next.leverageExposure = prev.leverageExposure * (1 + a.interestEarningAssetGrowth);
    next.liquidityCoverageRatio = prev.liquidityCoverageRatio;
    // Shares retired at prior-period book value per share.
    const bvpsPrev = prev.commonSharesOutstanding > 0 ? prevCommonEquity / prev.commonSharesOutstanding : 0;
    const sharesRetired = bvpsPrev > 0 ? Math.max(0, -next.shareRepurchases) / bvpsPrev : 0;
    next.commonSharesOutstanding = Math.max(0, prev.commonSharesOutstanding - sharesRetired);

    /* ---- Cash flow operating residual carried forward (bank-style) ---- */
    next.changesInOperatingAssetsAndLiabilities = prev.changesInOperatingAssetsAndLiabilities;
    next.securitiesPurchasesAndSales = prev.securitiesPurchasesAndSales;

    const derived = derivePeriod(next, prev, {
      intangiblesComplete: options.intangiblesComplete,
      classifications: options.classifications,
    });
    // Cross-check: implied NIM = asset yield − funding cost × (avg IBL / avg IEA).
    const fundingLeverage =
      next.averageInterestEarningAssets > 0
        ? next.averageInterestBearingLiabilities / next.averageInterestEarningAssets
        : 1;
    const impliedNim = a.assetYield - a.fundingCost * fundingLeverage;
    if (Math.abs(impliedNim - a.netInterestMargin) > 0.01) {
      w.push(
        `${period}: asset yield − funding cost (${(impliedNim * 100).toFixed(2)}%) differs from assumed NIM (${(a.netInterestMargin * 100).toFixed(2)}%).`,
      );
    }
    const impliedEfficiency =
      derived.income.totalNetRevenue !== 0
        ? derived.income.totalNoninterestExpense / derived.income.totalNetRevenue
        : null;
    if (impliedEfficiency != null && Math.abs(impliedEfficiency - a.efficiencyRatio) > 0.02 && expenseMode === 'EFFICIENCY_TARGET') {
      w.push(`${period}: realised efficiency ratio deviates from target.`);
    }

    years.push({ period, inputs: next, derived, warnings: w });
    warnings.push(...w);
    prev = next;
  }

  return { years, warnings };
}

export function forecastPeriods(): FiscalPeriod[] {
  return [...FORECAST_PERIOD_LIST];
}

export function cloneInputs(p: PeriodInputs): PeriodInputs {
  return { ...p };
}

function validateAssumptions(a: ForecastAssumptions, warnings: string[]): void {
  const checks: [keyof ForecastAssumptions, number, number, string][] = [
    ['loanGrowth', -1, 1, 'Loan growth'],
    ['depositGrowth', -1, 1, 'Deposit growth'],
    ['interestEarningAssetGrowth', -1, 1, 'Interest-earning asset growth'],
    ['netInterestMargin', 0, 0.25, 'Net interest margin'],
    ['assetYield', 0, 0.5, 'Asset yield'],
    ['fundingCost', 0, 0.5, 'Funding cost'],
    ['netChargeOffRate', 0, 0.2, 'Net charge-off rate'],
    ['dividendPayoutRatio', 0, 2, 'Dividend payout ratio'],
    ['cet1Ratio', 0, 0.3, 'CET1 ratio'],
    ['efficiencyRatio', 0, 1.5, 'Efficiency ratio'],
    ['allowanceCoverage', 0, 0.5, 'Allowance coverage'],
    ['nplRatio', 0, 0.5, 'NPL ratio'],
    ['dilutedShareCount', 1, 10_000, 'Diluted share count'],
  ];
  for (const [key, lo, hi, label] of checks) {
    const v = a[key];
    if (!Number.isFinite(v)) warnings.push(`${label} is not a finite number — forecast may be invalid.`);
    else if (v < lo || v > hi) warnings.push(`${label} (${v}) is outside the plausible range [${lo}, ${hi}].`);
  }
}
