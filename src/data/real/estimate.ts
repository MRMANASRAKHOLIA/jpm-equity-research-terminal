/**
 * FY2026E estimate builder.
 *
 * The SEC files nine-month (Jan–Sep 2026) results with the Q3 10-Q; a full
 * FY2026E figure is therefore constructed here as:
 *
 *   flows:     9M-2026 actual + modelled Q4
 *              Q4 modelled as prior-year Q4 scaled by year-to-date growth
 *              (fallbacks: flat prior-year Q4, then prior-year average quarter)
 *   stocks:    30-Sep-2026 reported balance carried to fiscal year end
 *   rates/EPS: nine-month figure applied to the full year
 *
 * Every FY2026E value is classified MODEL_CALCULATED with its formula in the
 * provenance, or NOT_TAGGED when no reported fact exists — never a
 * demonstration value.
 */

import type { FinancialObservation, FiscalPeriod, Unit } from '../../types';
import { statementFieldKeys } from '../../engine/dataset';
import { DEI_RULES, DURATION_RULES, INSTANT_RULES, type TagRule } from './tagMap';
import { METRIC_LABELS, type ExtractionResult, type ExtractedMetric } from './extract';
import { companyfactsUrl } from './companies';

type Kind = 'duration' | 'instant';

interface MetricKind {
  kind: Kind;
  unit: TagRule['unit'];
}

/** Rules plus identity-derived metrics, so every input has a known shape. */
const KIND_BY_METRIC: Map<string, MetricKind> = (() => {
  const m = new Map<string, MetricKind>();
  for (const r of [...DURATION_RULES, ...INSTANT_RULES, ...DEI_RULES]) {
    if (!m.has(r.metricId)) m.set(r.metricId, { kind: r.kind, unit: r.unit });
  }
  // Identity derivations from extract.ts.
  m.set('interestExpense', { kind: 'duration', unit: 'USD' });
  m.set('preferredDividends', { kind: 'duration', unit: 'USD' });
  m.set('effectiveTaxRate', { kind: 'duration', unit: 'ratio' });
  m.set('otherAssets', { kind: 'instant', unit: 'USD' });
  m.set('otherLiabilities', { kind: 'instant', unit: 'USD' });
  return m;
})();

function unitForApp(kind: TagRule['unit']): Unit {
  switch (kind) {
    case 'USD':
      return 'USD_M';
    case 'shares':
      return 'SHARES_M';
    case 'usdPerShare':
      return 'EPS';
    case 'ratio':
      return 'RATIO_PCT';
  }
}

interface Q4Model {
  value: number;
  formula: string;
}

/**
 * Modelled Q4-2026 flow. Priority:
 *  1. prior-year Q4 scaled by year-to-date growth
 *  2. flat prior-year Q4 (FY2025 − 9M 2025)
 *  3. prior-year average quarter (FY2025 ÷ 4)
 *  4. annualised 9M (9M × 4/3) when no prior-year fact exists at all
 */
function modelQ4(
  fy25: ExtractedMetric | undefined,
  ytd25: ExtractedMetric | undefined,
  ytd26: ExtractedMetric,
): Q4Model {
  const prior = fy25?.value ?? null;
  const y25 = ytd25?.value ?? null;
  const y26 = ytd26.value ?? 0;
  if (prior != null && y25 != null && y25 !== 0 && y26 !== 0) {
    const priorQ4 = prior - y25;
    const growth = y26 / y25;
    return {
      value: priorQ4 * growth,
      formula: `(FY2025 − 9M 2025) × (9M 2026 ÷ 9M 2025)`,
    };
  }
  if (prior != null && y25 != null) {
    return { value: prior - y25, formula: 'FY2025 − 9M 2025 (flat prior-year Q4)' };
  }
  if (prior != null) {
    return { value: prior / 4, formula: 'FY2025 ÷ 4 (prior-year average quarter)' };
  }
  return { value: (y26 * 4) / 3, formula: '9M 2026 × 4/3 (annualised)' };
}

function index(metrics: ExtractedMetric[], basis: 'FULL_YEAR' | 'YTD_9M'): Map<string, Map<FiscalPeriod, ExtractedMetric>> {
  const out = new Map<string, Map<FiscalPeriod, ExtractedMetric>>();
  for (const m of metrics) {
    if (m.periodBasis !== basis) continue;
    // NOT_TAGGED rows are zero placeholders, not facts: indexing them would
    // promote a missing nine-month figure to a modelled zero (and turn the
    // modelled-Q4 fallback into "prior year − 0").
    if (m.classification === 'NOT_TAGGED') continue;
    let byPeriod = out.get(m.metricId);
    if (!byPeriod) {
      byPeriod = new Map();
      out.set(m.metricId, byPeriod);
    }
    if (!byPeriod.has(m.period)) byPeriod.set(m.period, m);
  }
  return out;
}

function sourceFor(base: ExtractedMetric | undefined, _ticker: string, cik: string, formula: string): FinancialObservation['source'] {
  if (base?.source) {
    return {
      ...base.source,
      sourceName: 'SEC EDGAR XBRL (companyfacts) + FY2026E estimate',
      pageOrTable: `${base.source.pageOrTable} · ${formula}`,
    };
  }
  return {
    sourceName: 'SEC EDGAR XBRL (companyfacts)',
    sourceUrl: companyfactsUrl(cik),
    pageOrTable: `FY2026E estimate · ${formula}`,
    retrievalDate: new Date().toISOString().slice(0, 10),
  };
}

