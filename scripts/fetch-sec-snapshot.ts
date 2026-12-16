/**
 * Builds the bundled SEC snapshot shipped with the application:
 *   src/data/real/snapshot.bundled.json
 *
 * Sources (all real, all disclosed in the snapshot itself):
 *   - SEC EDGAR XBRL companyfacts for JPM + the five peers (cached files in
 *     /tmp/sec are reused when present; otherwise downloaded with the
 *     declared SEC User-Agent at <= 10 requests/second).
 *   - Yahoo Finance chart API for end-of-day price quotes (delayed, not
 *     intraday — disclosed in the snapshot's priceNote).
 *
 * Run:
 *   node_modules/.bin/esbuild scripts/fetch-sec-snapshot.ts --bundle \
 *     --platform=node --outfile=.smoke/fetch-sec.mjs --format=esm \
 *     --log-level=error && node .smoke/fetch-sec.mjs
 * or: npm run data:sec
 */
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEC_COMPANIES, SEC_USER_AGENT, companyfactsUrl } from '../src/data/real/companies';
import { extractCompany, type CompanyFacts, type ExtractionResult } from '../src/data/real/extract';
import { buildSnapshot, type SecPrice } from '../src/data/real/snapshot';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = '/tmp/sec';
const OUT = join(ROOT, 'src/data/real/snapshot.bundled.json');

const CACHE_FILES: Record<string, string> = {
  JPM: 'jpm.json',
  BAC: 'cik0000070858.json',
  C: 'cik0000831001.json',
  WFC: 'cik0000072971.json',
  GS: 'cik0000886982.json',
  MS: 'cik0000895421.json',
};

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function loadCompanyFacts(ticker: string, cik: string): Promise<{ json: CompanyFacts; retrievedAt: string }> {
  const cached = join(CACHE_DIR, CACHE_FILES[ticker]);
  if (existsSync(cached)) {
    const mtime = statSync(cached).mtime;
    return {
      json: JSON.parse(readFileSync(cached, 'utf8')) as CompanyFacts,
      retrievedAt: mtime.toISOString().slice(0, 10),
    };
  }
  const url = companyfactsUrl(cik.padStart(10, '0'));
  const res = await fetch(url, { headers: { 'User-Agent': SEC_USER_AGENT, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${ticker}: SEC ${res.status} for ${url}`);
  return { json: (await res.json()) as CompanyFacts, retrievedAt: new Date().toISOString().slice(0, 10) };
}

/** End-of-day quote from the Yahoo Finance chart API (delayed, not intraday). */
async function loadQuote(ticker: string): Promise<SecPrice | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?range=5d&interval=1d`;
    const res = await fetch(url, { headers: { 'User-Agent': SEC_USER_AGENT } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      chart?: { result?: Array<{ meta?: { regularMarketPrice?: number; regularMarketTime?: number; currency?: string } }> };
    };
    const meta = data.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') throw new Error('no price in response');
    const asOf = meta.regularMarketTime
      ? new Date(meta.regularMarketTime * 1000).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    return {
      ticker,
      price: meta.regularMarketPrice,
      asOf,
      sourceName: 'Yahoo Finance chart API (delayed end-of-day quote)',
      sourceUrl: `https://finance.yahoo.com/quote/${ticker}`,
    };
  } catch (err) {
    console.warn(`  price unavailable for ${ticker}: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

async function main(): Promise<void> {
  console.log('Loading SEC companyfacts…');
  const extractions: ExtractionResult[] = [];
  let secRetrievedAt = new Date().toISOString().slice(0, 10);
  for (const c of SEC_COMPANIES) {
    const { json, retrievedAt } = await loadCompanyFacts(c.ticker, c.cik);
    secRetrievedAt = retrievedAt;
    const r = extractCompany(c, json);
    extractions.push(r);
    console.log(`  ${c.ticker.padEnd(4)} ${r.entityName} — ${r.metrics.length} observations, ${r.gaps.length} gaps`);
    await sleep(300);
  }

  console.log('Loading price quotes (Yahoo, delayed end-of-day)…');
  const prices: SecPrice[] = [];
  for (const c of SEC_COMPANIES) {
    const p = await loadQuote(c.ticker);
    if (p) {
      prices.push(p);
      console.log(`  ${c.ticker.padEnd(4)} ${p.price} (${p.asOf})`);
    }
    await sleep(300);
  }

  const snapshot = buildSnapshot(extractions, prices, {
    generatedAt: new Date().toISOString(),
    secRetrievedAt,
    priceRetrievedAt: prices.length > 0 ? new Date().toISOString().slice(0, 10) : null,
  });

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(snapshot, null, 1));
  const bytes = statSync(OUT).size;
  console.log(
    `Wrote ${OUT} — ${snapshot.observations.length} observations, ${snapshot.peers.length} peers, ` +
      `${snapshot.prices.length} prices, ${(bytes / 1024).toFixed(0)} kB`,
  );
}

void main().catch((err) => {
  console.error(err);
  process.exit(1);
});
