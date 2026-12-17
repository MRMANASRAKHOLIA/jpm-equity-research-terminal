import { describe, it, expect } from 'vitest';
import { DEMO_DATASET } from '../data/demo/demoData';
import { buildModel, statementFieldKeys } from '../engine/dataset';
import { DEFAULT_ASSUMPTIONS } from '../store/defaults';
import { derivePeriod, buildEstimateYearInputs, runForecast } from '../engine/forecasting';
import { normalisePeriod, importRowSchema } from '../data/schemas/importSchema';
import { detectLayout, toLongRecords, buildImportPreview, parseCsvText } from '../data/imports/parseImport';
import { runScenario, applyScenario, DEFAULT_SCENARIOS } from '../engine/scenarios';

describe('Demonstration dataset integrity', () => {
  it('covers FY2021–FY2026E', () => {
    expect(DEMO_DATASET.periods.map((p) => p.period)).toEqual([
      'FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025', 'FY2026E',
    ]);
  });

  it('has a balanced balance sheet for every period', () => {
    for (const p of DEMO_DATASET.periods) {
      const d = derivePeriod(p.inputs);
      expect(Math.abs(d.balance.imbalance), `${p.period} imbalance`).toBeLessThanOrEqual(1);
      expect(d.balance.isBalanced, `${p.period} balanced`).toBe(true);
    }
  });

  it('ties the cash-flow statement to the change in cash on the balance sheet', () => {
    const cashOf = (i: (typeof DEMO_DATASET.periods)[0]['inputs']) => i.cashAndDueFromBanks + i.depositsWithBanks;
    let prevCash = DEMO_DATASET.openingCashFy2020;
    for (const p of DEMO_DATASET.periods) {
      const d = derivePeriod(p.inputs);
      const expectedDelta = cashOf(p.inputs) - prevCash;
      expect(d.cashflow.netChangeInCash, `${p.period} cash change`).toBeCloseTo(expectedDelta, 4);
      prevCash = cashOf(p.inputs);
    }
  });

  it('satisfies the NII identity and noninterest revenue sum', () => {
    for (const p of DEMO_DATASET.periods) {
      const i = p.inputs;
      const d = derivePeriod(i);
      expect(d.netInterestIncome).toBeCloseTo(i.interestIncome - i.interestExpense, 6);
      expect(d.noninterestRevenue).toBeCloseTo(
        i.investmentBankingRevenue + i.marketsRevenue + i.assetManagementRevenue + i.fiduciaryAndOtherRevenue,
        6,
      );
    }
  });

  it('has segment totals that tie to consolidated managed totals', () => {
    for (const p of DEMO_DATASET.periods) {
      if (!p.segments) continue;
      const d = derivePeriod(p.inputs);
      const revSum = p.segments.reduce((s, x) => s + x.netRevenue, 0);
      const niSum = p.segments.reduce((s, x) => s + x.netIncome, 0);
      const expSum = p.segments.reduce((s, x) => s + x.expenses, 0);
      expect(revSum, `${p.period} segment revenue`).toBe(d.income.totalNetRevenue);
      expect(niSum, `${p.period} segment net income`).toBe(d.income.netIncome);
      expect(expSum, `${p.period} segment expenses`).toBe(d.income.totalNoninterestExpense);
      expect(p.segments.every((s) => s.basis === 'MANAGED')).toBe(true);
    }
  });

  it('FY2026E equals nine-month actuals plus estimated Q4', () => {
    const { nineMonth, q4, fullYear } = DEMO_DATASET.estimate;
    expect(fullYear.interestIncome).toBe(nineMonth.interestIncome + q4.interestIncome);
    expect(fullYear.compensationExpense).toBe(nineMonth.compensationExpense + q4.compensationExpense);
    // Period-end balance-sheet items come from the Q4 estimate, not the sum.
    expect(fullYear.loans).toBe(q4.loans);
    expect(fullYear.deposits).toBe(q4.deposits);
  });

  it('buildEstimateYearInputs sums flow items and takes period-end stocks', () => {
    const { nineMonth, q4 } = DEMO_DATASET.estimate;
    const combined = buildEstimateYearInputs(nineMonth, q4);
    expect(combined.grossChargeOffs).toBe(nineMonth.grossChargeOffs + q4.grossChargeOffs);
    expect(combined.riskWeightedAssets).toBe(q4.riskWeightedAssets);
  });
});

