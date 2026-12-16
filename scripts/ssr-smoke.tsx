/**
 * SSR smoke test for pages: renders each page to string inside the store to
 * surface runtime crashes without a browser.
 *   node_modules/.bin/esbuild scripts/ssr-smoke.tsx --bundle --platform=node \
 *     --outfile=/tmp/ssr-smoke.mjs --format=esm --jsx=automatic --external:react --external:react-dom \
 *     --external:react/jsx-runtime && node /tmp/ssr-smoke.mjs
 */
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';

// Minimal storage mock for zustand persist in Node.
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
} as Storage;

const targets: Array<[string, () => Promise<{ default: React.ComponentType }>]> = [
  ['CreditRisk', () => import('../src/pages/CreditRisk/CreditRiskPage')],
  ['Overview', () => import('../src/pages/Overview/OverviewPage')],
  ['Statements', () => import('../src/pages/FinancialStatements/FinancialStatementsPage')],
  ['Capital', () => import('../src/pages/Capital/CapitalPage')],
  ['Banking', () => import('../src/pages/BankingAnalysis/BankingAnalysisPage')],
  ['Peers', () => import('../src/pages/Peers/PeersPage')],
  ['Valuation', () => import('../src/pages/Valuation/ValuationPage')],
  ['Forecast', () => import('../src/pages/Forecast/ForecastPage')],
  ['Dcf', () => import('../src/pages/Dcf/DcfPage')],
  ['Scenarios', () => import('../src/pages/Scenarios/ScenariosPage')],
  ['Sources', () => import('../src/pages/Sources/SourcesPage')],
  ['Settings', () => import('../src/pages/Settings/SettingsPage')],
];

async function main(): Promise<void> {
  for (const [name, load] of targets) {
    try {
      const mod = await load();
      const html = renderToString(createElement(mod.default));
      console.log(`OK   ${name.padEnd(12)} ${html.length} chars`);
    } catch (err) {
      console.log(
        `FAIL ${name.padEnd(12)} ${err instanceof Error ? err.stack?.split('\n').slice(0, 6).join('\n       ') : String(err)}`,
      );
    }
  }
}

void main();
