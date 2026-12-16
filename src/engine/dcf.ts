/**
 * Discounted cash flow (DCF) engine — conventional, non-financial framework.
 *
 * This module implements the industrial-company FCFF/WACC valuation chain:
 *   FCFF projection → WACC (CAPM) → discounting → terminal value →
 *   enterprise value → equity bridge → implied share price → sensitivity.
 *
 * IMPORTANT: JPMorgan Chase & Co. is a bank. Deposits, funding liabilities,
 * regulatory capital and credit activities are not modelled here. This engine
 * exists as a clearly labelled supplementary / educational module; the primary
 * bank-appropriate valuation methods (DDM, residual income, relative) live in
 * engine/dividendDiscount.ts, engine/residualIncome.ts and
 * engine/relativeValuation.ts.
 *
 * Every output is derived from editable assumptions — nothing is hardcoded.
 */

import { transformSensitivity, type SensitivityMatrix } from './sensitivity';

export const DCF_YEAR_COUNT = 5;
export const DCF_YEAR_LABELS = ['Y1', 'Y2', 'Y3', 'Y4', 'Y5'] as const;

export type TerminalMethod = 'GORDON' | 'EXIT_MULTIPLE';

/* ------------------------------------------------------------------ */
/* 1. FCFF projection                                                  */
/* ------------------------------------------------------------------ */

/** Editable per-year projection assumptions (all decimals). */
export interface DcfYearAssumptions {
  /** Revenue growth versus the prior year. */
  revenueGrowth: number;
  /** EBIT margin (EBIT / revenue). */
  ebitMargin: number;
  /** Effective tax rate applied to EBIT. */
  taxRate: number;
  /** Depreciation & amortisation as % of revenue. */
  daPctOfRevenue: number;
  /** Capital expenditure as % of revenue. */
  capexPctOfRevenue: number;
  /** Net working capital balance at year end as % of revenue. */
  nwcPctOfRevenue: number;
}

export interface DcfProjectionInput {
  /** Base-year (year 0) revenue in USD millions. */
  baseRevenue: number;
  /** Base-year net working capital as % of base revenue (drives year-1 ΔNWC). */
  baseNwcPct: number;
  years: DcfYearAssumptions[];
}

export interface FcffYear {
  /** 1-based forecast year index. */
  year: number;
  label: string;
  revenue: number;
  revenueGrowth: number;
  ebit: number;
  ebitMargin: number;
  taxRate: number;
  /** NOPAT = EBIT × (1 − tax rate). */
  nopat: number;
  da: number;
  capex: number;
  /** Ending NWC balance for the year. */
  netWorkingCapital: number;
  /** Change in NWC versus the prior year (increase is a cash outflow). */
  changeInNwc: number;
  ebitda: number;
  /** FCFF = NOPAT + D&A − capex − ΔNWC. */
  fcff: number;
}

/**
 * Project FCFF over the explicit forecast period.
 * FCFF = EBIT × (1 − tax rate) + D&A − capex − ΔNWC.
 */
