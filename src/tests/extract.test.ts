/**
 * SEC companyfacts extractor regression tests.
 *
 * These cover the data-integrity bugs that silently corrupt real figures:
 *  - sumTags adding the same fact once per filing that repeats it
 *  - fact selection preferring a later filing's restated comparative over the
 *    period's own 10-K (which broke the deposit split's tie to Deposits)
 *  - fallback sum tags double-counting when the primary tag exists
 *  - filers (Citigroup) that file issued/treasury shares but no outstanding
 *    share count, leaving peer P/B and P/TBV blank
 *  - gap reporting that claimed coverage when a tag only existed outside the
 *    fiscal-year window
 */
import { describe, expect, it } from 'vitest';
import { extractCompany, type CompanyFacts, type Fact, type ExtractedMetric } from '../data/real/extract';
import { SEC_COMPANIES, SUBJECT_SEC } from '../data/real/companies';

const unitOf = (metricUnit: string): string => (metricUnit === 'shares' ? 'shares' : 'USD');

/** One XBRL fact; defaults describe the FY2025 10-K unless overridden. */
const f = (over: Partial<Fact> & { end: string; val: number }): Fact => ({
  accn: '0000019617-26-000001',
  fy: 2025,
  fp: 'FY',
  form: '10-K',
  filed: '2026-02-13',
  ...over,
});

/** Build a minimal companyfacts document from tag → facts. */
const factsOf = (tags: Record<string, { facts: Fact[]; unit?: string }>): CompanyFacts => ({
  cik: 19617,
  entityName: 'TEST FILER',
  facts: {
    'us-gaap': Object.fromEntries(
      Object.entries(tags).map(([tag, spec]) => [tag, { units: { [unitOf(spec.unit ?? 'USD')]: spec.facts } }]),
    ),
  },
});

const pick = (metrics: ExtractedMetric[], metricId: string, period = 'FY2025'): ExtractedMetric | undefined =>
  metrics.find((m) => m.metricId === metricId && m.period === period && m.periodBasis === 'FULL_YEAR');

describe('sumTags: one addition per tag, not per filing', () => {
  it('adds a comparative fact repeated in five filings exactly once', () => {
    // Domestic reported once; foreign reported identically in the FY2021–FY2025
    // 10-Ks (each later filing repeats the prior-year comparative). The old
    // code added it once per occurrence → 1,400 + 5 × 400 = 3,400.
    const domestic = f({ end: '2025-12-31', val: 1_400_000e6, fy: 2025 });
    const foreign = [2021, 2022, 2023, 2024, 2025].map((fy) =>
      f({ end: '2025-12-31', val: 400_000e6, fy, accn: `0000019617-${fy}-000001`, filed: `${fy + 1}-02-13` }),
    );
    const res = extractCompany(
      SUBJECT_SEC,
      factsOf({
        InterestBearingDepositLiabilitiesDomestic: { facts: [domestic] },
        InterestBearingDepositLiabilitiesForeign: { facts: foreign },
      }),
    );
    const m = pick(res.metrics, 'interestBearingDeposits');
    expect(m?.value).toBe(1_800_000); // 1,400,000 + 400,000 (USD m)
    expect(m?.classification).toBe('MODEL_CALCULATED');
    expect(m?.source?.pageOrTable).toContain('InterestBearingDepositLiabilitiesForeign');
  });
});

describe('fact selection: as originally reported for the period', () => {
  it('prefers the FY2021 10-K value over the FY2022 10-K restated comparative', () => {
    // JPM reclassified deposits between domestic/foreign in the FY2022 10-K;
    // both splits tie to reported Deposits, but only if all parts come from
    // one filing. The own-fiscal-year filing must win.
    const own = f({ end: '2021-12-31', val: 1_432_578e6, fy: 2021, accn: '0000019617-22-000272', filed: '2022-02-22' });
    const restated = f({ end: '2021-12-31', val: 1_359_932e6, fy: 2022, accn: '0000019617-23-000231', filed: '2023-02-21' });
    const foreign = f({ end: '2021-12-31', val: 364_617e6, fy: 2021, accn: '0000019617-22-000272', filed: '2022-02-22' });
    const res = extractCompany(
      SUBJECT_SEC,
      factsOf({
        InterestBearingDepositLiabilitiesDomestic: { facts: [restated, own] },
        InterestBearingDepositLiabilitiesForeign: { facts: [foreign] },
      }),
    );
    const m = pick(res.metrics, 'interestBearingDeposits', 'FY2021');
    expect(m?.value).toBe(1_797_195); // 1,432,578 + 364,617
    expect(m?.source?.sourceUrl).toContain('0000019617-22-000272');
  });
});

