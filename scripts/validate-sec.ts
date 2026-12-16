/**
 * Offline validation of the SEC extraction pipeline against locally cached
 * companyfacts JSON. Run via:
 *   node_modules/.bin/esbuild scripts/validate-sec.ts --bundle --platform=node \
 *     --outfile=/tmp/validate-sec.mjs --format=esm && node /tmp/validate-sec.mjs
 * Not part of the app bundle.
 */
import { readFileSync } from 'node:fs';
import { SEC_COMPANIES } from '../src/data/real/companies';
import { extractCompany, type CompanyFacts, type ExtractionResult } from '../src/data/real/extract';
import { buildEstimateObservations } from '../src/data/real/estimate';
import { buildSnapshot, peerMetricsFromFacts } from '../src/data/real/snapshot';
import { statementFieldKeys } from '../src/engine/dataset';

const FILES: Record<string, string> = {
  JPM: 'jpm.json',
  BAC: 'cik0000070858.json',
  C: 'cik0000831001.json',
  WFC: 'cik0000072971.json',
  GS: 'cik0000886982.json',
  MS: 'cik0000895421.json',
};

const results: ExtractionResult[] = [];
for (const c of SEC_COMPANIES) {
  const raw = JSON.parse(readFileSync(`/tmp/sec/${FILES[c.ticker]}`, 'utf8')) as CompanyFacts;
  const r = extractCompany(c, raw);
  results.push(r);
  console.log(`\n=== ${c.ticker} (${r.entityName}) — ${r.metrics.length} observations, ${r.gaps.length} gaps`);
  if (r.gaps.length) console.log('  gaps:', r.gaps.join(', '));
  for (const n of r.notes) console.log('  note:', n);
}

const jpm = results[0];
const pick = (id: string, p: string, basis = 'FULL_YEAR') =>
  jpm.metrics.find((m) => m.metricId === id && m.period === p && m.periodBasis === basis)?.value;

console.log('\n=== JPM ANCHORS (expect FY2025 net income 57,048 USD m) ===');
for (const [id, p] of [
  ['netIncome', 'FY2025'],
  ['netIncome', 'FY2021'],
  ['interestIncome', 'FY2025'],
  ['nii', 'FY2025'],
  ['noninterestIncomeTotal', 'FY2025'],
  ['noninterestExpenseTotal', 'FY2025'],
  ['provisionForCreditLosses', 'FY2025'],
  ['assets', 'FY2025'],
  ['deposits', 'FY2025'],
  ['stockholdersEquity', 'FY2025'],
  ['loans', 'FY2025'],
  ['dilutedEpsReported', 'FY2025'],
  ['commonSharesOutstanding', 'FY2025'],
  ['interestExpense', 'FY2025'],
  ['effectiveTaxRate', 'FY2025'],
  ['otherAssets', 'FY2025'],
  ['otherLiabilities', 'FY2025'],
] as const) {
  const v = pick(id, p);
  console.log(`  ${id.padEnd(28)} ${p} = ${v == null ? 'MISSING' : v.toFixed(1)}`);
}

console.log('\n=== JPM COMPLETENESS (statement inputs per period) ===');
for (const p of ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025']) {
  const covered = statementFieldKeys().filter((k) =>
    jpm.metrics.some((m) => m.metricId === k && m.period === p && m.periodBasis === 'FULL_YEAR'),
  );
  const notTagged = statementFieldKeys().filter((k) =>
    jpm.metrics.some(
      (m) => m.metricId === k && m.period === p && m.periodBasis === 'FULL_YEAR' && m.classification === 'NOT_TAGGED',
    ),
  );
  console.log(`  ${p}: ${covered.length}/${statementFieldKeys().length} covered, ${notTagged.length} NOT_TAGGED`);
  if (covered.length < statementFieldKeys().length) {
    const missing = statementFieldKeys().filter(
      (k) => !jpm.metrics.some((m) => m.metricId === k && m.period === p && m.periodBasis === 'FULL_YEAR'),
    );
    console.log('    MISSING:', missing.join(', '));
  }
}

console.log('\n=== JPM FY2026E ESTIMATES ===');
const est = buildEstimateObservations(jpm);
for (const id of ['netIncome', 'interestIncome', 'nii', 'noninterestIncomeTotal', 'assets', 'deposits', 'loans', 'otherAssets', 'otherLiabilities', 'effectiveTaxRate']) {
  const o = est.find((x) => x.metricId === id);
  console.log(
    `  ${id.padEnd(28)} = ${o ? o.value?.toFixed(1) : 'absent'} [${o?.classification}] ${
      o?.classification === 'MODEL_CALCULATED' ? o.source?.pageOrTable : ''
    }`,
  );
}

console.log('\n=== JPM BALANCE TIE CHECK (assets − liabilities − equity components) ===');
for (const p of ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025']) {
  const g = (id: string) => pick(id, p) ?? 0;
  const assets =
    g('cashAndDueFromBanks') +
    g('depositsWithBanks') +
    g('tradingAssets') +
    g('investmentSecurities') +
    g('loans') +
    g('premisesAndEquipment') +
    g('goodwill') +
    g('intangibleAssets') +
    g('otherAssets');
  const liabs =
    g('deposits') +
    g('federalFundsPurchased') +
    g('repurchaseAgreements') +
    g('shortTermBorrowings') +
    g('longTermDebt') +
    g('otherLiabilities');
  const equity =
    g('preferredStock') +
    g('commonStock') +
    g('additionalPaidInCapital') +
    g('retainedEarnings') +
    g('accumulatedOtherComprehensiveIncome') +
    g('treasuryStock');
  console.log(
    `  ${p}: assets ${assets.toFixed(0)} | liabs+equity ${(liabs + equity).toFixed(0)} | diff ${(assets - liabs - equity).toFixed(1)}`,
  );
}

console.log('\n=== PEER METRICS (BAC) ===');
const bac = results[1];
console.log(' ', JSON.stringify(peerMetricsFromFacts(bac), null, 2));

console.log('\n=== SNAPSHOT ===');
const snap = buildSnapshot(results, [], { secRetrievedAt: '2026-12-16' });
console.log('  observations:', snap.observations.length, '| peers:', snap.peers.length, '| schema:', snap.schema);
console.log('  peer tickers:', snap.peers.map((p) => p.ticker).join(', '));
const json = JSON.stringify(snap);
console.log('  serialized size:', (json.length / 1024).toFixed(0), 'kB');