export function projectFcff(input: DcfProjectionInput): { years: FcffYear[]; errors: string[] } {
  const errors: string[] = [];
  if (!Number.isFinite(input.baseRevenue) || input.baseRevenue <= 0) {
    errors.push('Base revenue must be a positive finite number.');
  }
  if (!Number.isFinite(input.baseNwcPct)) errors.push('Base NWC % of revenue must be a number.');
  if (input.years.length !== DCF_YEAR_COUNT) {
    errors.push(`Expected exactly ${DCF_YEAR_COUNT} forecast years, received ${input.years.length}.`);
  }

  const years: FcffYear[] = [];
  let prevRevenue = input.baseRevenue;
  let prevNwc = input.baseNwcPct * input.baseRevenue;

  input.years.forEach((a, i) => {
    const label = DCF_YEAR_LABELS[i] ?? `Y${i + 1}`;
    if (
      !Number.isFinite(a.revenueGrowth) ||
      !Number.isFinite(a.ebitMargin) ||
      !Number.isFinite(a.taxRate) ||
      !Number.isFinite(a.daPctOfRevenue) ||
      !Number.isFinite(a.capexPctOfRevenue) ||
      !Number.isFinite(a.nwcPctOfRevenue)
    ) {
      errors.push(`Year ${i + 1}: one or more assumptions are not finite numbers.`);
      return;
    }
    if (a.revenueGrowth <= -1) {
      errors.push(`Year ${i + 1}: revenue growth must be greater than −100%.`);
      return;
    }

    const revenue = prevRevenue * (1 + a.revenueGrowth);
    const ebit = revenue * a.ebitMargin;
    const nopat = ebit * (1 - a.taxRate);
    const da = revenue * a.daPctOfRevenue;
    const capex = revenue * a.capexPctOfRevenue;
    const nwc = revenue * a.nwcPctOfRevenue;
    const changeInNwc = nwc - prevNwc;
    const ebitda = ebit + da;
    const fcff = nopat + da - capex - changeInNwc;

    years.push({
      year: i + 1,
      label,
      revenue,
      revenueGrowth: a.revenueGrowth,
      ebit,
      ebitMargin: a.ebitMargin,
      taxRate: a.taxRate,
      nopat,
      da,
      capex,
      netWorkingCapital: nwc,
      changeInNwc,
      ebitda,
      fcff,
    });

    prevRevenue = revenue;
    prevNwc = nwc;
  });

  return { years, errors };
}

/* ------------------------------------------------------------------ */
/* 2. WACC (CAPM + after-tax debt weighting)                           */
/* ------------------------------------------------------------------ */

export interface WaccInput {
  /** Risk-free rate (e.g. 10-year treasury yield), decimal. */
  riskFreeRate: number;
  /** Levered beta vs. the market. */
  beta: number;
  /** Equity risk premium, decimal. */
  equityRiskPremium: number;
  /** Pre-tax cost of debt, decimal. */
  preTaxCostOfDebt: number;
  /** Tax rate used for the debt tax shield, decimal. */
  taxRate: number;
  /** Market value of equity (USD millions). */
  marketValueOfEquity: number;
  /** Market value of debt (USD millions) — also used in the equity bridge. */
  marketValueOfDebt: number;
}

export interface WaccResult {
  /** CAPM: rf + β × ERP. */
  costOfEquity: number;
  /** kd × (1 − t). */
  afterTaxCostOfDebt: number;
  totalCapital: number;
  equityWeight: number;
  debtWeight: number;
  wacc: number;
  errors: string[];
}

/** Cost of equity, after-tax cost of debt, capital weights and WACC. */
export function computeWacc(i: WaccInput): WaccResult {
  const errors: string[] = [];
  const fields: (keyof WaccInput)[] = [
    'riskFreeRate',
    'beta',
    'equityRiskPremium',
    'preTaxCostOfDebt',
    'taxRate',
    'marketValueOfEquity',
    'marketValueOfDebt',
  ];
  for (const f of fields) {
    if (!Number.isFinite(i[f])) errors.push(`${f} must be a finite number.`);
  }
  if (i.beta < 0) errors.push('Beta must be non-negative.');
  if (i.marketValueOfEquity < 0 || i.marketValueOfDebt < 0) {
    errors.push('Market values of equity and debt must be non-negative.');
  }

  const costOfEquity = i.riskFreeRate + i.beta * i.equityRiskPremium;
  const afterTaxCostOfDebt = i.preTaxCostOfDebt * (1 - i.taxRate);
  const totalCapital = i.marketValueOfEquity + i.marketValueOfDebt;

  if (!(totalCapital > 0)) {
    errors.push('Total capital (equity + debt market values) must be greater than zero.');
  }
  const equityWeight = totalCapital > 0 ? i.marketValueOfEquity / totalCapital : 0;
  const debtWeight = totalCapital > 0 ? i.marketValueOfDebt / totalCapital : 0;
  const wacc = equityWeight * costOfEquity + debtWeight * afterTaxCostOfDebt;

  return { costOfEquity, afterTaxCostOfDebt, totalCapital, equityWeight, debtWeight, wacc, errors };
}

/* ------------------------------------------------------------------ */
/* 3. Discounting                                                      */
/* ------------------------------------------------------------------ */

export interface DiscountRow {
  year: number;
  label: string;
  fcff: number;
  /** t in 1/(1+WACC)^t. */
  discountPeriod: number;
  wacc: number;
  discountFactor: number;
  presentValue: number;
}

