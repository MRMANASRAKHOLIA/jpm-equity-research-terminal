import { describe, it, expect } from 'vitest';
import { computeIncomeStatement, computeEfficiencyRatio, computeRoe, computeRotce, computeNetInterestIncome } from '../engine/incomeStatement';
import { computeBalanceSheet, computeCashFlow, BALANCE_TOLERANCE } from '../engine/balanceSheet';
import { computeNetYield, computeFundingCost, computeGrowth } from '../engine/bankingMetrics';
import { computeNetChargeOffs, computeNcoRate, computeNplRatio, computeAllowanceCoverage } from '../engine/creditRisk';
import { computeCet1Ratio, computeTbvps, computePayoutRatio, regulatoryHeadroom } from '../engine/capital';
import { computeDdm, validateDdm, solveImpliedKe } from '../engine/dividendDiscount';
import { computeResidualIncome, validateRi } from '../engine/residualIncome';
import { peImplied, ptbvImplied, median, mean, computeMultiple, weightedValuation } from '../engine/relativeValuation';
import { ddmSensitivity, roeKeSensitivity, ptbvRotceSensitivity, range } from '../engine/sensitivity';

const baseIncome = {
  interestIncome: 100_000,
  interestExpense: 40_000,
  noninterestRevenue: 50_000,
  investmentBankingRevenue: 10_000,
  marketsRevenue: 20_000,
  assetManagementRevenue: 10_000,
  fiduciaryAndOtherRevenue: 10_000,
  compensationExpense: 40_000,
  occupancyExpense: 3_000,
  technologyExpense: 8_000,
  professionalServicesExpense: 3_000,
  otherNoninterestExpense: 11_000,
  provisionForCreditLosses: 5_000,
  effectiveTaxRate: 0.25,
  preferredDividends: 2_000,
  basicWeightedAvgShares: 1_000,
  dilutedWeightedAvgShares: 1_020,
};

describe('Net interest income', () => {
  it('computes NII as interest income minus interest expense', () => {
    expect(computeNetInterestIncome(100_000, 40_000)).toBe(60_000);
  });

  it('produces NII inside the full income statement cascade', () => {
    const r = computeIncomeStatement(baseIncome);
    expect(r.netInterestIncome).toBe(60_000);
    expect(r.totalNetRevenue).toBe(110_000);
    expect(r.totalNoninterestExpense).toBe(65_000);
    expect(r.preProvisionNetRevenue).toBe(45_000);
    expect(r.incomeBeforeTaxes).toBe(40_000);
    expect(r.incomeTaxExpense).toBe(10_000);
    expect(r.netIncome).toBe(30_000);
    expect(r.netIncomeToCommon).toBe(28_000);
  });

  it('throws on non-finite inputs instead of producing NaN', () => {
    expect(() => computeIncomeStatement({ ...baseIncome, interestIncome: NaN })).toThrow();
  });
});

describe('EPS', () => {
  it('computes basic and diluted EPS from net income to common', () => {
    const r = computeIncomeStatement(baseIncome);
    expect(r.basicEps).toBeCloseTo(28_000 / 1_000, 6);
    expect(r.dilutedEps).toBeCloseTo(28_000 / 1_020, 6);
  });

  it('returns null when share count is zero (no Infinity)', () => {
    const r = computeIncomeStatement({ ...baseIncome, basicWeightedAvgShares: 0, dilutedWeightedAvgShares: 0 });
    expect(r.basicEps).toBeNull();
    expect(r.dilutedEps).toBeNull();
  });
});

describe('Efficiency ratio', () => {
  it('is expense over net revenue', () => {
    expect(computeEfficiencyRatio(65_000, 110_000)).toBeCloseTo(0.5909, 4);
  });

  it('returns null on zero revenue', () => {
    expect(computeEfficiencyRatio(10_000, 0)).toBeNull();
    const r = computeIncomeStatement({ ...baseIncome, interestIncome: 40_000, noninterestRevenue: 0, interestExpense: 40_000 });
    expect(r.efficiencyRatio).toBeNull();
  });
});

describe('ROE and ROTCE', () => {
  it('computes ROE on average common equity', () => {
    expect(computeRoe(28_000, 200_000)).toBeCloseTo(0.14, 6);
  });

  it('computes ROTCE on average tangible common equity', () => {
    expect(computeRotce(28_000, 160_000)).toBeCloseTo(0.175, 6);
  });

  it('returns null for zero denominators', () => {
    expect(computeRoe(28_000, 0)).toBeNull();
    expect(computeRotce(28_000, 0)).toBeNull();
  });
});

