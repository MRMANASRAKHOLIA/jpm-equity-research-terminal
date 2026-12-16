/**
 * Residual Income Model.
 *
 *   RI_t = NI_t − (Ke × B_{t−1})
 *   Intrinsic equity value = B_0 + Σ RI_t/(1+Ke)^t + TV_RI/(1+Ke)^n
 *   TV_RI = RI_{n+1} / (Ke − g), with RI_{n+1} grown at g.
 *
 * Book value rolls forward as B_t = B_{t−1} + NI_t − dividends_t so that
 * common-equity definitions remain consistent between the forecast engine
 * and the valuation.
 */

export interface RiInput {
  /** Current common book value (USD millions) — B_0. */
  currentCommonBookValue: number;
  /** Forecast net income to common shareholders by year (USD millions). */
  netIncomeToCommon: number[];
  /** Forecast dividends paid to common by year (USD millions). */
  dividendsToCommon: number[];
  costOfEquity: number;
  terminalGrowth: number;
  /** Common shares outstanding (millions) for per-share output. */
  sharesOutstanding: number;
  horizonYears?: number;
}

export interface RiYearResult {
  year: number;
  netIncome: number;
  beginningBookValue: number;
  residualIncome: number;
  discountFactor: number;
  pvResidualIncome: number;
  endingBookValue: number;
}

export interface RiResult {
  years: RiYearResult[];
  currentBookValue: number;
  pvResidualIncome: number;
  terminalResidualIncome: number;
  pvTerminalValue: number;
  intrinsicEquityValue: number;
  valuePerShare: number;
  errors: string[];
  valid: boolean;
}

export function validateRi(input: RiInput): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(input.costOfEquity) || !Number.isFinite(input.terminalGrowth)) {
    errors.push('Cost of equity and terminal growth must be finite.');
  } else if (input.costOfEquity <= input.terminalGrowth) {
    errors.push('Cost of equity must be greater than terminal growth for a finite terminal value.');
  }
  if (input.netIncomeToCommon.length === 0) errors.push('At least one forecast year of net income is required.');
  if (input.netIncomeToCommon.length !== input.dividendsToCommon.length) {
    errors.push('Net income and dividend streams must be the same length.');
  }
  if (input.netIncomeToCommon.some((v) => !Number.isFinite(v))) errors.push('Net income stream has non-finite values.');
  if (!Number.isFinite(input.currentCommonBookValue)) errors.push('Current common book value must be finite.');
  if (!Number.isFinite(input.sharesOutstanding) || input.sharesOutstanding <= 0) {
    errors.push('Shares outstanding must be a positive number.');
  }
  return errors;
}

export function computeResidualIncome(input: RiInput): RiResult {
  const errors = validateRi(input);
  const n = input.horizonYears ?? input.netIncomeToCommon.length;
  const ke = input.costOfEquity;
  const g = input.terminalGrowth;

  const empty: RiResult = {
    years: [],
    currentBookValue: input.currentCommonBookValue,
    pvResidualIncome: 0,
    terminalResidualIncome: 0,
    pvTerminalValue: 0,
    intrinsicEquityValue: 0,
    valuePerShare: 0,
    errors,
    valid: false,
  };
  if (errors.length > 0) return empty;

  const years: RiYearResult[] = [];
  let book = input.currentCommonBookValue;
  let pv = 0;

  for (let t = 1; t <= n; t++) {
    const ni = input.netIncomeToCommon[t - 1];
    const div = input.dividendsToCommon[t - 1];
    if (ni === undefined || div === undefined) {
      return { ...empty, errors: [...errors, `Missing forecast values for year ${t}.`] };
    }
    const beginning = book;
    const ri = ni - ke * beginning;
    const df = 1 / (1 + ke) ** t;
    const pvRi = ri * df;
    pv += pvRi;
    const ending = beginning + ni - div;
    years.push({
      year: t,
      netIncome: ni,
      beginningBookValue: beginning,
      residualIncome: ri,
      discountFactor: df,
      pvResidualIncome: pvRi,
      endingBookValue: ending,
    });
    book = ending;
  }

  const lastRi = years[years.length - 1].residualIncome;
  const terminalResidualIncome = lastRi * (1 + g);
  const pvTerminalValue = terminalResidualIncome / (ke - g) / (1 + ke) ** n;
  const intrinsicEquityValue = input.currentCommonBookValue + pv + pvTerminalValue;
  const valuePerShare = intrinsicEquityValue / input.sharesOutstanding;

  return {
    years,
    currentBookValue: input.currentCommonBookValue,
    pvResidualIncome: pv,
    terminalResidualIncome,
    pvTerminalValue,
    intrinsicEquityValue,
    valuePerShare,
    errors: [],
    valid: Number.isFinite(valuePerShare),
  };
}