export interface DiscountResult {
  rows: DiscountRow[];
  totalPv: number;
  errors: string[];
}

/** Discount each projected FCFF: DF = 1/(1+WACC)^t, PV = FCFF × DF. */
export function discountFcff(years: FcffYear[], wacc: number): DiscountResult {
  const errors: string[] = [];
  if (!Number.isFinite(wacc)) errors.push('WACC must be a finite number.');
  else if (wacc <= 0) errors.push('WACC must be greater than zero to discount cash flows.');
  else if (wacc <= -1) errors.push('WACC must be greater than −100%.');

  const rows: DiscountRow[] = years.map((y, idx) => {
    const t = idx + 1;
    const discountFactor = 1 / (1 + wacc) ** t;
    return {
      year: y.year,
      label: y.label,
      fcff: y.fcff,
      discountPeriod: t,
      wacc,
      discountFactor,
      presentValue: y.fcff * discountFactor,
    };
  });
  const totalPv = rows.reduce((s, r) => s + r.presentValue, 0);
  return { rows, totalPv, errors };
}

/** Discount factor for a single period: 1/(1+r)^t. */
export function discountFactor(r: number, t: number): number {
  return 1 / (1 + r) ** t;
}

/* ------------------------------------------------------------------ */
/* 4. Terminal value                                                   */
/* ------------------------------------------------------------------ */

export interface TerminalInput {
  method: TerminalMethod;
  wacc: number;
  perpetualGrowth: number;
  /** FCFF of the final explicit forecast year (Gordon method). */
  finalFcff: number;
  /** EBITDA of the final explicit forecast year (exit multiple method). */
  finalEbitda: number;
  exitMultiple: number;
}

export interface TerminalResult {
  method: TerminalMethod;
  value: number | null;
  valid: boolean;
  errors: string[];
}

/**
 * Terminal value at the end of the forecast period.
 * Gordon: TV = FCFF_n × (1 + g) / (WACC − g), requires WACC > g.
 * Exit multiple: TV = EBITDA_n × multiple.
 */
export function computeTerminalValue(input: TerminalInput): TerminalResult {
  const errors: string[] = [];
  if (input.method === 'GORDON') {
    if (!Number.isFinite(input.wacc) || !Number.isFinite(input.perpetualGrowth)) {
      return { method: input.method, value: null, valid: false, errors: ['WACC and perpetual growth must be finite numbers.'] };
    }
    if (input.wacc <= input.perpetualGrowth) {
      return {
        method: input.method,
        value: null,
        valid: false,
        errors: [
          `WACC (${(input.wacc * 100).toFixed(2)}%) must be greater than the perpetual growth rate (${(input.perpetualGrowth * 100).toFixed(2)}%) — the Gordon growth model is undefined otherwise.`,
        ],
      };
    }
    if (!Number.isFinite(input.finalFcff)) {
      return { method: input.method, value: null, valid: false, errors: ['Final-year FCFF must be a finite number.'] };
    }
    const value = (input.finalFcff * (1 + input.perpetualGrowth)) / (input.wacc - input.perpetualGrowth);
    return { method: input.method, value, valid: Number.isFinite(value), errors };
  }

  // EXIT_MULTIPLE
  if (!Number.isFinite(input.exitMultiple) || input.exitMultiple <= 0) {
    return { method: input.method, value: null, valid: false, errors: ['Exit EBITDA multiple must be greater than zero.'] };
  }
  if (!Number.isFinite(input.finalEbitda)) {
    return { method: input.method, value: null, valid: false, errors: ['Final-year EBITDA must be a finite number.'] };
  }
  const value = input.finalEbitda * input.exitMultiple;
  return { method: input.method, value, valid: Number.isFinite(value), errors };
}

/* ------------------------------------------------------------------ */
/* 5. Valuation orchestration (EV → equity → price)                    */
/* ------------------------------------------------------------------ */

export interface DcfBridgeInput {
  /** Market value of debt — the same figure used in the WACC weights. */
  marketValueOfDebt: number;
  preferredEquity: number;
  nonControllingInterests: number;
  /** Cash and non-operating investments added back. */
  cashAndNonOperating: number;
  /** Diluted shares outstanding, in millions. */
  dilutedShares: number;
}