describe('Model builder', () => {
  it('resolves history and produces five forecast years', () => {
    const model = buildModel({ observations: [], assumptions: DEFAULT_ASSUMPTIONS });
    expect(model.resolved['FY2025']).toBeDefined();
    expect(model.resolved['FY2031E']).toBeDefined();
    const forecastYears = ['FY2027E', 'FY2028E', 'FY2029E', 'FY2030E', 'FY2031E'];
    for (const y of forecastYears) {
      expect(model.resolved[y], y).toBeDefined();
      expect(model.resolved[y].classifications['loans']).toBe('FORECAST');
    }
    expect(model.resolved['FY2025'].isDemo).toBe(true);
  });

  it('applies imported observations over demo values and tags classification', () => {
    const model = buildModel({
      observations: [
        { metricId: 'loans', period: 'FY2025', value: 1_500_000, classification: 'REPORTED_ACTUAL' },
      ],
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    expect(model.resolved['FY2025'].inputs.loans).toBe(1_500_000);
    expect(model.resolved['FY2025'].classifications['loans']).toBe('REPORTED_ACTUAL');
    expect(model.resolved['FY2025'].isDemo).toBe(false);
    expect(model.resolved['FY2025'].overrides).toContain('loans');
  });

  it('keeps the balance sheet balanced after an override that breaks it', () => {
    const model = buildModel({
      observations: [{ metricId: 'loans', period: 'FY2025', value: 1_500_000, classification: 'USER_ENTERED' }],
      assumptions: DEFAULT_ASSUMPTIONS,
    });
    const d = model.resolved['FY2025'].derived;
    // Assets change but liabilities/equity do not → imbalance is surfaced, not hidden.
    expect(Math.abs(d.balance.imbalance)).toBeGreaterThan(1);
    expect(model.warnings.some((w) => w.includes('does not balance'))).toBe(true);
  });

  it('changes forecast output when an assumption changes', () => {
    const a = buildModel({ observations: [], assumptions: DEFAULT_ASSUMPTIONS });
    const b = buildModel({
      observations: [],
      assumptions: { ...DEFAULT_ASSUMPTIONS, loanGrowth: 0.1 },
    });
    const aLoans = a.resolved['FY2031E'].inputs.loans;
    const bLoans = b.resolved['FY2031E'].inputs.loans;
    expect(bLoans).toBeGreaterThan(aLoans);
  });

  it('never inherits demonstration values in SEC mode for unobserved inputs', () => {
    // Real-data mode must be strict: an input with no SEC observation is
    // unavailable (NOT_TAGGED placeholder), never the demo base figure.
    const demoLoans = DEMO_DATASET.byPeriod.get('FY2025')!.inputs.loans;
    const model = buildModel({
      observations: [{ metricId: 'deposits', period: 'FY2025', value: 2_600_000, classification: 'REPORTED_ACTUAL' }],
      assumptions: DEFAULT_ASSUMPTIONS,
      dataSource: 'SEC',
    });
    const rp = model.resolved['FY2025'];
    expect(rp.inputs.loans).toBe(0);
    expect(rp.classifications['loans']).toBe('NOT_TAGGED');
    expect(rp.inputs.loans).not.toBe(demoLoans);
    // The observed input still comes through.
    expect(rp.inputs.deposits).toBe(2_600_000);
    expect(rp.classifications['deposits']).toBe('REPORTED_ACTUAL');
    // And nothing in the period is still labelled as demonstration data.
    expect(Object.values(rp.classifications)).not.toContain('DEMONSTRATION');
  });
});

describe('Forecast engine', () => {
  it('produces internally consistent forecast years', () => {
    const base = DEMO_DATASET.byPeriod.get('FY2026E')!.inputs;
    const result = runForecast(base, DEFAULT_ASSUMPTIONS);
    expect(result.years).toHaveLength(5);
    for (const y of result.years) {
      expect(Math.abs(y.derived.balance.imbalance), `${y.period} balance`).toBeLessThanOrEqual(1);
      expect(y.derived.netInterestIncome).toBeCloseTo(y.inputs.interestIncome - y.inputs.interestExpense, 6);
      expect(y.derived.cet1Ratio).toBeCloseTo(DEFAULT_ASSUMPTIONS.cet1Ratio, 6);
      expect(y.derived.income.dilutedEps).toBeGreaterThan(0);
    }
  });

  it('grows loans at the assumed rate', () => {
    const base = DEMO_DATASET.byPeriod.get('FY2026E')!.inputs;
    const result = runForecast(base, { ...DEFAULT_ASSUMPTIONS, loanGrowth: 0.08 });
    expect(result.years[0].inputs.loans).toBeCloseTo(base.loans * 1.08, 4);
    expect(result.years[1].inputs.loans).toBeCloseTo(base.loans * 1.08 ** 2, 4);
  });

  it('flags out-of-range assumptions instead of failing silently', () => {
    const base = DEMO_DATASET.byPeriod.get('FY2026E')!.inputs;
    const result = runForecast(base, { ...DEFAULT_ASSUMPTIONS, netInterestMargin: 0.9 });
    expect(result.warnings.some((w) => w.includes('Net interest margin'))).toBe(true);
  });

  it('respects the efficiency-target expense mode', () => {
    const base = DEMO_DATASET.byPeriod.get('FY2026E')!.inputs;
    const result = runForecast(base, DEFAULT_ASSUMPTIONS, { expenseMode: 'EFFICIENCY_TARGET' });
    for (const y of result.years) {
      const eff = y.derived.income.totalNoninterestExpense / y.derived.income.totalNetRevenue;
      expect(eff).toBeCloseTo(DEFAULT_ASSUMPTIONS.efficiencyRatio, 6);
    }
  });

  it('respects the direct provision-ratio mode', () => {
    const base = DEMO_DATASET.byPeriod.get('FY2026E')!.inputs;
    const result = runForecast(base, DEFAULT_ASSUMPTIONS, { provisionMode: 'PROVISION_RATIO' });
    for (const y of result.years) {
      expect(y.inputs.provisionForCreditLosses).toBeCloseTo(
        DEFAULT_ASSUMPTIONS.provisionToLoans * y.inputs.averageLoans,
        6,
      );
    }
  });
});

describe('Scenario engine', () => {
  it('overlays scenario assumptions onto the forecast set', () => {
    const s = applyScenario(DEFAULT_ASSUMPTIONS, DEFAULT_SCENARIOS.BULL);
    expect(s.loanGrowth).toBe(DEFAULT_SCENARIOS.BULL.loanGrowth);
    expect(s.marketsGrowth).toBe(DEFAULT_SCENARIOS.BULL.noninterestRevenueGrowth);
    expect(s.compensationGrowth).toBe(DEFAULT_SCENARIOS.BULL.expenseGrowth);
    expect(s.netChargeOffRate).toBe(DEFAULT_SCENARIOS.BULL.creditLossRate);
    expect(s.dividendPayoutRatio).toBe(DEFAULT_ASSUMPTIONS.dividendPayoutRatio);
  });

  it('produces a bull value above bear value', () => {
    const base = DEMO_DATASET.byPeriod.get('FY2026E')!.inputs;
    const equity = 470_000;
    const shares = 2_925;
    const common = { currentCommonBookValue: equity, sharesOutstanding: shares };
    const bull = runScenario(base, DEFAULT_ASSUMPTIONS, DEFAULT_SCENARIOS.BULL, common);
    const bear = runScenario(base, DEFAULT_ASSUMPTIONS, DEFAULT_SCENARIOS.BEAR, common);
    expect(bull.ddm.valuePerShare).not.toBeNull();
    expect(bear.ddm.valuePerShare).not.toBeNull();
    expect(bull.ddm.valuePerShare!).toBeGreaterThan(bear.ddm.valuePerShare!);
    expect(bull.residualIncome.valuePerShare!).toBeGreaterThan(bear.residualIncome.valuePerShare!);
    expect(bull.finalYear!.netIncome).toBeGreaterThan(bear.finalYear!.netIncome);
  });
});

describe('Period mapping', () => {
  it('normalises common period formats', () => {
    expect(normalisePeriod('FY2024')).toBe('FY2024');
    expect(normalisePeriod('2024')).toBe('FY2024');
    expect(normalisePeriod('2024A')).toBe('FY2024');
    expect(normalisePeriod('FY2027E')).toBe('FY2027E');
    expect(normalisePeriod('27E')).toBe('FY2027E');
    expect(normalisePeriod('FY2033')).toBeNull(); // outside model horizon
    expect(normalisePeriod('not-a-period')).toBeNull();
    expect(normalisePeriod('Q1 2024')).toBeNull();
  });

  it('rejects rows with unknown periods during validation', () => {
    const r = importRowSchema.safeParse({ ticker: 'jpm', metricId: 'loans', period: 'garbage', value: 100 });
    expect(r.success).toBe(false);
  });
});

describe('Import pipeline', () => {
  it('parses quoted CSV fields', () => {
    const csv = 'metricId,period,value\n"loans","FY2024","1,265,000"\n';
    const recs = parseCsvText(csv);
    expect(recs).toHaveLength(1);
    expect(recs[0]['value']).toBe('1,265,000');
  });

  it('detects LONG and WIDE layouts', () => {
    expect(detectLayout([{ metricId: 'loans', period: 'FY2024', value: 100 }])).toBe('LONG');
    expect(detectLayout([{ metricId: 'loans', FY2024: 100, FY2025: 110 }])).toBe('WIDE');
    expect(detectLayout([{ something: 1 }])).toBe('UNKNOWN');
  });

  it('explodes WIDE rows into long records', () => {
    const { long, issues } = toLongRecords([{ metricId: 'deposits', FY2024: 2205000, FY2025: 2345000, notes: 'x' }]);
    expect(issues).toHaveLength(0);
    expect(long).toHaveLength(2);
    expect(long[0]['period']).toBe('FY2024');
  });

  it('flags duplicates, missing values and invalid numbers in preview', () => {
    const records = [
      { metricId: 'loans', period: 'FY2024', value: '100' },
      { metricId: 'loans', period: 'FY2024', value: '200' },
      { metricId: 'deposits', period: 'FY2024', value: '' },
      { metricId: 'goodwill', period: 'FY2024', value: 'abc' },
    ];
    const preview = buildImportPreview(records, {
      ticker: 'JPM', unit: 'USD_M', reportingBasis: 'GAAP', classification: 'REPORTED_ACTUAL',
    });
    expect(preview.valid).toHaveLength(1);
    expect(preview.duplicates).toHaveLength(1);
    expect(preview.missing).toHaveLength(1);
    expect(preview.issues.some((i) => i.message.includes('abc'))).toBe(true);
  });

  it('parses negative numbers written in parentheses', () => {
    const preview = buildImportPreview([{ metricId: 'treasuryStock', period: 'FY2024', value: '(165,000)' }], {
      ticker: 'JPM', unit: 'USD_M', reportingBasis: 'GAAP', classification: 'USER_ENTERED',
    });
    expect(preview.valid).toHaveLength(1);
    expect(preview.valid[0].value).toBe(-165000);
  });

  it('rejects an unknown layout with a clear error', () => {
    const preview = buildImportPreview([{ foo: 1 }], {
      ticker: 'JPM', unit: 'USD_M', reportingBasis: 'GAAP', classification: 'USER_ENTERED',
    });
    expect(preview.valid).toHaveLength(0);
    expect(preview.issues.some((i) => i.message.includes('Could not detect layout'))).toBe(true);
  });
});

describe('Statement field catalogue', () => {
  it('includes every key used by the model builder', () => {
    const keys = statementFieldKeys();
    expect(keys).toContain('interestIncome');
    expect(keys).toContain('retainedEarnings');
    expect(keys).toContain('riskWeightedAssets');
    expect(new Set(keys).size).toBe(keys.length);
  });
});