/**
 * Build FY2026E full-year observations from nine-month actuals.
 * Covers every statement input (missing ones become NOT_TAGGED) plus every
 * other extracted metric so ratio displays keep working for the estimate year.
 */
export function buildEstimateObservations(result: ExtractionResult): FinancialObservation[] {
  const { company, metrics } = result;
  const cik = String(company.cik).padStart(10, '0');
  const full = index(metrics, 'FULL_YEAR');
  const ytd = index(metrics, 'YTD_9M');

  const candidateIds = new Set<string>([...statementFieldKeys(), ...full.keys(), ...ytd.keys()]);
  const out: FinancialObservation[] = [];

  for (const metricId of candidateIds) {
    const ytd26 = ytd.get(metricId)?.get('FY2026E');
    const ytd25 = ytd.get(metricId)?.get('FY2025');
    const fy25 = full.get(metricId)?.get('FY2025');
    const shape = KIND_BY_METRIC.get(metricId);

    const base: FinancialObservation = {
      id: `${company.ticker}:${metricId}:FY2026E`,
      ticker: company.ticker,
      metricId,
      metricLabel: METRIC_LABELS[metricId] ?? metricId,
      period: 'FY2026E',
      periodType: 'ESTIMATE',
      value: 0,
      unit: shape ? unitForApp(shape.unit) : 'USD_M',
      reportingBasis: 'GAAP',
      classification: 'NOT_TAGGED',
      verification: 'UNVERIFIED',
      periodBasis: 'FULL_YEAR',
    };

    if (ytd26 && shape) {
      let value: number;
      let formula: string;
      if (shape.kind === 'instant') {
        value = ytd26.value ?? 0;
        formula = 'reported balance at 30-Sep-2026 carried to fiscal year end';
      } else if (shape.unit === 'USD') {
        const q4 = modelQ4(fy25, ytd25, ytd26);
        value = (ytd26.value ?? 0) + q4.value;
        formula = `9M 2026 actual + Q4 modelled: ${q4.formula}`;
      } else {
        // Rates, EPS and share counts: the nine-month figure applies.
        value = ytd26.value ?? 0;
        formula = 'nine-month 2026 reported figure applied to the full year';
      }
      out.push({
        ...base,
        value,
        unit: unitForApp(shape.unit),
        classification: 'MODEL_CALCULATED',
        verification: 'VERIFIED',
        source: sourceFor(ytd26, company.ticker, cik, formula),
      });
    } else if (fy25 && fy25.classification !== 'NOT_TAGGED' && shape) {
      // No nine-month fact: hold the prior full year flat, disclosed as such.
      // A NOT_TAGGED FY2025 placeholder is not a value to hold — it stays
      // NOT_TAGGED for FY2026E instead of becoming a modelled zero.
      out.push({
        ...base,
        value: fy25.value,
        unit: unitForApp(shape.unit),
        classification: 'MODEL_CALCULATED',
        verification: 'VERIFIED',
        source: sourceFor(fy25, company.ticker, cik, 'FY2025 held flat (no 9M 2026 fact reported)'),
      });
    } else if (statementFieldKeys().includes(metricId)) {
      out.push({
        ...base,
        source: {
          sourceName: 'SEC EDGAR XBRL (companyfacts)',
          sourceUrl: companyfactsUrl(cik),
          pageOrTable: 'no reported us-gaap fact for this metric and period',
          retrievalDate: new Date().toISOString().slice(0, 10),
        },
      });
    }
    // Non-input metrics with no facts are simply omitted (not displayed).
  }

  /* Guarantee the FY2026E balance sheet ties: recompute the residual lines
     from the final estimate values, because fallbacks (prior-year flat) may
     have changed a component relative to the raw nine-month derivation. */
  const byId = new Map(out.map((o) => [o.metricId, o]));
  const recomputeResidual = (totalId: string, parts: string[], outId: string): void => {
    const total = byId.get(totalId);
    const target = byId.get(outId);
    if (!total || !target || total.classification === 'NOT_TAGGED') return;
    let sum = 0;
    for (const m of parts) {
      const o = byId.get(m);
      if (o && o.classification !== 'NOT_TAGGED') sum += o.value ?? 0;
    }
    target.value = (total.value ?? 0) - sum;
    target.classification = 'MODEL_CALCULATED';
    target.verification = 'VERIFIED';
    target.source = {
      ...target.source!,
      sourceName: 'SEC EDGAR XBRL (companyfacts) + FY2026E estimate',
      pageOrTable: `Reported ${totalId} − tagged components (FY2026E re-derived)`,
    };
  };
  recomputeResidual(
    'assets',
    [
      'cashAndDueFromBanks',
      'depositsWithBanks',
      'tradingAssets',
      'investmentSecurities',
      'loans',
      'premisesAndEquipment',
      'goodwill',
      'intangibleAssets',
    ],
    'otherAssets',
  );
  recomputeResidual(
    'liabilities',
    ['deposits', 'federalFundsPurchased', 'repurchaseAgreements', 'shortTermBorrowings', 'longTermDebt'],
    'otherLiabilities',
  );

  return out;
}