export interface DcfValuationInput {
  projection: DcfProjectionInput;
  waccInput: WaccInput;
  terminalMethod: TerminalMethod;
  perpetualGrowth: number;
  exitMultiple: number;
  bridge: DcfBridgeInput;
  /** Terminal-value dependence warning threshold (e.g. 0.75 = 75%). */
  tvDependenceThreshold?: number;
}

export interface DcfValuationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  wacc: WaccResult;
  projectionYears: FcffYear[];
  discountRows: DiscountRow[];
  /** PV of explicit-period FCFF. */
  pvExplicit: number;
  terminal: TerminalResult;
  /** Discount factor applied to the terminal value, 1/(1+WACC)^n. */
  terminalDiscountFactor: number;
  pvTerminal: number;
  enterpriseValue: number | null;
  equityValue: number | null;
  impliedSharePrice: number | null;
  /** PV of terminal value / enterprise value (0..1, null when EV unavailable). */
  tvContribution: number | null;
  explicitContribution: number | null;
}

/**
 * Full DCF chain. All outputs derive from the supplied assumptions —
 * no figure in the result is hardcoded or independently entered.
 */
export function computeDcfValuation(input: DcfValuationInput): DcfValuationResult {
  const warnings: string[] = [];
  const projection = projectFcff(input.projection);
  const wacc = computeWacc(input.waccInput);
  const errors = [...projection.errors, ...wacc.errors];

  const discount = discountFcff(projection.years, wacc.wacc);
  errors.push(...discount.errors);

  const finalYear = projection.years[projection.years.length - 1];
  const terminal = computeTerminalValue({
    method: input.terminalMethod,
    wacc: wacc.wacc,
    perpetualGrowth: input.perpetualGrowth,
    finalFcff: finalYear?.fcff ?? NaN,
    finalEbitda: finalYear?.ebitda ?? NaN,
    exitMultiple: input.exitMultiple,
  });
  errors.push(...terminal.errors);

  const n = projection.years.length;
  const terminalDiscountFactor = n > 0 ? discountFactor(wacc.wacc, n) : null;
  const pvTerminal = terminal.valid && terminal.value != null && terminalDiscountFactor != null
    ? terminal.value * terminalDiscountFactor
    : 0;
  const pvExplicit = discount.totalPv;

  const ev = terminal.valid && terminalDiscountFactor != null ? pvExplicit + pvTerminal : null;

  const b = input.bridge;
  const equityValue =
    ev == null
      ? null
      : ev - b.marketValueOfDebt - b.preferredEquity - b.nonControllingInterests + b.cashAndNonOperating;

  const impliedSharePrice =
    equityValue != null && Number.isFinite(b.dilutedShares) && b.dilutedShares > 0
      ? equityValue / b.dilutedShares
      : null;

  const tvContribution = ev != null && ev !== 0 ? pvTerminal / ev : null;
  const explicitContribution = ev != null && ev !== 0 ? pvExplicit / ev : null;

  const threshold = input.tvDependenceThreshold ?? 0.75;
  if (tvContribution != null && tvContribution > threshold) {
    warnings.push(
      `Terminal value accounts for ${(tvContribution * 100).toFixed(1)}% of enterprise value (threshold ${(threshold * 100).toFixed(0)}%). The valuation is particularly sensitive to the WACC and perpetual growth assumptions — stress-test them in the sensitivity tables below.`,
    );
  }
  if (equityValue != null && equityValue < 0) {
    warnings.push('Equity value is negative after the bridge — the implied share price is not economically meaningful.');
  }
  if (impliedSharePrice != null && impliedSharePrice < 0) {
    warnings.push('Implied share price is negative: debt and other claims exceed enterprise value.');
  }

  return {
    valid: errors.length === 0 && terminal.valid && ev != null,
    errors,
    warnings,
    wacc,
    projectionYears: projection.years,
    discountRows: discount.rows,
    pvExplicit,
    terminal,
    terminalDiscountFactor: terminalDiscountFactor ?? 0,
    pvTerminal,
    enterpriseValue: ev,
    equityValue,
    impliedSharePrice,
    tvContribution,
    explicitContribution,
  };
}