describe('Annualised net yield', () => {
  it('annualises NII over average earning assets', () => {
    expect(computeNetYield(30_000, 1_000_000)).toBeCloseTo(0.03, 8);
  });

  it('scales by period days (quarterly annualisation)', () => {
    // 7,500 over 1,000,000 for 91 days → annualised ~3.05%
    expect(computeNetYield(7_500, 1_000_000, 91, 365)).toBeCloseTo((7_500 / 1_000_000) * (365 / 91), 8);
  });

  it('returns null on zero average assets', () => {
    expect(computeNetYield(30_000, 0)).toBeNull();
    expect(computeFundingCost(10_000, 0)).toBeNull();
  });

  it('returns null for non-finite inputs', () => {
    expect(computeNetYield(NaN, 1_000_000)).toBeNull();
    expect(computeNetYield(30_000, NaN)).toBeNull();
  });
});

describe('Credit metrics', () => {
  it('computes net charge-offs as gross charge-offs minus recoveries', () => {
    expect(computeNetChargeOffs(8_000, 2_500)).toBe(5_500);
  });

  it('computes an annualised charge-off rate', () => {
    expect(computeNcoRate(5_500, 1_000_000)).toBeCloseTo(0.0055, 8);
  });

  it('returns null on zero average loans', () => {
    expect(computeNcoRate(5_500, 0)).toBeNull();
  });

  it('computes NPL and allowance coverage ratios', () => {
    expect(computeNplRatio(9_000, 1_200_000)).toBeCloseTo(0.0075, 8);
    expect(computeAllowanceCoverage(24_000, 1_200_000)).toBeCloseTo(0.02, 8);
    expect(computeNplRatio(9_000, 0)).toBeNull();
    expect(computeAllowanceCoverage(24_000, 0)).toBeNull();
  });
});

describe('Capital ratios', () => {
  it('computes CET1 as CET1 capital over RWA', () => {
    expect(computeCet1Ratio(250_000, 2_000_000)).toBeCloseTo(0.125, 8);
  });

  it('returns null on zero RWA', () => {
    expect(computeCet1Ratio(250_000, 0)).toBeNull();
  });

  it('computes TBVPS and payout ratio', () => {
    expect(computeTbvps(350_000, 3_000)).toBeCloseTo(116.6667, 3);
    expect(computeTbvps(350_000, 0)).toBeNull();
    expect(computePayoutRatio(9_000, 30_000)).toBeCloseTo(0.3, 8);
    expect(computePayoutRatio(9_000, 0)).toBeNull();
  });

  it('computes regulatory headroom only when both values are known', () => {
    expect(regulatoryHeadroom(0.132, 0.105)).toBeCloseTo(0.027, 8);
    expect(regulatoryHeadroom(0.132, null)).toBeNull();
    expect(regulatoryHeadroom(null, 0.105)).toBeNull();
  });
});

describe('Balance sheet validation', () => {
  const balanced = {
    assets: {
      cashAndDueFromBanks: 100, depositsWithBanks: 200, tradingAssets: 300, investmentSecurities: 400,
      loans: 1_000, allowanceForCreditLosses: 50, premisesAndEquipment: 20, goodwill: 60,
      intangibleAssets: 10, otherAssets: 60,
    },
    liabilities: {
      deposits: 1_400, federalFundsPurchased: 50, repurchaseAgreements: 100,
      shortTermBorrowings: 50, longTermDebt: 200, otherLiabilities: 100,
    },
    equity: {
      preferredStock: 50, commonStock: 10, additionalPaidInCapital: 100,
      retainedEarnings: 120, accumulatedOtherComprehensiveIncome: -20, treasuryStock: -60,
    },
  };

  it('accepts a balanced sheet', () => {
    const r = computeBalanceSheet(balanced);
    expect(r.isBalanced).toBe(true);
    expect(Math.abs(r.imbalance)).toBeLessThanOrEqual(BALANCE_TOLERANCE);
    expect(r.totalAssets).toBe(2_100);
    expect(r.totalLiabilities).toBe(1_900);
    expect(r.totalEquity).toBe(200);
  });

  it('flags an unbalanced sheet', () => {
    const r = computeBalanceSheet({ ...balanced, equity: { ...balanced.equity, retainedEarnings: 110 } });
    expect(r.isBalanced).toBe(false);
    expect(r.imbalance).toBeCloseTo(10, 6);
  });

  it('computes tangible common equity excluding preferred and intangibles', () => {
    const r = computeBalanceSheet(balanced);
    expect(r.commonEquity).toBe(150);
    expect(r.tangibleCommonEquity).toBe(80);
  });

  it('computes cash-flow subtotals and net change', () => {
    const cf = computeCashFlow({
      netIncome: 30_000, depreciationAndAmortisation: 5_000, provisionForCreditLosses: 5_000,
      stockBasedCompensation: 2_000, changesInOperatingAssetsAndLiabilities: -10_000,
      securitiesPurchasesAndSales: -20_000, capitalExpenditures: -5_000,
      dividendsPaid: -8_000, shareRepurchases: -15_000, debtIssuanceAndRepayments: 5_000,
    });
    expect(cf.netCashOperating).toBe(32_000);
    expect(cf.netCashInvesting).toBe(-25_000);
    expect(cf.netCashFinancing).toBe(-18_000);
    expect(cf.netChangeInCash).toBe(-11_000);
  });
});

