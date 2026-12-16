/**
 * DCF engine tests: FCFF projection, WACC (CAPM + weights), discount factors,
 * terminal value (Gordon + exit multiple), enterprise/equity value bridge,
 * implied share price, TV contribution and sensitivity recalculation.
 */

import { describe, it, expect } from 'vitest';
import {
  projectFcff,
  computeWacc,
  discountFcff,
  discountFactor,
  computeTerminalValue,
  computeDcfValuation,
  dcfAt,
  dcfEnterpriseValueSensitivity,
  dcfSharePriceSensitivity,
  dcfExitMultipleSensitivity,
  evCurveAtWacc,
  evCurveAtGrowth,
  DCF_YEAR_COUNT,
  type DcfProjectionInput,
  type DcfYearAssumptions,
} from '../engine/dcf';
import { range } from '../engine/sensitivity';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const flatYear = (over: Partial<DcfYearAssumptions> = {}): DcfYearAssumptions => ({
  revenueGrowth: 0.05,
  ebitMargin: 0.2,
  taxRate: 0.25,
  daPctOfRevenue: 0.04,
  capexPctOfRevenue: 0.05,
  nwcPctOfRevenue: 0.1,
  ...over,
});

const projection = (over: Partial<DcfProjectionInput> = {}): DcfProjectionInput => ({
  baseRevenue: 1_000,
  baseNwcPct: 0.1,
  years: [flatYear(), flatYear(), flatYear(), flatYear(), flatYear()],
  ...over,
});

/* ------------------------------------------------------------------ */
/* 1. FCFF projection                                                  */
/* ------------------------------------------------------------------ */

