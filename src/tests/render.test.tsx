// @vitest-environment jsdom
/**
 * Client-render smoke tests: mount the real App at each route inside jsdom so
 * runtime crashes (the class of bug static type-checking cannot see) surface
 * in CI. Charts receive a ResizeObserver shim (jsdom has none).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import App from '../App';
import { useStore } from '../store/useStore';

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  window.localStorage.clear();
  if (!('ResizeObserver' in window)) {
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
  }
  // Surface React errors instead of swallowing them in the console.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ROUTES: Array<{ path: string; heading: string }> = [
  { path: '/', heading: 'Overview' },
  { path: '/statements', heading: 'Financial Statements' },
  { path: '/banking', heading: 'Banking Analysis' },
  { path: '/credit', heading: 'Credit Risk' },
  { path: '/capital', heading: 'Capital & Liquidity' },
  { path: '/forecast', heading: 'Forecast Model' },
  { path: '/valuation', heading: 'Valuation' },
  { path: '/dcf', heading: 'DCF Valuation — Supplementary' },
  { path: '/scenarios', heading: 'Scenario Analysis' },
  { path: '/peers', heading: 'Comparable Companies' },
  { path: '/research', heading: 'Research Report' },
  { path: '/sources', heading: 'Data Sources' },
  { path: '/settings', heading: 'Settings' },
];

describe('route rendering (client)', () => {
  for (const r of ROUTES) {
    it(`renders ${r.path} without crashing`, async () => {
      window.history.pushState({}, '', r.path);
      render(<App />);
      const matches = await screen.findAllByText(r.heading);
      const errors = vi.mocked(console.error).mock.calls;
      expect(errors, `console.error during render of ${r.path}: ${JSON.stringify(errors.slice(0, 3))}`).toHaveLength(0);
      expect(matches.length).toBeGreaterThan(0);
    });
  }

  it('navigates to the credit risk page from the sidebar', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    const links = screen.getAllByRole('link', { name: /Credit Risk/i });
    expect(links.length).toBeGreaterThan(0);
    expect(links.some((l) => l.getAttribute('href') === '/credit')).toBe(true);
  });

  it('renders /credit with a legacy persisted store (pre-NOT_TAGGED shape)', async () => {
    // Simulate localStorage written by an older build: assumptions missing the
    // totals-growth keys, older observation shapes, saved commentary.
    const legacy = {
      state: {
        settings: { numberDisplay: 'compact', decimals: 1, pctDecimals: 1 },
        assumptions: {
          loanGrowth: 0.04,
          depositGrowth: 0.04,
          interestEarningAssetGrowth: 0.04,
          assetYield: 0.045,
          fundingCost: 0.028,
          netInterestMargin: 0.03,
          investmentBankingGrowth: 0.06,
          marketsGrowth: 0.05,
          assetManagementGrowth: 0.06,
          otherNoninterestRevenueGrowth: 0.04,
          compensationGrowth: 0.04,
          technologyGrowth: 0.07,
          occupancyGrowth: 0.03,
          otherOperatingGrowth: 0.04,
          efficiencyRatio: 0.56,
          netChargeOffRate: 0.0055,
          provisionToLoans: 0.005,
          nplRatio: 0.0065,
          allowanceCoverage: 0.0185,
          cet1Ratio: 0.132,
          rwaGrowth: 0.04,
          dividendPayoutRatio: 0.3,
          shareRepurchasePctOfEquity: 0.04,
          dilutedShareCount: 2930,
        },
        observations: [
          {
            id: 'legacy-1',
            ticker: 'JPM',
            metricId: 'grossChargeOffs',
            metricLabel: 'Gross charge-offs',
            period: 'FY2024',
            periodType: 'ACTUAL',
            value: 9500,
            unit: 'USD_M',
            reportingBasis: 'GAAP',
            classification: 'REPORTED_ACTUAL',
            verification: 'VERIFIED',
          },
        ],
        creditCommentary: 'Legacy saved commentary.',
        selectedPeriod: 'FY2025',
      },
      version: 1,
    };
    window.localStorage.setItem('jr-terminal-store', JSON.stringify(legacy));
    // The zustand store module is created once per test file, so force a
    // rehydrate from the seeded storage instead of relying on first-boot read.
    await useStore.persist.rehydrate();
    window.history.pushState({}, '', '/credit');
    render(<App />);
    const matches = await screen.findAllByText('Credit Risk');
    const errors = vi.mocked(console.error).mock.calls;
    expect(errors, `console.error: ${JSON.stringify(errors.slice(0, 3))}`).toHaveLength(0);
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue('Legacy saved commentary.')).toBeTruthy();
  });
});