describe('Dividend discount model', () => {
  const dividends = [1.0, 1.1, 1.21, 1.331, 1.4641];

  it('discounts dividends plus terminal value', () => {
    const r = computeDdm({ dividendsPerShare: dividends, costOfEquity: 0.1, terminalGrowth: 0.03 });
    expect(r.valid).toBe(true);
    const manualPvDivs = dividends.reduce((s, d, i) => s + d / 1.1 ** (i + 1), 0);
    const tv = (dividends[4] * 1.03) / (0.1 - 0.03);
    expect(r.pvDividends).toBeCloseTo(manualPvDivs, 6);
    expect(r.terminalValue).toBeCloseTo(tv, 6);
    expect(r.pvTerminalValue).toBeCloseTo(tv / 1.1 ** 5, 6);
    expect(r.valuePerShare).toBeCloseTo(manualPvDivs + tv / 1.1 ** 5, 6);
  });

  it('rejects cost of equity <= terminal growth', () => {
    const errors = validateDdm({ dividendsPerShare: dividends, costOfEquity: 0.03, terminalGrowth: 0.03 });
    expect(errors.length).toBeGreaterThan(0);
    const r = computeDdm({ dividendsPerShare: dividends, costOfEquity: 0.02, terminalGrowth: 0.03 });
    expect(r.valid).toBe(false);
    expect(r.errors.join(' ')).toMatch(/greater than terminal growth/i);
  });

  it('rejects negative dividends by default', () => {
    const errors = validateDdm({ dividendsPerShare: [1, -0.5], costOfEquity: 0.1, terminalGrowth: 0.02 });
    expect(errors.join(' ')).toMatch(/cannot be negative/i);
    const allowed = validateDdm({ dividendsPerShare: [1, -0.5], costOfEquity: 0.1, terminalGrowth: 0.02, allowNegativeDividends: true });
    expect(allowed.length).toBe(0);
  });

  it('rejects an empty dividend stream', () => {
    expect(validateDdm({ dividendsPerShare: [], costOfEquity: 0.1, terminalGrowth: 0.02 }).length).toBeGreaterThan(0);
  });

  it('solves the implied cost of equity', () => {
    const r = computeDdm({ dividendsPerShare: dividends, costOfEquity: 0.09, terminalGrowth: 0.03 });
    const implied = solveImpliedKe(dividends, r.valuePerShare, 0.03);
    expect(implied).not.toBeNull();
    expect(implied!).toBeCloseTo(0.09, 3);
  });
});

describe('Residual income model', () => {
  const input = {
    currentCommonBookValue: 300_000,
    netIncomeToCommon: [40_000, 44_000, 48_000],
    dividendsToCommon: [12_000, 13_000, 14_000],
    costOfEquity: 0.1,
    terminalGrowth: 0.02,
    sharesOutstanding: 3_000,
  };

  it('computes residual income as NI minus Ke × beginning book value', () => {
    const r = computeResidualIncome(input);
    expect(r.valid).toBe(true);
    expect(r.years[0].residualIncome).toBeCloseTo(40_000 - 0.1 * 300_000, 6);
    expect(r.years[1].beginningBookValue).toBeCloseTo(300_000 + 40_000 - 12_000, 6);
    expect(r.years[1].residualIncome).toBeCloseTo(44_000 - 0.1 * 328_000, 6);
  });

  it('adds current book value and discounts future residual income', () => {
    const r = computeResidualIncome(input);
    const expected = 300_000 + r.years.reduce((s, y) => s + y.pvResidualIncome, 0) + r.pvTerminalValue;
    expect(r.intrinsicEquityValue).toBeCloseTo(expected, 6);
    expect(r.valuePerShare).toBeCloseTo(expected / 3_000, 6);
  });

  it('rejects Ke <= terminal growth and mismatched streams', () => {
    expect(validateRi({ ...input, costOfEquity: 0.02, terminalGrowth: 0.02 }).length).toBeGreaterThan(0);
    expect(validateRi({ ...input, netIncomeToCommon: [1, 2] }).length).toBeGreaterThan(0);
    expect(validateRi({ ...input, sharesOutstanding: 0 }).length).toBeGreaterThan(0);
  });
});