/* ------------------------------------------------------------------ */
/* 7. Sensitivity analysis                                             */
/* ------------------------------------------------------------------ */

/**
 * Core re-evaluation at an arbitrary (WACC, terminal) pair — used by the
 * sensitivity grids so every cell recalculates from the model formulas.
 */
export function dcfAt(
  projection: DcfProjectionInput,
  wacc: number,
  method: TerminalMethod,
  perpetualGrowth: number,
  exitMultiple: number,
): number | null {
  if (!Number.isFinite(wacc) || wacc <= 0) return null;
  if (method === 'GORDON' && wacc <= perpetualGrowth) return null;
  const p = projectFcff(projection);
  if (p.errors.length > 0 || p.years.length === 0) return null;
  const d = discountFcff(p.years, wacc);
  if (d.errors.length > 0) return null;
  const finalYear = p.years[p.years.length - 1];
  const tv = computeTerminalValue({
    method,
    wacc,
    perpetualGrowth,
    finalFcff: finalYear.fcff,
    finalEbitda: finalYear.ebitda,
    exitMultiple,
  });
  if (!tv.valid || tv.value == null) return null;
  const ev = d.totalPv + tv.value * discountFactor(wacc, p.years.length);
  return Number.isFinite(ev) ? ev : null;
}

function evToPrice(ev: number | null, bridge: DcfBridgeInput): number | null {
  if (ev == null) return null;
  const equity = ev - bridge.marketValueOfDebt - bridge.preferredEquity - bridge.nonControllingInterests + bridge.cashAndNonOperating;
  if (!(bridge.dilutedShares > 0)) return null;
  const price = equity / bridge.dilutedShares;
  return Number.isFinite(price) ? price : null;
}

/** Table A — WACC (rows) × perpetual growth (columns) → enterprise value. */
export function dcfEnterpriseValueSensitivity(params: {
  projection: DcfProjectionInput;
  waccValues: number[];
  growthValues: number[];
  exitMultiple: number;
}): SensitivityMatrix {
  const { projection, waccValues, growthValues, exitMultiple } = params;
  return transformSensitivity(
    waccValues,
    growthValues,
    (wacc, g) => dcfAt(projection, wacc, 'GORDON', g, exitMultiple),
    'WACC',
    'Perpetual growth',
  );
}

/** Table B — WACC (rows) × perpetual growth (columns) → implied share price. */
export function dcfSharePriceSensitivity(params: {
  projection: DcfProjectionInput;
  waccValues: number[];
  growthValues: number[];
  exitMultiple: number;
  bridge: DcfBridgeInput;
}): SensitivityMatrix {
  const { projection, waccValues, growthValues, exitMultiple, bridge } = params;
  return transformSensitivity(
    waccValues,
    growthValues,
    (wacc, g) => evToPrice(dcfAt(projection, wacc, 'GORDON', g, exitMultiple), bridge),
    'WACC',
    'Perpetual growth',
  );
}

/** Table C — exit EBITDA multiple (rows) × WACC (columns) → enterprise value. */
export function dcfExitMultipleSensitivity(params: {
  projection: DcfProjectionInput;
  waccValues: number[];
  multiples: number[];
}): SensitivityMatrix {
  const { projection, waccValues, multiples } = params;
  return transformSensitivity(
    multiples,
    waccValues,
    (multiple, wacc) => dcfAt(projection, wacc, 'EXIT_MULTIPLE', 0, multiple),
    'Exit EBITDA multiple',
    'WACC',
  );
}

/** Curve helper for charts: EV across a WACC range at a fixed growth rate. */
export function evCurveAtWacc(
  projection: DcfProjectionInput,
  waccValues: number[],
  perpetualGrowth: number,
  exitMultiple: number,
): (number | null)[] {
  return waccValues.map((w) => dcfAt(projection, w, 'GORDON', perpetualGrowth, exitMultiple));
}

/** Curve helper for charts: EV across a perpetual-growth range at fixed WACC. */
export function evCurveAtGrowth(
  projection: DcfProjectionInput,
  wacc: number,
  growthValues: number[],
  exitMultiple: number,
): (number | null)[] {
  return growthValues.map((g) => dcfAt(projection, wacc, 'GORDON', g, exitMultiple));
}
