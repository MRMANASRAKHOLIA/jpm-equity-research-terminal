/**
 * Sensitivity matrix generation for valuation stress tests.
 * Grids are pure functions: (axis values) → matrix of results.
 */

import { computeDdm } from './dividendDiscount';

export interface SensitivityAxis {
  label: string;
  values: number[];
}

export interface SensitivityMatrix {
  xLabel: string;
  yLabel: string;
  xValues: number[];
  yValues: number[];
  /** cells[yIndex][xIndex] */
  cells: (number | null)[][];
}

/**
 * Cost of equity (rows) × terminal growth (columns) → DDM value per share.
 * Cells where Ke ≤ g are invalid and returned as null.
 */
export function ddmSensitivity(
  dividendsPerShare: number[],
  costOfEquityValues: number[],
  terminalGrowthValues: number[],
): SensitivityMatrix {
  const cells = costOfEquityValues.map((ke) =>
    terminalGrowthValues.map((g) => {
      if (ke <= g) return null;
      const r = computeDdm({ dividendsPerShare, costOfEquity: ke, terminalGrowth: g });
      return r.valid ? r.valuePerShare : null;
    }),
  );
  return {
    xLabel: 'Terminal growth',
    yLabel: 'Cost of equity',
    xValues: terminalGrowthValues,
    yValues: costOfEquityValues,
    cells,
  };
}

/**
 * ROE (rows) × cost of equity (columns) → intrinsic value per share under a
 * residual-income framework on a constant-book proxy:
 *   value = B0/sh + Σ (ROE·B − Ke·B)/(1+Ke)^t discounted, plus terminal RI.
 * Ke ≤ g cells return null.
 */
export function roeKeSensitivity(params: {
  bookValuePerShare: number;
  roeValues: number[];
  keValues: number[];
  terminalGrowth: number;
  horizonYears: number;
  payoutRatio: number;
}): SensitivityMatrix {
  const { bookValuePerShare, roeValues, keValues, terminalGrowth, horizonYears, payoutRatio } = params;
  const cells = roeValues.map((roe) =>
    keValues.map((ke) => {
      if (ke <= terminalGrowth) return null;
      let book = bookValuePerShare;
      let pv = 0;
      for (let t = 1; t <= horizonYears; t++) {
        const ni = roe * book;
        const ri = ni - ke * book;
        pv += ri / (1 + ke) ** t;
        book = book + ni - ni * payoutRatio;
      }
      const lastRi = roe * book - ke * book;
      const tv = (lastRi * (1 + terminalGrowth)) / (ke - terminalGrowth) / (1 + ke) ** horizonYears;
      const value = bookValuePerShare + pv + tv;
      return Number.isFinite(value) ? value : null;
    }),
  );
  return {
    xLabel: 'Cost of equity',
    yLabel: 'ROE',
    xValues: keValues,
    yValues: roeValues,
    cells,
  };
}

/**
 * NIM (rows) × credit-loss rate (columns) → net income proxy in USD millions.
 * Uses a simple spread-income approximation:
 *   NII = NIM × averageEarningAssets − otherRevenue is held constant by caller.
 * The caller supplies the transform so the grid stays engine-agnostic.
 */
export function transformSensitivity(
  yValues: number[],
  xValues: number[],
  transform: (y: number, x: number) => number | null,
  yLabel: string,
  xLabel: string,
): SensitivityMatrix {
  const cells = yValues.map((y) => xValues.map((x) => transform(y, x)));
  return { xLabel, yLabel, xValues, yValues, cells };
}

/**
 * P/TBV (rows) × ROTCE (columns) → implied price per share.
 * impliedPrice = ptbv × tangibleBookValuePerShare (ROTCE axis is informational
 * for the analyst's chosen multiple grid).
 */
export function ptbvRotceSensitivity(params: {
  tangibleBookValuePerShare: number;
  ptbvValues: number[];
  rotceValues: number[];
}): SensitivityMatrix {
  const { tangibleBookValuePerShare, ptbvValues, rotceValues } = params;
  const cells = ptbvValues.map((ptbv) =>
    rotceValues.map(() => {
      const price = ptbv * tangibleBookValuePerShare;
      return Number.isFinite(price) && price > 0 ? price : null;
    }),
  );
  return {
    xLabel: 'ROTCE',
    yLabel: 'P/TBV',
    xValues: rotceValues,
    yValues: ptbvValues,
    cells,
  };
}

/** Linear step generator: from → to in n steps (inclusive). */
export function range(from: number, to: number, steps: number): number[] {
  if (steps <= 1) return [from];
  const out: number[] = [];
  for (let i = 0; i < steps; i++) {
    out.push(from + ((to - from) * i) / (steps - 1));
  }
  return out;
}