describe('Relative valuation', () => {
  it('computes implied prices from multiples', () => {
    expect(peImplied(10, 12).impliedPrice).toBeCloseTo(120, 6);
    expect(ptbvImplied(90, 1.8).impliedPrice).toBeCloseTo(162, 6);
  });

  it('returns null-implied values with errors for invalid inputs', () => {
    expect(peImplied(null, 12).impliedPrice).toBeNull();
    expect(peImplied(10, null).errors.length).toBeGreaterThan(0);
    expect(peImplied(-10, 12).impliedPrice).toBeNull();
    expect(peImplied(10, -12).impliedPrice).toBeNull();
  });

  it('computes peer multiples only on positive values', () => {
    expect(computeMultiple(120, 10)).toBe(12);
    expect(computeMultiple(120, 0)).toBeNull();
    expect(computeMultiple(null, 10)).toBeNull();
  });

  it('aggregates medians and means ignoring nulls', () => {
    expect(median([10, 12, null, 14])).toBe(12);
    expect(median([])).toBeNull();
    expect(mean([10, 20, undefined])).toBeCloseTo(15, 6);
    expect(mean([])).toBeNull();
  });

  it('only produces a weighted range when user weights exist', () => {
    const noWeights = weightedValuation([{ label: 'A', value: 100 }]);
    expect(noWeights.weighted).toBeNull();
    expect(noWeights.low).toBe(100);
    const weighted = weightedValuation([
      { label: 'A', value: 100, weight: 1 },
      { label: 'B', value: 200, weight: 3 },
    ]);
    expect(weighted.weighted).toBeCloseTo(175, 6);
  });
});

describe('Sensitivity calculations', () => {
  it('returns null cells where Ke <= g in the DDM grid', () => {
    const grid = ddmSensitivity([1, 1.1, 1.21], [0.08, 0.1], [0.02, 0.03]);
    expect(grid.cells[0][0]).not.toBeNull();
    expect(grid.cells[1][1]).not.toBeNull(); // Ke 0.10 > g 0.03 → valid
    const bad = ddmSensitivity([1], [0.03], [0.03]);
    expect(bad.cells[0][0]).toBeNull();
  });

  it('increases DDM value as cost of equity falls', () => {
    const grid = ddmSensitivity([1, 1.1, 1.21, 1.331, 1.4641], [0.08, 0.1, 0.12], [0.025]);
    const c08 = grid.cells[0][0]!;
    const c12 = grid.cells[2][0]!;
    expect(c08).toBeGreaterThan(c12);
  });

  it('produces a ROE × Ke grid with valid values', () => {
    const grid = roeKeSensitivity({
      bookValuePerShare: 100, roeValues: [0.12, 0.15], keValues: [0.09, 0.11],
      terminalGrowth: 0.03, horizonYears: 5, payoutRatio: 0.3,
    });
    expect(grid.cells).toHaveLength(2);
    expect(grid.cells[0][0]).not.toBeNull();
    expect(grid.cells[1][0]).toBeGreaterThan(grid.cells[0][0]!); // higher ROE → higher value
  });

  it('computes P/TBV × ROTCE implied prices', () => {
    const grid = ptbvRotceSensitivity({ tangibleBookValuePerShare: 90, ptbvValues: [1.5, 2], rotceValues: [0.15, 0.2] });
    expect(grid.cells[0][0]).toBeCloseTo(135, 6);
    expect(grid.cells[1][1]).toBeCloseTo(180, 6);
  });

  it('builds inclusive linear ranges', () => {
    expect(range(0.08, 0.12, 5)).toEqual([0.08, 0.09, 0.1, 0.11, 0.12]);
    expect(range(1, 1, 3)).toEqual([1, 1, 1]);
  });
});

describe('Growth and edge cases', () => {
  it('returns null growth on zero base', () => {
    expect(computeGrowth(100, 0)).toBeNull();
    expect(computeGrowth(100, null)).toBeNull();
    expect(computeGrowth(null, 100)).toBeNull();
    expect(computeGrowth(120, 100)).toBeCloseTo(0.2, 8);
  });
});
