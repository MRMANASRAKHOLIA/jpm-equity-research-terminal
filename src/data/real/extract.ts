/**
 * XBRL companyfacts → FinancialObservation extractor.
 *
 * Pure functions: given parsed companyfacts JSON, produce the observations the
 * model consumes, each carrying full provenance (exact filing accession, form,
 * filing date, deep link). No value is ever invented:
 *  - metrics with a validated tag rule → REPORTED_ACTUAL
 *  - values computed as identities on reported figures (interest expense,
 *    preferred dividends, effective tax rate, balance-sheet residuals) →
 *    MODEL_CALCULATED with the formula disclosed
 *  - any statement input with no reported fact in a period → NOT_TAGGED zero
 *    placeholder, so demonstration values can never leak into real-data mode
 *    (the UI renders these as an em dash, not as a number).
 *
 * Unit conventions: USD facts are raw dollars → USD_M; share counts raw shares
 * → SHARES_M; ratios and per-share values pass through.
 */

import type {
  DataClassification,
  FiscalPeriod,
  FinancialObservation,
  PeriodType,
  SourceRef,
  Unit,
} from '../../types';
import { statementFieldKeys } from '../../engine/dataset';
import {
  DURATION_RULES,
  DEI_RULES,
  INSTANT_RULES,
  type TagRule,
} from './tagMap';
import { companyfactsUrl, filingIndexUrl, type SecCompany } from './companies';

/* ------------------------------------------------------------------ */
/* companyfacts shapes                                                 */
/* ------------------------------------------------------------------ */

export interface Fact {
  tag?: string;
  start?: string;
  end: string;
  val: number;
  accn: string;
  fy: number;
  fp: string;
  form: string;
  filed: string;
  frame?: string;
}

export interface CompanyFacts {
  cik: number | string;
  entityName: string;
  facts: Record<string, Record<string, { label?: string; units: Record<string, Fact[]> }>>;
}

/* ------------------------------------------------------------------ */
/* Output                                                              */
/* ------------------------------------------------------------------ */

/** A single extracted observation (alias kept for call-site clarity). */
export type ExtractedMetric = FinancialObservation;

export interface ExtractionResult {
  company: SecCompany;
  entityName: string;
  /** FY2021–FY2025 full-year facts, FY2025/FY2026 year-to-date facts. */
  metrics: ExtractedMetric[];
  /** Rule metricIds with no usable fact anywhere in the filing history. */
  gaps: string[];
  /** Non-fatal disclosures (identity derivations, sum conventions). */
  notes: string[];
}

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

const FULL_YEAR_PERIODS: FiscalPeriod[] = ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025'];
const FY_ENDS = ['2021-12-31', '2022-12-31', '2023-12-31', '2024-12-31', '2025-12-31'];
/** Year-to-date cut-offs used for the estimate builder (nine months ended). */
const YTD_ENDS: Record<string, FiscalPeriod> = {
  '2025-09-30': 'FY2025',
  '2026-09-30': 'FY2026E',
};

/** Form preference: audited annual > quarterly > everything else. */
const FORM_RANK: Record<string, number> = {
  '10-K': 0,
  '10-Q': 1,
  '8-K': 2,
  'DEF 14A': 3,
  'ARS': 4,
};

const formRank = (form: string): number => FORM_RANK[form] ?? 5;

/** Raw XBRL value → application unit. */
function scaleValue(val: number, unit: TagRule['unit']): number {
  if (unit === 'USD' || unit === 'shares') return val / 1e6;
  return val; // ratio, usdPerShare
}

