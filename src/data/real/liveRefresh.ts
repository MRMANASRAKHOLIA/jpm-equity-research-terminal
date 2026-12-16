/**
 * Live refresh path: pull companyfacts + quotes through the same-origin
 * proxy (see vite.config.ts: /sec → data.sec.gov, /yahoo → Yahoo Finance)
 * and rebuild a snapshot in the browser.
 *
 * Notes:
 *  - EDGAR serves no CORS headers, so direct browser calls fail; the proxy
 *    injects the declared SEC User-Agent. In a production build without the
 *    proxy this function rejects with an honest error and the bundled
 *    snapshot stays in force.
 *  - SEC asks clients to stay below 10 requests/second; we pace requests.
 *  - Quotes are delayed end-of-day, never intraday — disclosed in the
 *    snapshot's priceNote and in the Settings page.
 */
import { SEC_COMPANIES, companyfactsUrl } from './companies';
import { extractCompany, type CompanyFacts, type ExtractionResult } from './extract';
import { buildSnapshot, type SecPrice, type SecSnapshot } from './snapshot';

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const proxyBase = (): string => (import.meta.env.VITE_PROXY_BASE ?? '').replace(/\/+$/, '');

async function fetchCompanyFacts(cik: string): Promise<CompanyFacts> {
  const padded = cik.padStart(10, '0');
  const res = await fetch(`${proxyBase()}/sec/api/xbrl/companyfacts/CIK${padded}.json`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404) throw new Error(`SEC returned 404 for CIK ${padded}`);
  if (!res.ok) throw new Error(`SEC responded ${res.status} for CIK ${padded}`);
  return (await res.json()) as CompanyFacts;
}

/** One delayed end-of-day quote; returns null when the feed is unavailable. */
async function fetchQuote(ticker: string): Promise<SecPrice | null> {
  try {
    const res = await fetch(`${proxyBase()}/yahoo/v8/finance/chart/${ticker}?range=5d&interval=1d`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      chart?: { result?: Array<{ meta?: { regularMarketPrice?: number; regularMarketTime?: number } }> };
    };
    const meta = data.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') return null;
    return {
      ticker,
      price: meta.regularMarketPrice,
      asOf: meta.regularMarketTime
        ? new Date(meta.regularMarketTime * 1000).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      sourceName: 'Yahoo Finance chart API (delayed end-of-day quote)',
      sourceUrl: `https://finance.yahoo.com/quote/${ticker}`,
    };
  } catch {
    return null;
  }
}

/** Fetch latest market quotes for all universe companies via the /yahoo proxy. */
export async function fetchLiveQuotes(): Promise<SecPrice[]> {
  const prices: SecPrice[] = [];
  for (const c of SEC_COMPANIES) {
    const p = await fetchQuote(c.ticker);
    if (p) prices.push(p);
    await sleep(150);
  }
  if (prices.length === 0) {
    throw new Error('Live quote feed unavailable (requires dev proxy /yahoo or network access)');
  }
  return prices;
}

/** Fetch every universe company's facts and rebuild the snapshot live. */
export async function fetchLiveSnapshot(): Promise<SecSnapshot> {
  const extractions: ExtractionResult[] = [];
  for (const c of SEC_COMPANIES) {
    try {
      const facts = await fetchCompanyFacts(c.cik);
      extractions.push(extractCompany(c, facts));
    } catch (err) {
      throw new Error(`${c.ticker}: ${err instanceof Error ? err.message : String(err)} (${companyfactsUrl(c.cik)})`);
    }
    await sleep(350); // pace EDGAR requests well below its 10/s guideline
  }

  const prices: SecPrice[] = [];
  for (const c of SEC_COMPANIES) {
    const p = await fetchQuote(c.ticker);
    if (p) prices.push(p);
    await sleep(200);
  }

  const now = new Date().toISOString();
  return buildSnapshot(extractions, prices, {
    generatedAt: now,
    secRetrievedAt: now.slice(0, 10),
    priceRetrievedAt: prices.length > 0 ? now.slice(0, 10) : null,
  });
}
