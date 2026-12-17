/**
 * Real-data honesty tests: the SEC extraction pipeline (tag rules with
 * fallback composition, NOT_TAGGED completeness, FY2026E estimate builder),
 * peer metric derivation, classification-aware derived ratios, and the
 * bundled snapshot that ships with the build.
 *
 * These tests exist so no demonstration value, double-counted balance-sheet
 * line or zero-denominator ratio can ever reappear in real-data mode.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { extractCompany, type CompanyFacts, type Fact } from '../data/real/extract';
import { buildEstimateObservations } from '../data/real/estimate';
import { peerMetricsFromFacts, SNAPSHOT_SCHEMA, type SecPrice } from '../data/real/snapshot';
import { SUBJECT_SEC, type SecCompany } from '../data/real/companies';
import { DEMO_DATASET } from '../data/demo/demoData';
import { derivePeriod, type PeriodInputs } from '../engine/forecasting';
import { inputOrNull, hasInputs } from '../engine/dataset';
import type { DataClassification, FinancialObservation } from '../types';

/* ------------------------------------------------------------------ */
/* Fixture helpers                                                     */
/* ------------------------------------------------------------------ */

const OTHER: SecCompany = { ticker: 'TST', cik: '0000999999', name: 'TEST BANCORP', displayName: 'Test Bancorp' };

const base = (f: Partial<Fact> & { end: string; val: number }): Fact => ({
  accn: '0000999999-25-000001',
  fy: Number(f.end.slice(0, 4)),
  fp: 'FY',
  form: '10-K',
  filed: `${f.end.slice(0, 4)}-02-15`,
  ...f,
});

/** Annual (full-year) USD duration fact. */
const dur = (tag: string, year: number, val: number): Fact =>
  base({ tag, start: `${year}-01-01`, end: `${year}-12-31`, val, form: '10-K' });

/** Nine-month year-to-date USD duration fact. */
const ytd = (tag: string, year: number, end: string, val: number): Fact =>
  base({ tag, start: `${year}-01-01`, end, val, form: '10-Q' });

/** Year-end USD instant fact (no start). */
const inst = (tag: string, end: string, val: number): Fact => base({ tag, end, val });

/** Mid-year (nine-month) instant fact. */
const instYtd = (tag: string, end: string, val: number): Fact => base({ tag, end, val, form: '10-Q' });

function factsOf(entries: Fact[]): CompanyFacts {
  const byTag = new Map<string, Fact[]>();
  for (const f of entries) {
    const t = f.tag as string;
    const list = byTag.get(t) ?? [];
    list.push(f);
    byTag.set(t, list);
  }
  return {
    cik: Number(OTHER.cik),
    entityName: OTHER.name,
    facts: {
      'us-gaap': Object.fromEntries([...byTag].map(([tag, list]) => [tag, { units: { USD: list } }])),
    },
  };
}

const metric = (obs: FinancialObservation[], metricId: string, period: string): FinancialObservation | undefined =>
  obs.find((o) => o.metricId === metricId && o.period === period);

/** Complete zero-filled input set (structure only — values are set per test). */
const blankInputs = (): PeriodInputs => ({ ...DEMO_DATASET.byPeriod.get('FY2025')!.inputs });

/* ------------------------------------------------------------------ */
/* Tag rules: fallback composition, no double counting                 */
/* ------------------------------------------------------------------ */