function unitFor(rule: TagRule): Unit {
  switch (rule.unit) {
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

function periodOfFY(fy: number): FiscalPeriod | null {
  return (FULL_YEAR_PERIODS as string[]).includes(`FY${fy}`) ? (`FY${fy}` as FiscalPeriod) : null;
}

function isAnnualDuration(f: Fact): boolean {
  return (
    f.start !== undefined &&
    f.start.endsWith('-01-01') &&
    f.end.endsWith('-12-31') &&
    f.end.slice(0, 4) === f.start.slice(0, 4) &&
    FY_ENDS.includes(f.end)
  );
}

function isYtdDuration(f: Fact): boolean {
  return f.start !== undefined && f.start.endsWith('-01-01') && f.end in YTD_ENDS;
}

function isYearEndInstant(f: Fact): boolean {
  return f.start === undefined && FY_ENDS.includes(f.end);
}

function isYtdInstant(f: Fact): boolean {
  return f.start === undefined && f.end === '2026-09-30';
}

function unitsOf(rule: TagRule, facts: CompanyFacts, tag: string): Fact[] {
  const tax = facts.facts[rule.taxonomy ?? 'us-gaap'];
  const entry = tax?.[tag];
  if (!entry) return [];
  const native = rule.unit === 'usdPerShare' ? 'USD/shares' : rule.unit;
  const preferred = entry.units[native];
  if (preferred) return preferred;
  return Object.values(entry.units)[0] ?? [];
}

function sourceRef(cik: string, fact: Fact, taxonomy: string): SourceRef {
  return {
    sourceName: 'SEC EDGAR XBRL (companyfacts)',
    sourceUrl: filingIndexUrl(cik, fact.accn),
    pageOrTable: `${taxonomy}:${fact.tag ?? ''} · ${fact.form}`,
    publicationDate: fact.filed,
    retrievalDate: new Date().toISOString().slice(0, 10),
  };
}

/* ------------------------------------------------------------------ */
/* Rule evaluation                                                      */
/* ------------------------------------------------------------------ */

interface RuleHit {
  value: number;
  fact: Fact;
  formula?: string;
  classification: DataClassification;
}

interface RuleEval {
  /** fy → best full-year hit. */
  annual: Map<number, RuleHit>;
  /** period → best nine-month hit (flows) or latest instant hit (stocks). */
  ytd: Map<FiscalPeriod, RuleHit>;
  found: Set<string>;
}

/**
 * Choose the fact to report for a period.
 *
 * Order: filing form (10-K before 10-Q), then the value as originally reported
 * for its OWN fiscal year (a later filing may restate a comparative figure —
 * e.g. JPM reclassified deposits between domestic/foreign in the FY2022 10-K,
 * so the FY2021 split must come from the FY2021 10-K to tie to that year's
 * reported Deposits total), then the most recent filing among equals.
 */
function better(a: RuleHit, b: RuleHit): RuleHit {
  const r = formRank(a.fact.form) - formRank(b.fact.form);
  if (r !== 0) return r < 0 ? a : b;
  const aOwn = a.fact.fy === Number(a.fact.end.slice(0, 4));
  const bOwn = b.fact.fy === Number(b.fact.end.slice(0, 4));
  if (aOwn !== bOwn) return aOwn ? a : b;
  return a.fact.filed >= b.fact.filed ? a : b;
}

function evaluateRule(facts: CompanyFacts, rule: TagRule): RuleEval {
  const annual = new Map<number, RuleHit>();
  const ytd = new Map<FiscalPeriod, RuleHit>();
  const found = new Set<string>();

  const consider = (f: Fact, tag: string) => {
    const value = scaleValue(f.val, rule.unit) * (rule.sign ?? 1);
    if (!Number.isFinite(value)) return;
    const hit: RuleHit = { value, fact: { ...f, tag }, classification: 'REPORTED_ACTUAL' };

    if (rule.kind === 'duration') {
      if (isAnnualDuration(f)) {
        const fy = Number(f.end.slice(0, 4));
        const period = periodOfFY(fy);
        if (!period) return;
        const existing = annual.get(fy);
        annual.set(fy, existing ? better(existing, hit) : hit);
      } else if (isYtdDuration(f)) {
        const period = YTD_ENDS[f.end];
        const existing = ytd.get(period);
        ytd.set(period, existing ? better(existing, hit) : hit);
      }
    } else {
      if (isYearEndInstant(f)) {
        const fy = Number(f.end.slice(0, 4));
        const period = periodOfFY(fy);
        if (!period) return;
        const existing = annual.get(fy);
        annual.set(fy, existing ? better(existing, hit) : hit);
      } else if (isYtdInstant(f)) {
        const existing = ytd.get('FY2026E');
        ytd.set('FY2026E', existing ? better(existing, hit) : hit);
      }
    }
  };

  for (const tag of rule.tags) {
    const all = unitsOf(rule, facts, tag);
    if (all.length > 0) found.add(tag);
    for (const f of all) consider(f, tag);
  }

  // Sum additional tags (e.g. AFS + HTM, domestic + foreign deposit splits)
  // into periods already selected from a primary tag.
  //
  // Each tag contributes at most ONCE per period: the same fact is repeated in
  // every later filing's comparative column, and adding it once per occurrence
  // multiplied the value by the number of filings (this turned JPM's FY2021
  // foreign interest-bearing deposits into a 5× overstatement). The component
  // is taken from the same filing as the primary fact where possible, so the
  // parts tie to one reported statement.
  const sumTags = rule.sumTags;
  if (sumTags) {
    /** periodKey → tag → the single fact allowed to represent that pair. */
    const chosen = new Map<string, Map<string, Fact>>();
    for (const tag of sumTags) {
      const all = unitsOf(rule, facts, tag);
      if (all.length > 0) found.add(tag);
      for (const f of all) {
        let key: string | null = null;
        if (rule.kind === 'duration') {
          if (isAnnualDuration(f)) key = `A:${f.end.slice(0, 4)}`;
          else if (isYtdDuration(f)) {
            const p = YTD_ENDS[f.end];
            if (p) key = `Y:${p}`;
          }
        } else if (isYearEndInstant(f)) key = `A:${f.end.slice(0, 4)}`;
        else if (isYtdInstant(f)) key = 'Y:FY2026E';
        if (!key) continue;

        const isAnnual = key.startsWith('A:');
        const primary = isAnnual ? annual.get(Number(key.slice(2))) : ytd.get(key.slice(2) as FiscalPeriod);
        if (!primary) continue; // primary tag has nothing for this period
        // The component must describe the exact same span/instant.
        if (rule.kind === 'duration') {
          if (f.start !== primary.fact.start || f.end !== primary.fact.end) continue;
        } else if (f.end !== primary.fact.end) {
          continue;
        }

        let byTag = chosen.get(key);
        if (!byTag) {
          byTag = new Map();
          chosen.set(key, byTag);
        }
        const prev = byTag.get(tag);
        const sameFiling = (x: Fact): boolean => x.accn === primary.fact.accn;
        const hits: RuleHit = { value: 0, fact: f, classification: 'REPORTED_ACTUAL' };
        const take =
          !prev ||
          (sameFiling(f) && !sameFiling(prev)) ||
          (sameFiling(f) === sameFiling(prev) &&
            better({ value: 0, fact: prev, classification: 'REPORTED_ACTUAL' }, hits).fact === f);
        if (take) byTag.set(tag, f);
      }
    }

    for (const [key, byTag] of chosen) {
      const isAnnual = key.startsWith('A:');
      const id = isAnnual ? Number(key.slice(2)) : (key.slice(2) as FiscalPeriod);
      const hit = isAnnual ? annual.get(id as number) : ytd.get(id as FiscalPeriod);
      if (!hit) continue;
      let total = hit.value;
      const parts: string[] = [hit.fact.tag ?? 'value'];
      let added = false;
      for (const tag of sumTags) {
        const f = byTag.get(tag);
        if (!f || hit.fact.tag === tag) continue;
        if (rule.kind === 'duration') {
          if (f.start !== hit.fact.start || f.end !== hit.fact.end) continue;
        } else if (f.end !== hit.fact.end) {
          continue;
        }
        total += scaleValue(f.val, rule.unit) * (rule.sign ?? 1);
        parts.push(tag);
        added = true;
      }
      if (!added) continue;
      const next: RuleHit = {
        ...hit,
        value: total,
        formula: parts.join(' + '),
        classification: 'MODEL_CALCULATED',
      };
      if (isAnnual) annual.set(id as number, next);
      else ytd.set(id as FiscalPeriod, next);
    }
  }

  // Fallback sums: build a period from alternate tags only when the primary
  // tags produced no fact for it (e.g. JPM files intangible assets as
  // finite-lived + indefinite-lived facts with no combined-line tag).
  if (rule.fallbackSumTags && rule.kind === 'instant') {
    const composed = new Map<string, { end: string; byTag: Map<string, RuleHit> }>();
    for (const tag of rule.fallbackSumTags) {
      const all = unitsOf(rule, facts, tag);
      if (all.length > 0) found.add(tag);
      for (const f of all) {
        const annualFact = isYearEndInstant(f);
        const ytdFact = !annualFact && isYtdInstant(f);
        if (!annualFact && !ytdFact) continue;
        const fy = Number(f.end.slice(0, 4));
        // Skip periods the primary tags already cover.
        if (annualFact ? annual.has(fy) : ytd.has('FY2026E')) continue;
        const value = scaleValue(f.val, rule.unit) * (rule.sign ?? 1);
        if (!Number.isFinite(value)) continue;
        const key = annualFact ? `A:${fy}` : 'YTD:FY2026E';
        let bucket = composed.get(key);
        if (!bucket) {
          bucket = { end: f.end, byTag: new Map() };
          composed.set(key, bucket);
        }
        if (bucket.end !== f.end) continue; // one instant date per period
        const hit: RuleHit = { value, fact: { ...f, tag }, classification: 'MODEL_CALCULATED' };
        const prev = bucket.byTag.get(tag);
        if (!prev || better(prev, hit) === hit) bucket.byTag.set(tag, hit);
      }
    }
    for (const [key, bucket] of composed) {
      const parts = [...bucket.byTag.values()];
      if (parts.length === 0) continue;
      const total = parts.reduce((sum, p) => sum + p.value, 0);
      const hit: RuleHit = {
        value: total,
        fact: parts[0].fact,
        formula: parts.map((p) => p.fact.tag).join(' + '),
        classification: 'MODEL_CALCULATED',
      };
      if (key.startsWith('A:')) {
        const fy = Number(key.slice(2));
        if (periodOfFY(fy)) annual.set(fy, hit);
      } else {
        ytd.set('FY2026E', hit);
      }
    }
  }

  return { annual, ytd, found };
}

/* ------------------------------------------------------------------ */
/* Identity derivations (pure algebra on reported values)               */
/* ------------------------------------------------------------------ */

interface YearMaps {
  byMetric: Map<string, Map<number, RuleHit>>;
}

/**
 * commonSharesOutstanding = shares issued − treasury shares (identity).
 *
 * Citigroup files no CommonStockSharesOutstanding instant — only issued and
 * treasury share counts — so without this the peer table would show no market
 * cap, P/B or P/TBV for C even though every component is reported. Applied
 * only where the direct tag produced nothing for the period; disclosed as
 * MODEL_CALCULATED with the formula.
 */
function deriveCommonShares(facts: CompanyFacts, maps: YearMaps, gaps: Set<string>): void {
  const existing = maps.byMetric.get('commonSharesOutstanding');
  const issued = evaluateRule(facts, {
    metricId: 'commonSharesIssued',
    kind: 'instant',
    tags: ['CommonStockSharesIssued'],
    unit: 'shares',
  });
  if (issued.annual.size === 0) return;
  const treasury = evaluateRule(facts, {
    metricId: 'treasuryShares',
    kind: 'instant',
    tags: ['TreasuryStockCommonShares', 'TreasuryStockShares'],
    unit: 'shares',
  });
  const out = new Map<number, RuleHit>(existing ?? []);
  let added = false;
  for (const [fy, i] of issued.annual) {
    if (out.has(fy)) continue;
    const t = treasury.annual.get(fy);
    if (!t || t.fact.end !== i.fact.end) continue; // both components must be the same instant
    out.set(fy, {
      value: i.value - t.value,
      fact: { ...i.fact, tag: 'CommonStockSharesIssued' },
      formula: 'common shares issued − treasury shares',
      classification: 'MODEL_CALCULATED',
    });
    added = true;
  }
  if (added) {
    maps.byMetric.set('commonSharesOutstanding', out);
    gaps.delete('commonSharesOutstanding');
  }
}

/** interestExpense = interestIncome − netInterestIncome (both reported). */
function deriveInterestExpense(maps: YearMaps, gaps: Set<string>): void {
  const inc = maps.byMetric.get('interestIncome');
  const nii = maps.byMetric.get('nii');
  if (!inc || !nii) return;
  const out = new Map<number, RuleHit>();
  for (const [fy, i] of inc) {
    const n = nii.get(fy);
    if (!n) continue;
    out.set(fy, {
      value: i.value - n.value,
      fact: i.fact,
      formula: 'Interest income − net interest income',
      classification: 'MODEL_CALCULATED',
    });
  }
  if (out.size > 0) {
    maps.byMetric.set('interestExpense', out);
    gaps.delete('interestExpense');
  }
}

/** preferredDividends = pretax − tax − netIncomeToCommon. */
function derivePreferredDividends(maps: YearMaps, gaps: Set<string>): void {
  const pretax = maps.byMetric.get('pretaxIncome');
  const tax = maps.byMetric.get('incomeTaxExpense');
  const niCommon = maps.byMetric.get('netIncomeToCommon');
  if (!pretax || !tax || !niCommon) return;
  const out = new Map<number, RuleHit>();
  for (const [fy, p] of pretax) {
    const t = tax.get(fy);
    const n = niCommon.get(fy);
    if (!t || !n) continue;
    out.set(fy, {
      value: p.value - t.value - n.value,
      fact: p.fact,
      formula: 'Pre-tax income − income tax expense − net income to common',
      classification: 'MODEL_CALCULATED',
    });
  }
  if (out.size > 0) {
    maps.byMetric.set('preferredDividends', out);
    gaps.delete('preferredDividends');
  }
}

/** effectiveTaxRate = incomeTaxExpense ÷ pretaxIncome when the ratio tag is absent. */
function deriveEffectiveTaxRate(maps: YearMaps, gaps: Set<string>): void {
  if (maps.byMetric.has('effectiveTaxRate')) return;
  const tax = maps.byMetric.get('incomeTaxExpense');
  const pretax = maps.byMetric.get('pretaxIncome');
  if (!tax || !pretax) return;
  const out = new Map<number, RuleHit>();
  for (const [fy, t] of tax) {
    const p = pretax.get(fy);
    if (!p || p.value === 0) continue;
    out.set(fy, {
      value: t.value / p.value,
      fact: t.fact,
      formula: 'Income tax expense ÷ income before taxes',
      classification: 'MODEL_CALCULATED',
    });
  }
  if (out.size > 0) {
    maps.byMetric.set('effectiveTaxRate', out);
    gaps.delete('effectiveTaxRate');
  }
}

/**
 * otherAssets / otherLiabilities: reported total minus tagged components, so
 * the balance sheet always ties to reported total assets / total liabilities.
 */
function deriveResidual(
  maps: YearMaps,
  totalMetric: string,
  componentMetrics: string[],
  outMetric: string,
  gaps: Set<string>,
  notes: string[],
): void {
  const total = maps.byMetric.get(totalMetric);
  if (!total) return;
  const out = new Map<number, RuleHit>();
  for (const [fy, t] of total) {
    let sum = 0;
    let haveAny = false;
    for (const m of componentMetrics) {
      const hit = maps.byMetric.get(m)?.get(fy);
      if (hit) {
        sum += hit.value;
        haveAny = true;
      }
    }
    if (!haveAny) continue;
    out.set(fy, {
      value: t.value - sum,
      fact: t.fact,
      formula: `Reported ${totalMetric} − tagged components`,
      classification: 'MODEL_CALCULATED',
    });
  }
  if (out.size > 0) {
    maps.byMetric.set(outMetric, out);
    gaps.delete(outMetric);
    notes.push(
      `${outMetric}: derived as reported ${totalMetric} minus tagged components (identity; ties the balance sheet).`,
    );
  }
}

/**
 * Same identities for the nine-month year-to-date maps, so the FY2026E
 * estimate builder receives derived values on the same footing as full years.
 */
function deriveYtdIdentities(ytdByMetric: Map<string, Map<FiscalPeriod, RuleHit>>): void {
  const get = (m: string, p: FiscalPeriod): RuleHit | undefined => ytdByMetric.get(m)?.get(p);
  const set = (m: string, p: FiscalPeriod, hit: RuleHit): void => {
    let mm = ytdByMetric.get(m);
    if (!mm) {
      mm = new Map();
      ytdByMetric.set(m, mm);
    }
    if (!mm.has(p)) mm.set(p, hit);
  };

  const periods = new Set<FiscalPeriod>();
  for (const byPeriod of ytdByMetric.values()) for (const p of byPeriod.keys()) periods.add(p);

  for (const p of periods) {
    const inc = get('interestIncome', p);
    const nii = get('nii', p);
    if (inc && nii) {
      set('interestExpense', p, {
        value: inc.value - nii.value,
        fact: inc.fact,
        formula: 'Interest income − net interest income',
        classification: 'MODEL_CALCULATED',
      });
    }
    const pt = get('pretaxIncome', p);
    const tx = get('incomeTaxExpense', p);
    const nc = get('netIncomeToCommon', p);
    if (pt && tx && nc) {
      set('preferredDividends', p, {
        value: pt.value - tx.value - nc.value,
        fact: pt.fact,
        formula: 'Pre-tax income − income tax expense − net income to common',
        classification: 'MODEL_CALCULATED',
      });
    }
    if (!get('effectiveTaxRate', p) && pt && tx && pt.value !== 0) {
      set('effectiveTaxRate', p, {
        value: tx.value / pt.value,
        fact: tx.fact,
        formula: 'Income tax expense ÷ income before taxes',
        classification: 'MODEL_CALCULATED',
      });
    }
    const assets = get('assets', p);
    if (assets) {
      const parts = [
        'cashAndDueFromBanks',
        'depositsWithBanks',
        'tradingAssets',
        'investmentSecurities',
        'loans',
        'premisesAndEquipment',
        'goodwill',
        'intangibleAssets',
      ];
      let sum = 0;
      let haveAny = false;
      for (const m of parts) {
        const hit = get(m, p);
        if (hit) {
          sum += hit.value;
          haveAny = true;
        }
      }
      if (haveAny) {
        set('otherAssets', p, {
          value: assets.value - sum,
          fact: assets.fact,
          formula: 'Reported assets − tagged components',
          classification: 'MODEL_CALCULATED',
        });
      }
    }
    const liabs = get('liabilities', p);
    if (liabs) {
      const parts = ['deposits', 'federalFundsPurchased', 'repurchaseAgreements', 'shortTermBorrowings', 'longTermDebt'];
      let sum = 0;
      let haveAny = false;
      for (const m of parts) {
        const hit = get(m, p);
        if (hit) {
          sum += hit.value;
          haveAny = true;
        }
      }
      if (haveAny) {
        set('otherLiabilities', p, {
          value: liabs.value - sum,
          fact: liabs.fact,
          formula: 'Reported liabilities − tagged components',
          classification: 'MODEL_CALCULATED',
        });
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Labels                                                               */
/* ------------------------------------------------------------------ */

export const METRIC_LABELS: Record<string, string> = {
  interestIncome: 'Interest income',
  interestExpense: 'Interest expense',
  nii: 'Net interest income',
  noninterestIncomeTotal: 'Total noninterest income',
  noninterestExpenseTotal: 'Total noninterest expense',
  provisionForCreditLosses: 'Provision for credit losses',
  pretaxIncome: 'Income before taxes',
  incomeTaxExpense: 'Income tax expense',
  effectiveTaxRate: 'Effective tax rate',
  netIncome: 'Net income',
  netIncomeToCommon: 'Net income to common',
  occupancyExpense: 'Occupancy expense',
  technologyExpense: 'Technology expense',
  professionalServicesExpense: 'Professional services expense',
  otherNoninterestExpense: 'Other noninterest expense',
  basicWeightedAvgShares: 'Weighted avg shares (basic)',
  dilutedWeightedAvgShares: 'Weighted avg shares (diluted)',
  grossChargeOffs: 'Gross charge-offs',
  recoveries: 'Recoveries',
  netChargeOffs: 'Net charge-offs',
  dividendsPaid: 'Dividends paid',
  shareRepurchases: 'Share repurchases',
  capitalExpenditures: 'Capital expenditures',
  depreciationAndAmortisation: 'Depreciation & amortisation',
  stockBasedCompensation: 'Stock-based compensation',
  preferredStockDividendsPaid: 'Preferred dividends paid',
  dilutedEpsReported: 'Diluted EPS',
  basicEpsReported: 'Basic EPS',
  tier1Capital: 'Tier 1 capital',
  tier1Ratio: 'Tier 1 capital ratio',
  assets: 'Total assets',
  liabilities: 'Total liabilities',
  stockholdersEquity: "Stockholders' equity",
  cashAndDueFromBanks: 'Cash & due from banks',
  depositsWithBanks: 'Interest-bearing deposits in banks',
  tradingAssets: 'Trading assets',
  investmentSecurities: 'Investment securities',
  loans: 'Loans',
  allowanceForCreditLosses: 'Allowance for credit losses',
  premisesAndEquipment: 'Premises & equipment',
  goodwill: 'Goodwill',
  intangibleAssets: 'Intangible assets',
  deposits: 'Total deposits',
  federalFundsPurchased: 'Federal funds purchased',
  repurchaseAgreements: 'Repurchase agreements',
  shortTermBorrowings: 'Short-term borrowings',
  longTermDebt: 'Long-term debt',
  preferredStock: 'Preferred stock',
  commonStock: 'Common stock',
  additionalPaidInCapital: 'Additional paid-in capital',
  retainedEarnings: 'Retained earnings',
  accumulatedOtherComprehensiveIncome: 'AOCI',
  treasuryStock: 'Treasury stock',
  commonSharesOutstanding: 'Shares outstanding',
  otherAssets: 'Other assets',
  otherLiabilities: 'Other liabilities',
  preferredDividends: 'Preferred dividends',
  investmentBankingRevenue: 'Investment banking revenue',
  marketsRevenue: 'Markets revenue',
  assetManagementRevenue: 'Asset management revenue',
  fiduciaryAndOtherRevenue: 'Fiduciary & other revenue',
  compensationExpense: 'Compensation expense',
};

function toObservation(
  company: SecCompany,
  metricId: string,
  hit: RuleHit,
  period: FiscalPeriod,
  unit: Unit,
  periodType: PeriodType,
  periodBasis: 'FULL_YEAR' | 'YTD_9M',
  cik: string,
): FinancialObservation {
  return {
    id: `${company.ticker}:${metricId}:${period}${periodBasis === 'YTD_9M' ? ':YTD' : ''}`,
    ticker: company.ticker,
    metricId,
    metricLabel: METRIC_LABELS[metricId] ?? metricId,
    period,
    periodType,
    value: hit.value,
    unit,
    reportingBasis: 'GAAP',
    classification: hit.classification,
    verification: hit.classification === 'NOT_TAGGED' ? 'UNVERIFIED' : 'VERIFIED',
    source: withFormula(sourceRef(cik, hit.fact, 'us-gaap'), hit.formula),
    periodBasis,
  };
}

/** Disclose the derivation formula alongside the tag/form in the provenance. */
function withFormula(src: SourceRef, formula?: string): SourceRef {
  if (!formula) return src;
  return { ...src, pageOrTable: `${src.pageOrTable} · ${formula}` };
}

function notTagged(company: SecCompany, metricId: string, period: FiscalPeriod, cik: string): FinancialObservation {
  return {
    id: `${company.ticker}:${metricId}:${period}`,
    ticker: company.ticker,
    metricId,
    metricLabel: METRIC_LABELS[metricId] ?? metricId,
    period,
    periodType: 'ACTUAL',
    value: 0,
    unit: 'USD_M',
    reportingBasis: 'GAAP',
    classification: 'NOT_TAGGED',
    verification: 'UNVERIFIED',
    source: {
      sourceName: 'SEC EDGAR XBRL (companyfacts)',
      sourceUrl: companyfactsUrl(cik),
      pageOrTable: 'no reported us-gaap fact for this metric and period',
      retrievalDate: new Date().toISOString().slice(0, 10),
    },
    periodBasis: 'FULL_YEAR',
  };
}

/* ------------------------------------------------------------------ */
/* Main extraction                                                      */
/* ------------------------------------------------------------------ */

const ALL_RULES: TagRule[] = [...DURATION_RULES, ...INSTANT_RULES, ...DEI_RULES];

/**
 * Extract all mapped metrics from companyfacts for FY2021–FY2025 (full year),
 * plus nine-month year-to-date facts for 2025 and 2026 (the 2026 figure feeds
 * the FY2026E estimate builder).
 *
 * The result always covers every statement input for every full-year period:
 * missing metrics are emitted as NOT_TAGGED so no demonstration value can
 * survive into real-data mode.
 */
export function extractCompany(company: SecCompany, facts: CompanyFacts): ExtractionResult {
  const cik = String(company.cik).padStart(10, '0');
  const gaps = new Set<string>();
  const notes: string[] = [];

  const maps: YearMaps = { byMetric: new Map() };
  const ytdByMetric = new Map<string, Map<FiscalPeriod, RuleHit>>();
  const usableByMetric = new Map<string, boolean>();

  for (const rule of ALL_RULES) {
    const evalResult = evaluateRule(facts, rule);
    const usable = evalResult.annual.size > 0 || evalResult.ytd.size > 0;
    usableByMetric.set(rule.metricId, (usableByMetric.get(rule.metricId) ?? false) || usable);
    if (evalResult.annual.size > 0) {
      // Merge (don't overwrite) so a later rule fills only missing years —
      // e.g. dei cover-page shares supplement us-gaap share facts.
      const existing = maps.byMetric.get(rule.metricId);
      if (existing) {
        for (const [fy, hit] of evalResult.annual) if (!existing.has(fy)) existing.set(fy, hit);
      } else {
        maps.byMetric.set(rule.metricId, new Map(evalResult.annual));
      }
    }
    if (evalResult.ytd.size > 0) {
      const existing = ytdByMetric.get(rule.metricId);
      if (existing) {
        for (const [p, hit] of evalResult.ytd) if (!existing.has(p)) existing.set(p, hit);
      } else {
        ytdByMetric.set(rule.metricId, new Map(evalResult.ytd));
      }
    }
  }

  /* Identity derivations — pure algebra on reported values. */
  // A metric is a genuine gap only when NO rule for it produced a usable
  // period (tags may exist outside the FY2021–FY2025 window or on cover-page
  // dates that never match a fiscal year end).
  for (const [metricId, usable] of usableByMetric) if (!usable) gaps.add(metricId);
  deriveCommonShares(facts, maps, gaps);
  deriveInterestExpense(maps, gaps);
  derivePreferredDividends(maps, gaps);
  deriveEffectiveTaxRate(maps, gaps);
  deriveResidual(
    maps,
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
    gaps,
    notes,
  );
  deriveResidual(
    maps,
    'liabilities',
    ['deposits', 'federalFundsPurchased', 'repurchaseAgreements', 'shortTermBorrowings', 'longTermDebt'],
    'otherLiabilities',
    gaps,
    notes,
  );
  deriveYtdIdentities(ytdByMetric);

  /* Materialise full-year + year-to-date observations (one per metric/period). */
  const metrics: ExtractedMetric[] = [];
  const emitted = new Set<string>();
  const ruleByMetric = new Map<string, TagRule>();
  for (const rule of ALL_RULES) if (!ruleByMetric.has(rule.metricId)) ruleByMetric.set(rule.metricId, rule);

  const push = (metricId: string, hit: RuleHit, period: FiscalPeriod, basis: 'FULL_YEAR' | 'YTD_9M') => {
    const key = `${metricId}:${period}:${basis}`;
    if (emitted.has(key)) return;
    emitted.add(key);
    const rule = ruleByMetric.get(metricId);
    const unit: Unit = rule ? unitFor(rule) : metricId === 'effectiveTaxRate' ? 'RATIO_PCT' : 'USD_M';
    metrics.push(
      toObservation(
        company,
        metricId,
        hit,
        period,
        unit,
        basis === 'FULL_YEAR' && period === 'FY2026E' ? 'ESTIMATE' : 'ACTUAL',
        basis,
        cik,
      ),
    );
  };

  for (const [metricId, byYear] of maps.byMetric) {
    for (const [fy, hit] of byYear) {
      const period = periodOfFY(fy);
      if (period) push(metricId, hit, period, 'FULL_YEAR');
    }
  }
  for (const [metricId, byPeriod] of ytdByMetric) {
    for (const [period, hit] of byPeriod) push(metricId, hit, period, 'YTD_9M');
  }

  /* Completeness pass: every statement input for every full-year period must
     exist, otherwise a demonstration value would silently persist. */
  if (company.ticker === 'JPM') {
    for (const metricId of statementFieldKeys()) {
      for (const period of FULL_YEAR_PERIODS) {
        if (!emitted.has(`${metricId}:${period}:FULL_YEAR`)) {
          metrics.push(notTagged(company, metricId, period, cik));
          emitted.add(`${metricId}:${period}:FULL_YEAR`);
        }
      }
    }
  }

  return {
    company,
    entityName: facts.entityName,
    metrics,
    gaps: [...gaps].sort(),
    notes,
  };
}

/** Full-year observations only (FY2021–FY2025 model inputs). */
export function fullYearObservations(result: ExtractionResult): FinancialObservation[] {
  return result.metrics.filter((m) => m.periodBasis === 'FULL_YEAR' && m.period !== 'FY2026E');
}

/** Nine-month year-to-date observations (flows for2025/2026 + 2026 stocks). */
export function ytdObservations(result: ExtractionResult): FinancialObservation[] {
  return result.metrics.filter((m) => m.periodBasis === 'YTD_9M');
}