describe('FCFF projection', () => {
  it('projects revenue with compounding growth', () => {
    const { years, errors } = projectFcff(projection());
    expect(errors).toHaveLength(0);
    expect(years).toHaveLength(DCF_YEAR_COUNT);
    expect(years[0].revenue).toBeCloseTo(1_050, 6);
    expect(years[4].revenue).toBeCloseTo(1_000 * 1.05 ** 5, 6);
  });

  it('computes every FCFF component and the FCFF identity', () => {
    const { years } = projectFcff(projection());
    const y = years[0];
    // Year 1: revenue 1050, EBIT 210, tax 25% → NOPAT 157.5
    expect(y.ebit).toBeCloseTo(210, 6);
    expect(y.nopat).toBeCloseTo(157.5, 6);
    expect(y.da).toBeCloseTo(42, 6);
    expect(y.capex).toBeCloseTo(52.5, 6);
    // NWC: base 0.10 × 1000 = 100 → year 1: 0.10 × 1050 = 105 → ΔNWC = 5
    expect(y.netWorkingCapital).toBeCloseTo(105, 6);
    expect(y.changeInNwc).toBeCloseTo(5, 6);
    expect(y.ebitda).toBeCloseTo(252, 6);
    // FCFF = 157.5 + 42 − 52.5 − 5 = 142
    expect(y.fcff).toBeCloseTo(142, 6);
    expect(y.fcff).toBeCloseTo(y.nopat + y.da - y.capex - y.changeInNwc, 9);
  });

  it('links each year to its editable assumptions (no hardcoded outputs)', () => {
    const a = flatYear({ revenueGrowth: 0.1, ebitMargin: 0.3, taxRate: 0.3, daPctOfRevenue: 0.05, capexPctOfRevenue: 0.06, nwcPctOfRevenue: 0.12 });
    const { years } = projectFcff(projection({ years: [a, a, a, a, a] }));
    const y = years[0];
    expect(y.revenue).toBeCloseTo(1_100, 6);
    expect(y.ebit).toBeCloseTo(330, 6);
    expect(y.nopat).toBeCloseTo(231, 6);
    expect(y.da).toBeCloseTo(55, 6);
    expect(y.capex).toBeCloseTo(66, 6);
    expect(y.changeInNwc).toBeCloseTo(0.12 * 1_100 - 0.1 * 1_000, 6);
    expect(y.fcff).toBeCloseTo(231 + 55 - 66 - 32, 6);
  });

  it('rejects non-positive base revenue and wrong year count', () => {
    expect(projectFcff(projection({ baseRevenue: 0 })).errors.length).toBeGreaterThan(0);
    expect(projectFcff(projection({ baseRevenue: -5 })).errors.length).toBeGreaterThan(0);
    expect(projectFcff(projection({ years: [flatYear()] })).errors.length).toBeGreaterThan(0);
    expect(projectFcff(projection({ years: [flatYear({ revenueGrowth: -1 })] })).errors.length).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */
/* 2. WACC                                                             */
/* ------------------------------------------------------------------ */

describe('WACC', () => {
  const input = {
    riskFreeRate: 0.04,
    beta: 1.2,
    equityRiskPremium: 0.05,
    preTaxCostOfDebt: 0.06,
    taxRate: 0.25,
    marketValueOfEquity: 800,
    marketValueOfDebt: 200,
  };

  it('computes CAPM cost of equity', () => {
    expect(computeWacc(input).costOfEquity).toBeCloseTo(0.04 + 1.2 * 0.05, 10); // 10%
  });

  it('computes after-tax cost of debt', () => {
    expect(computeWacc(input).afterTaxCostOfDebt).toBeCloseTo(0.06 * 0.75, 10); // 4.5%
  });

  it('computes capital weights from market values', () => {
    const r = computeWacc(input);
    expect(r.totalCapital).toBe(1_000);
    expect(r.equityWeight).toBeCloseTo(0.8, 10);
    expect(r.debtWeight).toBeCloseTo(0.2, 10);
  });

  it('computes WACC as the weighted blend', () => {
    const r = computeWacc(input);
    // 0.8 × 10% + 0.2 × 4.5% = 8.9%
    expect(r.wacc).toBeCloseTo(0.8 * 0.1 + 0.2 * 0.045, 10);
    expect(r.wacc).toBeCloseTo(r.equityWeight * r.costOfEquity + r.debtWeight * r.afterTaxCostOfDebt, 12);
  });

  it('flags zero total capital and negative beta', () => {
    expect(computeWacc({ ...input, marketValueOfEquity: 0, marketValueOfDebt: 0 }).errors.length).toBeGreaterThan(0);
    expect(computeWacc({ ...input, beta: -0.2 }).errors.length).toBeGreaterThan(0);
    expect(computeWacc({ ...input, marketValueOfEquity: NaN }).errors.length).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */
/* 3. Discount factors                                                 */
/* ------------------------------------------------------------------ */

describe('Discounting', () => {
  it('discounts each year at 1/(1+r)^t', () => {
    const { years } = projectFcff(projection());
    const { rows, totalPv, errors } = discountFcff(years, 0.1);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(5);
    expect(rows[0].discountFactor).toBeCloseTo(1 / 1.1, 10);
    expect(rows[4].discountFactor).toBeCloseTo(1 / 1.1 ** 5, 10);
    expect(rows[0].presentValue).toBeCloseTo(years[0].fcff / 1.1, 8);
    expect(totalPv).toBeCloseTo(rows.reduce((s, r) => s + r.presentValue, 0), 8);
  });

  it('exposes a standalone discount factor helper', () => {
    expect(discountFactor(0.1, 1)).toBeCloseTo(1 / 1.1, 10);
    expect(discountFactor(0.08, 3)).toBeCloseTo(1 / 1.08 ** 3, 10);
  });

  it('rejects non-positive WACC for discounting', () => {
    const { years } = projectFcff(projection());
    expect(discountFcff(years, 0).errors.length).toBeGreaterThan(0);
    expect(discountFcff(years, -0.05).errors.length).toBeGreaterThan(0);
    expect(discountFcff(years, NaN).errors.length).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */
/* 4. Terminal value                                                   */
/* ------------------------------------------------------------------ */

describe('Terminal value', () => {
  it('Gordon growth: TV = FCFF × (1+g) / (WACC − g)', () => {
    const r = computeTerminalValue({ method: 'GORDON', wacc: 0.09, perpetualGrowth: 0.03, finalFcff: 200, finalEbitda: 0, exitMultiple: 0 });
    expect(r.valid).toBe(true);
    expect(r.value).toBeCloseTo(200 * 1.03 / 0.06, 8);
  });

  it('rejects WACC ≤ g with a clear message', () => {
    const r = computeTerminalValue({ method: 'GORDON', wacc: 0.03, perpetualGrowth: 0.03, finalFcff: 200, finalEbitda: 0, exitMultiple: 0 });
    expect(r.valid).toBe(false);
    expect(r.value).toBeNull();
    expect(r.errors[0]).toMatch(/must be greater than the perpetual growth/i);
    const below = computeTerminalValue({ method: 'GORDON', wacc: 0.02, perpetualGrowth: 0.03, finalFcff: 200, finalEbitda: 0, exitMultiple: 0 });
    expect(below.valid).toBe(false);
  });

  it('Exit multiple: TV = EBITDA × multiple', () => {
    const r = computeTerminalValue({ method: 'EXIT_MULTIPLE', wacc: 0.09, perpetualGrowth: 0.03, finalFcff: 200, finalEbitda: 300, exitMultiple: 12 });
    expect(r.valid).toBe(true);
    expect(r.value).toBeCloseTo(3_600, 8);
    expect(computeTerminalValue({ method: 'EXIT_MULTIPLE', wacc: 0.09, perpetualGrowth: 0.03, finalFcff: 200, finalEbitda: 300, exitMultiple: 0 }).valid).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* 5. Enterprise value, equity bridge, share price, TV contribution     */
/* ------------------------------------------------------------------ */

describe('DCF valuation chain', () => {
  const base = {
    projection: projection(),
    waccInput: {
      riskFreeRate: 0.04, beta: 1, equityRiskPremium: 0.05, preTaxCostOfDebt: 0.06,
      taxRate: 0.25, marketValueOfEquity: 800, marketValueOfDebt: 200,
    },
    terminalMethod: 'GORDON' as const,
    perpetualGrowth: 0.03,
    exitMultiple: 10,
    bridge: { marketValueOfDebt: 200, preferredEquity: 50, nonControllingInterests: 10, cashAndNonOperating: 100, dilutedShares: 100 },
    tvDependenceThreshold: 0.75,
  };

  it('EV = PV of explicit FCFF + PV of terminal value', () => {
    const r = computeDcfValuation(base);
    expect(r.valid).toBe(true);
    expect(r.enterpriseValue).not.toBeNull();
    expect(r.enterpriseValue!).toBeCloseTo(r.pvExplicit + r.pvTerminal, 8);
    expect(r.pvExplicit).toBeGreaterThan(0);
    expect(r.pvTerminal).toBeGreaterThan(0);
    expect(r.terminalDiscountFactor).toBeCloseTo(1 / (1 + r.wacc.wacc) ** 5, 10);
    expect(r.pvTerminal).toBeCloseTo(r.terminal.value! * r.terminalDiscountFactor, 8);
  });

  it('equity bridge: EV − debt − preferred − NCI + cash', () => {
    const r = computeDcfValuation(base);
    const b = base.bridge;
    expect(r.equityValue!).toBeCloseTo(r.enterpriseValue! - b.marketValueOfDebt - b.preferredEquity - b.nonControllingInterests + b.cashAndNonOperating, 8);
    expect(r.impliedSharePrice!).toBeCloseTo(r.equityValue! / b.dilutedShares, 8);
  });

  it('TV contribution sums to 100% of EV', () => {
    const r = computeDcfValuation(base);
    expect(r.tvContribution!).toBeCloseTo(r.pvTerminal / r.enterpriseValue!, 10);
    expect(r.explicitContribution!).toBeCloseTo(r.pvExplicit / r.enterpriseValue!, 10);
    expect(r.tvContribution! + r.explicitContribution!).toBeCloseTo(1, 10);
  });

  it('warns when terminal value exceeds the dependence threshold', () => {
    // Low growth horizon with high threshold off → depends on inputs.
    const aggressive = computeDcfValuation({ ...base, tvDependenceThreshold: 0.01 });
    expect(aggressive.warnings.some((w) => /terminal value accounts for/i.test(w))).toBe(true);
    const lenient = computeDcfValuation({ ...base, tvDependenceThreshold: 0.999 });
    expect(lenient.warnings.some((w) => /terminal value accounts for/i.test(w))).toBe(false);
  });

  it('is invalid when WACC ≤ g (no EV, no price)', () => {
    const r = computeDcfValuation({ ...base, perpetualGrowth: 0.2 });
    expect(r.valid).toBe(false);
    expect(r.enterpriseValue).toBeNull();
    expect(r.equityValue).toBeNull();
    expect(r.impliedSharePrice).toBeNull();
    expect(r.errors.some((e) => /perpetual growth/i.test(e))).toBe(true);
  });

  it('exit-multiple terminal method produces an EV without Gordon inputs', () => {
    const r = computeDcfValuation({ ...base, terminalMethod: 'EXIT_MULTIPLE', perpetualGrowth: 0.99 });
    expect(r.valid).toBe(true);
    expect(r.terminal.method).toBe('EXIT_MULTIPLE');
    expect(r.terminal.value).toBeCloseTo(r.projectionYears[4].ebitda * base.exitMultiple, 8);
  });

  it('does not double-count debt: same figure in WACC weights and bridge', () => {
    const r = computeDcfValuation(base);
    expect(r.wacc.totalCapital).toBe(base.waccInput.marketValueOfEquity + base.waccInput.marketValueOfDebt);
    expect(base.bridge.marketValueOfDebt).toBe(base.waccInput.marketValueOfDebt);
    expect(r.equityValue!).toBeCloseTo(r.enterpriseValue! - base.waccInput.marketValueOfDebt - 50 - 10 + 100, 8);
  });

  it('handles missing share count gracefully', () => {
    const r = computeDcfValuation({ ...base, bridge: { ...base.bridge, dilutedShares: 0 } });
    expect(r.impliedSharePrice).toBeNull();
    expect(r.enterpriseValue).not.toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* 6. Sensitivity                                                      */
/* ------------------------------------------------------------------ */

describe('DCF sensitivity', () => {
  const p = projection();
  const bridge = { marketValueOfDebt: 200, preferredEquity: 0, nonControllingInterests: 0, cashAndNonOperating: 100, dilutedShares: 100 };
  const waccs = range(0.07, 0.11, 5);
  const growths = range(0.02, 0.04, 4);

  it('Table A recalculation matches the direct model at each (WACC, g)', () => {
    const m = dcfEnterpriseValueSensitivity({ projection: p, waccValues: waccs, growthValues: growths, exitMultiple: 10 });
    expect(m.cells).toHaveLength(waccs.length);
    expect(m.cells[0]).toHaveLength(growths.length);
    waccs.forEach((w, i) =>
      growths.forEach((g, j) => {
        const direct = dcfAt(p, w, 'GORDON', g, 10);
        expect(m.cells[i][j]).toBe(direct);
        if (w > g) expect(m.cells[i][j]).not.toBeNull();
        else expect(m.cells[i][j]).toBeNull();
      }),
    );
  });

  it('Table A values fall as WACC rises and rise as growth rises', () => {
    const m = dcfEnterpriseValueSensitivity({ projection: p, waccValues: waccs, growthValues: growths, exitMultiple: 10 });
    const col0 = m.cells.map((row) => row[0]!);
    for (let i = 1; i < col0.length; i++) expect(col0[i]).toBeLessThan(col0[i - 1]);
    const row0 = m.cells[0].map((v) => v!);
    for (let j = 1; j < row0.length; j++) expect(row0[j]).toBeGreaterThan(row0[j - 1]);
  });

  it('Table B = (EV − net debt + cash) / shares at each cell', () => {
    const m = dcfSharePriceSensitivity({ projection: p, waccValues: waccs, growthValues: growths, exitMultiple: 10, bridge });
    waccs.forEach((w, i) =>
      growths.forEach((g, j) => {
        const ev = dcfAt(p, w, 'GORDON', g, 10);
        const expected = ev == null ? null : (ev - 200 - 0 - 0 + 100) / 100;
        expect(m.cells[i][j]).toBe(expected);
      }),
    );
  });

  it('Table C recalculates EV from the exit multiple × WACC formulas', () => {
    const multiples = range(8, 14, 4);
    const m = dcfExitMultipleSensitivity({ projection: p, waccValues: waccs, multiples });
    expect(m.yValues).toEqual(multiples);
    multiples.forEach((mult, i) =>
      waccs.forEach((w, j) => {
        const direct = dcfAt(p, w, 'EXIT_MULTIPLE', 0, mult);
        expect(m.cells[i][j]).toBe(direct);
      }),
    );
  });

  it('chart curves are consistent with the sensitivity cells', () => {
    const evAtFixedG = evCurveAtWacc(p, waccs, 0.03, 10);
    const m = dcfEnterpriseValueSensitivity({ projection: p, waccValues: waccs, growthValues: [0.03], exitMultiple: 10 });
    expect(evAtFixedG).toEqual(m.cells.map((row) => row[0]));
    const evAtFixedW = evCurveAtGrowth(p, 0.09, growths, 10);
    const m2 = dcfEnterpriseValueSensitivity({ projection: p, waccValues: [0.09], growthValues: growths, exitMultiple: 10 });
    expect(evAtFixedW).toEqual(m2.cells[0]);
  });
});
