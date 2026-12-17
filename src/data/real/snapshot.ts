/**
 * SEC snapshot builder: extractions + prices → the single JSON object the
 * application loads in real-data mode (bundled at build time by
 * scripts/fetch-sec-snapshot.ts, or rebuilt live from the Vite proxy).
 *
 * Snapshot contents:
 *  - JPM observations: FY2021–FY2025 reported facts, FY2026E estimate
 *    observations (nine-month actual + modelled Q4), NOT_TAGGED placeholders
 *  - one PeerEntry per universe peer, computed from that peer's own SEC facts
 *  - market prices with their own source attribution
 *  - gaps/notes recorded per company so the UI can disclose them
 *
 * Year-to-date observations are deliberately excluded from the snapshot: only
 * full-year figures and the FY2026E estimate are ever displayed as periods.
 */

import type { FinancialObservation, FiscalPeriod } from '../../types';
import type { PeerEntry } from '../../store/useStore';
import { companyfactsUrl, SEC_COMPANIES } from './companies';
import { buildEstimateObservations } from './estimate';
import type { ExtractionResult } from './extract';

export const SNAPSHOT_SCHEMA = 'jr-terminal-sec-snapshot/v1';

export interface SecPrice {
  ticker: string;
  price: number;
  /** Trade date of the quote (YYYY-MM-DD). */
  asOf: string;
  sourceName: string;
  sourceUrl: string;
}

export interface SecSnapshot {
  schema: typeof SNAPSHOT_SCHEMA;
  /** When this snapshot object was generated. */
  generatedAt: string;
  /** When the SEC companyfacts files were retrieved. */
  secRetrievedAt: string;
  /** When the price quotes were retrieved (null when unavailable). */
  priceRetrievedAt: string | null;
  companies: { ticker: string; cik: string; entityName: string }[];
  /** JPM model observations (full-year + FY2026E estimate). */
  observations: FinancialObservation[];
  /** Peer rows for BAC / C / WFC / GS / MS computed from their own filings. */
  peers: PeerEntry[];
  /** Price quotes used for market-cap / multiples (all six tickers when available). */
  prices: SecPrice[];
  /** ticker → rule metricIds with no usable fact. */
  gaps: Record<string, string[]>;
  /** Non-fatal disclosures (identity derivations etc.). */
  notes: string[];
  priceNote: string;
}

const valueOf = (
  r: ExtractionResult,
  metricId: string,
  period: FiscalPeriod,
  basis: 'FULL_YEAR' | 'YTD_9M' = 'FULL_YEAR',
): number | undefined => {
  const m = r.metrics.find((m) => m.metricId === metricId && m.period === period && m.periodBasis === basis);
  // NOT_TAGGED is a zero placeholder, never a reported value: treating it as
  // one would fabricate peer book values (e.g. intangibles = 0 → wrong P/TBV).
  if (!m || m.classification === 'NOT_TAGGED') return undefined;
  return m.value ?? undefined;
};

const finite = (v: number | undefined): number | null => (v != null && Number.isFinite(v) ? v : null);

/**
 * Peer metrics from the peer's own SEC facts (FY2025 fundamentals, FY2024
 * comparatives for growth/returns). Metrics with no source are omitted so the
 * table renders an honest em dash instead of a number.
 */