describe('extractor — intangible assets rule', () => {
  it('composes finite + indefinite facts when the filer tags no combined line', () => {
    const facts = factsOf([
      inst('FiniteLivedIntangibleAssetsNet', '2025-12-31', 1_300_000_000),
      inst('IndefiniteLivedIntangibleAssetsExcludingGoodwill', '2025-12-31', 1_300_000_000),
    ]);
    const r = extractCompany(OTHER, facts);
    const hit = metric(r.metrics, 'intangibleAssets', 'FY2025');
    expect(hit).toBeDefined();
    expect(hit!.value).toBe(2600); // USD millions = 1.3B + 1.3B
    expect(hit!.classification).toBe('MODEL_CALCULATED');
    expect(hit!.source?.pageOrTable).toContain('FiniteLivedIntangibleAssetsNet');
  });

  it('prefers the combined line and never double counts when both exist', () => {
    const facts = factsOf([
      inst('IntangibleAssetsNetExcludingGoodwill', '2025-12-31', 2_560_000_000),
      inst('FiniteLivedIntangibleAssetsNet', '2025-12-31', 1_300_000_000),
      inst('IndefiniteLivedIntangibleAssetsExcludingGoodwill', '2025-12-31', 1_300_000_000),
    ]);
    const r = extractCompany(OTHER, facts);
    const hit = metric(r.metrics, 'intangibleAssets', 'FY2025');
    expect(hit!.value).toBe(2560);
    expect(hit!.classification).toBe('REPORTED_ACTUAL');
  });

  it('does not fabricate an intangibles observation when the filer tags none', () => {
    // Peer filers get only what they actually filed: a missing metric yields
    // no observation at all (the peer table then renders an em dash).
    const facts = factsOf([inst('Assets', '2025-12-31', 100_000_000_000)]);
    const r = extractCompany(OTHER, facts);
    expect(metric(r.metrics, 'intangibleAssets', 'FY2025')).toBeUndefined();
  });
});

describe('extractor — deposit split rules', () => {
  it('sums domestic + foreign interest-bearing deposit components', () => {
    const facts = factsOf([
      inst('InterestBearingDepositLiabilitiesDomestic', '2025-12-31', 1_900_000_000_000),
      inst('InterestBearingDepositLiabilitiesForeign', '2025-12-31', 38_921_000_000),
      inst('Deposits', '2025-12-31', 1_938_921_000_000),
    ]);
    const r = extractCompany(OTHER, facts);
    const ib = metric(r.metrics, 'interestBearingDeposits', 'FY2025');
    expect(ib!.value).toBe(1_938_921);
    expect(ib!.classification).toBe('MODEL_CALCULATED');
  });

  it('reports a domestic-only split as reported, without inventing the foreign leg', () => {
    const facts = factsOf([inst('InterestBearingDepositLiabilitiesDomestic', '2025-12-31', 500_000_000_000)]);
    const r = extractCompany(OTHER, facts);
    const ib = metric(r.metrics, 'interestBearingDeposits', 'FY2025');
    expect(ib!.value).toBe(500_000);
    expect(ib!.classification).toBe('REPORTED_ACTUAL');
  });
});

/* ------------------------------------------------------------------ */
/* Completeness pass: no demonstration value can survive               */
/* ------------------------------------------------------------------ */

describe('extractor — NOT_TAGGED completeness (subject company)', () => {
  it('emits a NOT_TAGGED placeholder for every statement input and full-year period', () => {
    // Sparse filing: only assets and net income exist.
    const facts = factsOf([
      inst('Assets', '2025-12-31', 4_424_900_000_000),
      dur('NetIncomeLoss', 2025, 57_048_000_000),
    ]);
    const r = extractCompany(SUBJECT_SEC, facts);

    for (const period of ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025']) {
      const cet1 = metric(r.metrics, 'cet1Capital', period);
      expect(cet1, `cet1Capital ${period}`).toBeDefined();
      expect(cet1!.classification).toBe('NOT_TAGGED');
      expect(cet1!.value).toBe(0);

      const loans = metric(r.metrics, 'loans', period);
      expect(loans, `loans ${period}`).toBeDefined();
      expect(loans!.classification).toBe('NOT_TAGGED');
    }

    // Tagged metrics keep their reported values alongside the placeholders.
    const ni = metric(r.metrics, 'netIncome', 'FY2025');
    expect(ni!.classification).toBe('REPORTED_ACTUAL');
    expect(ni!.value).toBe(57_048);
    const assets = metric(r.metrics, 'assets', 'FY2025');
    expect(assets!.classification).toBe('REPORTED_ACTUAL');
    expect(assets!.value).toBe(4_424_900);
  });
});