describe('fallbackSumTags', () => {
  it('sums the split tags only when the combined-line tag is absent', () => {
    const res = extractCompany(
      SUBJECT_SEC,
      factsOf({
        FiniteLivedIntangibleAssetsNet: { facts: [f({ end: '2022-12-31', val: 707e6, fy: 2022 })] },
        IndefiniteLivedIntangibleAssetsExcludingGoodwill: {
          facts: [f({ end: '2022-12-31', val: 517e6, fy: 2022 })],
        },
      }),
    );
    const m = pick(res.metrics, 'intangibleAssets', 'FY2022');
    expect(m?.value).toBe(1_224);
    expect(m?.classification).toBe('MODEL_CALCULATED');
    expect(m?.source?.pageOrTable).toContain('IndefiniteLivedIntangibleAssetsExcludingGoodwill');
  });

  it('uses the combined-line tag alone when it exists (no double count)', () => {
    const res = extractCompany(
      SUBJECT_SEC,
      factsOf({
        IntangibleAssetsNetExcludingGoodwill: { facts: [f({ end: '2023-12-31', val: 900e6, fy: 2023 })] },
        FiniteLivedIntangibleAssetsNet: { facts: [f({ end: '2023-12-31', val: 700e6, fy: 2023 })] },
        IndefiniteLivedIntangibleAssetsExcludingGoodwill: {
          facts: [f({ end: '2023-12-31', val: 500e6, fy: 2023 })],
        },
      }),
    );
    const m = pick(res.metrics, 'intangibleAssets', 'FY2023');
    expect(m?.value).toBe(900);
    expect(m?.classification).toBe('REPORTED_ACTUAL');
  });
});

describe('common shares identity', () => {
  it('derives outstanding = issued − treasury when no outstanding tag exists', () => {
    // Citigroup files only issued and treasury share counts.
    const res = extractCompany(
      SUBJECT_SEC,
      factsOf({
        CommonStockSharesIssued: {
          unit: 'shares',
          facts: [f({ end: '2025-12-31', val: 3_099_752_593, fy: 2025 })],
        },
        TreasuryStockCommonShares: {
          unit: 'shares',
          facts: [f({ end: '2025-12-31', val: 1_352_205_592, fy: 2025 })],
        },
      }),
    );
    const m = pick(res.metrics, 'commonSharesOutstanding');
    expect(m?.value).toBeCloseTo(1_747.547, 3); // millions of shares
    expect(m?.classification).toBe('MODEL_CALCULATED');
    expect(m?.source?.pageOrTable).toContain('issued');
    expect(res.gaps).not.toContain('commonSharesOutstanding');
  });

  it('keeps the direct tag when both are present', () => {
    const res = extractCompany(
      SUBJECT_SEC,
      factsOf({
        CommonStockSharesOutstanding: {
          unit: 'shares',
          facts: [f({ end: '2025-12-31', val: 2_696_200_000, fy: 2025 })],
        },
        CommonStockSharesIssued: {
          unit: 'shares',
          facts: [f({ end: '2025-12-31', val: 4_104_933_895, fy: 2025 })],
        },
        TreasuryStockCommonShares: {
          unit: 'shares',
          facts: [f({ end: '2025-12-31', val: 1_408_661_319, fy: 2025 })],
        },
      }),
    );
    expect(pick(res.metrics, 'commonSharesOutstanding')?.value).toBeCloseTo(2_696.2, 3);
  });
});

describe('gap reporting', () => {
  it('reports a gap when a tag only exists outside the fiscal-year window', () => {
    const res = extractCompany(SUBJECT_SEC, factsOf({ Goodwill: { facts: [f({ end: '2026-03-31', val: 5e6, fy: 2026, fp: 'Q1', form: '10-Q' })] } }));
    expect(res.gaps).toContain('goodwill');
  });

  it('does not report a gap when the metric is covered by any period', () => {
    const res = extractCompany(SUBJECT_SEC, factsOf({ Goodwill: { facts: [f({ end: '2025-12-31', val: 14_900e6, fy: 2025 })] } }));
    expect(res.gaps).not.toContain('goodwill');
    expect(pick(res.metrics, 'goodwill')?.value).toBe(14_900);
  });
});

describe('extractor completeness', () => {
  it('emits every statement input for every year, tagging misses NOT_TAGGED', () => {
    const res = extractCompany(SUBJECT_SEC, factsOf({}));
    for (const p of ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025']) {
      const loans = pick(res.metrics, 'loans', p);
      expect(loans, p).toBeDefined();
      expect(loans?.classification).toBe('NOT_TAGGED');
      expect(loans?.value).toBe(0);
    }
  });

  it('is exported for the six-company universe', () => {
    expect(SEC_COMPANIES.map((c) => c.ticker)).toEqual(['JPM', 'BAC', 'C', 'WFC', 'GS', 'MS']);
  });
});