export function peerMetricsFromFacts(r: ExtractionResult, price?: SecPrice): Record<string, number> {
  const v = (id: string, p: FiscalPeriod = 'FY2025') => finite(valueOf(r, id, p));
  const metrics: Record<string, number> = {};

  const nii = v('nii');
  const noninterest = v('noninterestIncomeTotal');
  const revenue = nii != null && noninterest != null ? nii + noninterest : null;
  const revenue24 =
    finite(valueOf(r, 'nii', 'FY2024')) != null && finite(valueOf(r, 'noninterestIncomeTotal', 'FY2024')) != null
      ? (valueOf(r, 'nii', 'FY2024') as number) + (valueOf(r, 'noninterestIncomeTotal', 'FY2024') as number)
      : null;

  const netIncome = v('netIncome');
  const niToCommon = v('netIncomeToCommon');
  const eps = v('dilutedEpsReported');
  const equity = v('stockholdersEquity');
  const equity24 = finite(valueOf(r, 'stockholdersEquity', 'FY2024'));
  const preferred = v('preferredStock') ?? 0;
  const preferred24 = finite(valueOf(r, 'preferredStock', 'FY2024')) ?? 0;
  const shares = v('commonSharesOutstanding');
  const px = price?.price;

  if (revenue != null) metrics.revenue = revenue;
  if (netIncome != null) metrics.netIncome = netIncome;
  if (eps != null) metrics.eps = eps;

  const commonEquity = equity != null ? equity - preferred : null;
  const commonEquity24 = equity24 != null ? equity24 - preferred24 : null;
  // Tangible equity requires BOTH goodwill and intangibles: a missing
  // component means no P/TBV or ROTCE for that filer (honest em dash), never
  // a figure computed without the deduction.
  const goodwill = v('goodwill');
  const intangibles = v('intangibleAssets');
  const goodwill24 = finite(valueOf(r, 'goodwill', 'FY2024'));
  const intangibles24 = finite(valueOf(r, 'intangibleAssets', 'FY2024'));
  const tangiblesOk = goodwill != null && intangibles != null;
  const tangiblesOk24 = goodwill24 != null && intangibles24 != null;
  const tangibleCommonEquity =
    commonEquity != null && tangiblesOk ? commonEquity - goodwill - intangibles : null;
  const tangibleCommonEquity24 =
    commonEquity24 != null && tangiblesOk24 ? commonEquity24 - goodwill24 - intangibles24 : null;

  if (px != null && shares != null && shares > 0) metrics.marketCap = px * shares;
  if (px != null && eps != null && eps > 0) {
    metrics.pe = px / eps;
  } else if (metrics.marketCap != null && netIncome != null && netIncome > 0) {
    metrics.pe = metrics.marketCap / netIncome;
  }
  if (px != null && commonEquity != null && shares != null && shares > 0) {
    metrics.pb = px / (commonEquity / shares);
  }
  if (px != null && tangibleCommonEquity != null && shares != null && shares > 0) {
    metrics.ptbv = px / (tangibleCommonEquity / shares);
  }
  if (niToCommon != null && commonEquity != null && commonEquity24 != null) {
    metrics.roe = (niToCommon / ((commonEquity + commonEquity24) / 2)) * 100;
  }
  if (niToCommon != null && tangibleCommonEquity != null && tangibleCommonEquity24 != null) {
    metrics.rotce = (niToCommon / ((tangibleCommonEquity + tangibleCommonEquity24) / 2)) * 100;
  }
  if (revenue != null && revenue24 != null && revenue24 !== 0) {
    metrics.revenueGrowth = (revenue / revenue24 - 1) * 100;
  }
  // cet1 is not exposed in consolidated XBRL → deliberately omitted.

  return metrics;
}

export interface BuildSnapshotOptions {
  generatedAt?: string;
  secRetrievedAt?: string;
  priceRetrievedAt?: string | null;
}

export function buildSnapshot(extractions: ExtractionResult[], prices: SecPrice[], opts: BuildSnapshotOptions = {}): SecSnapshot {
  const jpm = extractions.find((r) => r.company.ticker === 'JPM');
  if (!jpm) throw new Error('SEC snapshot requires a JPM extraction.');

  const observations: FinancialObservation[] = [
    ...jpm.metrics.filter((m) => m.periodBasis === 'FULL_YEAR'),
    ...buildEstimateObservations(jpm),
  ];

  const priceByTicker = new Map(prices.map((p) => [p.ticker, p]));
  const peers: PeerEntry[] = [];
  const gaps: Record<string, string[]> = {};
  const notes: string[] = [];

  for (const r of extractions) {
    gaps[r.company.ticker] = r.gaps;
    if (r.company.ticker !== 'JPM') notes.push(...r.notes.map((n) => `${r.company.ticker}: ${n}`));
    if (r.company.ticker === 'JPM') continue;
    const price = priceByTicker.get(r.company.ticker);
    const pricePart = price ? ` · price ${price.asOf}` : ' · price unavailable';
    peers.push({
      ticker: r.company.ticker,
      name: SEC_COMPANIES.find((c) => c.ticker === r.company.ticker)?.displayName ?? r.entityName,
      metrics: peerMetricsFromFacts(r, price),
      asOf: `FY2025 fundamentals (SEC 10-K)${pricePart}`,
      sourceName: 'SEC EDGAR XBRL companyfacts' + (price ? ` + ${price.sourceName}` : ''),
      sourceUrl: companyfactsUrl(String(r.company.cik).padStart(10, '0')),
      imported: true,
    });
  }

  notes.push(...jpm.notes);

  return {
    schema: SNAPSHOT_SCHEMA,
    generatedAt: opts.generatedAt ?? new Date().toISOString(),
    secRetrievedAt: opts.secRetrievedAt ?? new Date().toISOString().slice(0, 10),
    priceRetrievedAt: opts.priceRetrievedAt ?? null,
    companies: extractions.map((r) => ({
      ticker: r.company.ticker,
      cik: String(r.company.cik).padStart(10, '0'),
      entityName: r.entityName,
    })),
    observations,
    peers,
    prices,
    gaps,
    notes,
    priceNote:
      prices.length > 0
        ? `Prices from ${prices[0].sourceName} (end-of-day / delayed, not intraday).`
        : 'No price feed was available when this snapshot was generated.',
  };
}