/* ------------------------------------------------------------------ */
/* FY2026E estimate builder                                            */
/* ------------------------------------------------------------------ */

describe('FY2026E estimate builder', () => {
  const facts = factsOf([
    dur('NetIncomeLoss', 2025, 57_048_000_000),
    ytd('NetIncomeLoss', 2025, '2025-09-30', 40_000_000_000),
    ytd('NetIncomeLoss', 2026, '2026-09-30', 45_000_000_000),
    inst('Assets', '2025-12-31', 4_424_900_000_000),
    instYtd('Assets', '2026-09-30', 5_091_545_000_000),
  ]);

  it('builds flows as 9M actual + modelled Q4 and carries stock balances', () => {
    const r = extractCompany(SUBJECT_SEC, facts);
    const obs = buildEstimateObservations(r);

    // Q4 modelled as prior-year Q4 scaled by YTD growth:
    // (57,048 − 40,000) × (45,000 ÷ 40,000) = 19,179 → 45,000 + 19,179
    const ni = obs.find((o) => o.metricId === 'netIncome' && o.period === 'FY2026E');
    expect(ni).toBeDefined();
    expect(ni!.value).toBeCloseTo(64_179, 3);
    expect(ni!.classification).toBe('MODEL_CALCULATED');
    expect(ni!.source?.pageOrTable).toContain('9M 2026 actual + Q4 modelled');
    expect(ni!.periodType).toBe('ESTIMATE');

    // Stock: reported 30-Sep-2026 balance carried to fiscal year end.
    const assets = obs.find((o) => o.metricId === 'assets' && o.period === 'FY2026E');
    expect(assets!.value).toBe(5_091_545);
    expect(assets!.classification).toBe('MODEL_CALCULATED');
    expect(assets!.source?.pageOrTable).toContain('30-Sep-2026');
  });

  it('never publishes an estimate for a metric with no nine-month fact as reported', () => {
    const r = extractCompany(SUBJECT_SEC, facts);
    const obs = buildEstimateObservations(r);
    const cet1 = obs.find((o) => o.metricId === 'cet1Capital' && o.period === 'FY2026E');
    expect(cet1).toBeDefined();
    expect(cet1!.classification).toBe('NOT_TAGGED');
    expect(cet1!.value).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/* Peer metrics: tangible equity needs BOTH components                  */
/* ------------------------------------------------------------------ */

describe('peerMetricsFromFacts — tangible equity honesty', () => {
  const price: SecPrice = {
    ticker: 'TST',
    price: 100,
    asOf: '2026-12-16',
    sourceName: 'test quote',
    sourceUrl: 'https://example.test/quote',
  };

  const equityFacts = [
    dur('NetIncomeLoss', 2025, 30_000_000_000),
    dur('NetIncomeLossAvailableToCommonStockholdersBasic', 2025, 29_000_000_000),
    inst('StockholdersEquity', '2025-12-31', 300_000_000_000),
    inst('StockholdersEquity', '2024-12-31', 270_000_000_000),
    inst('CommonStockSharesOutstanding', '2025-12-31', 1_000_000_000),
  ];

  it('omits P/TBV and ROTCE when goodwill or intangibles are missing', () => {
    const r = extractCompany(OTHER, factsOf(equityFacts));
    const m = peerMetricsFromFacts(r, price);
    expect(m.netIncome).toBe(30_000);
    expect(m.pb).toBeDefined();
    expect(m.ptbv).toBeUndefined();
    expect(m.rotce).toBeUndefined();
  });

  it('computes P/TBV and ROTCE when both components are tagged', () => {
    const r = extractCompany(
      OTHER,
      factsOf([
        ...equityFacts,
        inst('Goodwill', '2025-12-31', 40_000_000_000),
        inst('Goodwill', '2024-12-31', 38_000_000_000),
        inst('IntangibleAssetsNetExcludingGoodwill', '2025-12-31', 5_000_000_000),
        inst('IntangibleAssetsNetExcludingGoodwill', '2024-12-31', 5_000_000_000),
      ]),
    );
    const m = peerMetricsFromFacts(r, price);
    expect(m.ptbv).toBeCloseTo(100 / ((300_000 - 45_000) / 1_000), 6);
    expect(m.rotce).toBeDefined();
  });
});

/* ------------------------------------------------------------------ */
/* Classification-aware derived ratios                                 */
/* ------------------------------------------------------------------ */

describe('derivePeriod — NOT_TAGGED inputs never become ratios', () => {
  it('nulls regulatory and credit ratios whose inputs are NOT_TAGGED', () => {
    const p = derivePeriod(
      {
        ...blankInputs(),
        cet1Capital: 0,
        riskWeightedAssets: 0,
        grossChargeOffs: 0,
        recoveries: 0,
        averageLoans: 0,
        nonperformingLoans: 0,
        averageInterestEarningAssets: 0,
        loans: 1_000_000,
        interestIncome: 50_000,
        interestExpense: 20_000,
      },
      undefined,
      {
        classifications: {
          cet1Capital: 'NOT_TAGGED',
          riskWeightedAssets: 'NOT_TAGGED',
          grossChargeOffs: 'NOT_TAGGED',
          recoveries: 'NOT_TAGGED',
          averageLoans: 'NOT_TAGGED',
          nonperformingLoans: 'NOT_TAGGED',
          averageInterestEarningAssets: 'NOT_TAGGED',
        } as Record<string, DataClassification>,
      },
    );
    expect(p.cet1Ratio).toBeNull();
    expect(p.ncoRate).toBeNull();
    expect(p.nplRatio).toBeNull();
    expect(p.netYield).toBeNull();
  });

  it('computes the same ratios when the inputs are reported', () => {
    const p = derivePeriod(
      {
        ...blankInputs(),
        cet1Capital: 200_000,
        riskWeightedAssets: 1_600_000,
        grossChargeOffs: 3_000,
        recoveries: 500,
        averageLoans: 900_000,
        nonperformingLoans: 20_000,
        loans: 1_000_000,
        averageInterestEarningAssets: 2_000_000,
        interestIncome: 50_000,
        interestExpense: 20_000,
      },
      undefined,
      { classifications: {} },
    );
    expect(p.cet1Ratio).toBeCloseTo(200_000 / 1_600_000, 6);
    expect(p.ncoRate).not.toBeNull();
    expect(p.nplRatio).toBeCloseTo(0.02, 6);
    expect(p.netYield).not.toBeNull();
  });

  it('nulls tangible common equity when intangibles are incomplete', () => {
    const p = derivePeriod(
      {
        ...blankInputs(),
        preferredStock: 0,
        commonStock: 0,
        additionalPaidInCapital: 0,
        retainedEarnings: 300_000,
        accumulatedOtherComprehensiveIncome: 0,
        treasuryStock: 0,
        goodwill: 0,
        intangibleAssets: 0,
        commonSharesOutstanding: 1_000,
      },
      undefined,
      { intangiblesComplete: false },
    );
    expect(p.balance.tangibleCommonEquity).toBeNull();
    expect(p.tbvps).toBeNull();
  });
});

describe('inputOrNull / hasInputs — NOT_TAGGED reads as unavailable', () => {
  it('returns null for NOT_TAGGED and the value otherwise', () => {
    const rp = {
      inputs: { ...blankInputs(), cet1Capital: 0, loans: 1_000 },
      classifications: { cet1Capital: 'NOT_TAGGED', loans: 'REPORTED_ACTUAL' } as Record<string, DataClassification>,
    };
    expect(inputOrNull(rp, 'cet1Capital')).toBeNull();
    expect(inputOrNull(rp, 'loans')).toBe(1_000);
    expect(hasInputs(rp, 'loans')).toBe(true);
    expect(hasInputs(rp, 'loans', 'cet1Capital')).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Bundled snapshot shipped with the build                             */
/* ------------------------------------------------------------------ */

describe('bundled SEC snapshot', () => {
  const snap = JSON.parse(
    readFileSync(new URL('../data/real/snapshot.bundled.json', import.meta.url), 'utf8'),
  ) as {
    schema: string;
    generatedAt: string;
    secRetrievedAt: string;
    priceRetrievedAt: string | null;
    observations: {
      metricId: string;
      period: string;
      value: number;
      classification: DataClassification;
      periodBasis?: string;
      source?: { sourceName: string };
    }[];
    peers: { ticker: string; metrics: Record<string, number> }[];
    prices: { ticker: string; price: number; sourceName: string }[];
    priceNote: string;
    gaps: Record<string, string[]>;
  };

  const obs = (metricId: string, period: string) =>
    snap.observations.find((o) => o.metricId === metricId && o.period === period);

  it('carries the expected schema and coverage', () => {
    expect(snap.schema).toBe(SNAPSHOT_SCHEMA);
    expect(snap.secRetrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(snap.observations.length).toBeGreaterThan(300);
    expect(snap.peers.map((p) => p.ticker).sort()).toEqual(['BAC', 'C', 'GS', 'MS', 'WFC']);
    expect(snap.prices.map((p) => p.ticker).sort()).toEqual(['BAC', 'C', 'GS', 'JPM', 'MS', 'WFC']);
    expect(snap.priceNote.toLowerCase()).toContain('delayed');
  });

  it('reports the JPMorgan anchors from the filings', () => {
    expect(obs('netIncome', 'FY2025')!.value).toBe(57_048);
    expect(obs('netIncome', 'FY2025')!.classification).toBe('REPORTED_ACTUAL');
    expect(obs('assets', 'FY2025')!.value).toBe(4_424_900);
    expect(obs('deposits', 'FY2025')!.value).toBe(2_559_320);
    expect(obs('loans', 'FY2025')!.value).toBe(1_408_905);
  });

  it('ties the deposit split to total deposits for every tagged year', () => {
    for (const period of ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025']) {
      const ib = obs('interestBearingDeposits', period);
      const nib = obs('noninterestBearingDeposits', period);
      const total = obs('deposits', period);
      if (!ib || !nib || !total || ib.classification === 'NOT_TAGGED') continue;
      expect(ib.value + nib.value, `deposit split ${period}`).toBeCloseTo(total.value, 3);
    }
  });

  it('never labels a metric the source does not expose as reported', () => {
    for (const id of ['cet1Capital', 'tier1Capital', 'riskWeightedAssets', 'liquidityCoverageRatio', 'averageLoans']) {
      const reported = snap.observations.filter((o) => o.metricId === id && o.classification === 'REPORTED_ACTUAL');
      expect(reported, `${id} must not be REPORTED`).toHaveLength(0);
    }
  });

  it('uses zero only as a NOT_TAGGED placeholder, never as a reported value', () => {
    for (const o of snap.observations) {
      if (o.value === 0) expect(o.classification, `${o.metricId} ${o.period}`).toBe('NOT_TAGGED');
      if (o.classification === 'NOT_TAGGED') expect(o.value, `${o.metricId} ${o.period}`).toBe(0);
    }
  });

  it('keeps full-year observations only (no year-to-date rows leak into periods)', () => {
    for (const o of snap.observations) expect(o.periodBasis ?? 'FULL_YEAR').toBe('FULL_YEAR');
  });

  it('records honest gaps per filer', () => {
    expect(snap.gaps.JPM).toBeDefined();
    expect(snap.gaps.JPM).toContain('tradingAssets');
    // Deposit splits are absent for some filers and must be disclosed.
    expect(snap.gaps.GS ?? []).toEqual(expect.arrayContaining(['interestBearingDeposits']));
  });
});
