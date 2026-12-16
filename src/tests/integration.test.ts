/**
 * Integration tests for the audit surface that the pure engine suites do not
 * reach:
 *   1. Navigation wiring — every sidebar item and command-bar entry resolves
 *      to a real route in App.tsx.
 *   2. Persistence — settings, assumptions, report drafts and DCF assumptions
 *      survive a simulated refresh (fresh module + same localStorage).
 *   3. Model config export/import round-trip.
 *   4. CSV and XLSX import end-to-end, including validation of invalid,
 *      duplicate and missing values.
 *   5. DDM / residual income recalculation when inputs change.
 */

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as XLSX from 'xlsx';

import { NAV_ITEMS } from '../components/layout/Sidebar';
import { COMMANDS } from '../components/terminal/CommandBar';
import {
  readSpreadsheet,
  parseCsvText,
  buildImportPreview,
  previewToObservations,
  type NormaliseOptions,
} from '../data/imports/parseImport';
import { computeDdm } from '../engine/dividendDiscount';
import { computeResidualIncome } from '../engine/residualIncome';
import { statementToCsv, observationsToCsv } from '../data/exports/exporters';
import type { StatementRow, FinancialObservation } from '../types';

/* ------------------------------------------------------------------ */
/* In-memory localStorage for persistence tests                        */
/* ------------------------------------------------------------------ */

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
}

beforeAll(() => {
  // zustand v5's default persist storage is createJSONStorage(() => window.localStorage),
  // resolved once when the store module is first evaluated — provide both globals.
  const mem = memoryStorage();
  (globalThis as { window?: unknown; localStorage?: unknown }).window = { localStorage: mem };
  (globalThis as { window?: unknown; localStorage?: unknown }).localStorage = mem;
});

beforeEach(() => {
  vi.resetModules();
  (globalThis as unknown as { localStorage: Storage }).localStorage.clear();
});

const flush = () => new Promise((r) => setTimeout(r, 0));

/* ------------------------------------------------------------------ */
/* 1. Navigation wiring                                                */
/* ------------------------------------------------------------------ */

describe('Navigation wiring', () => {
  const appSource = readFileSync(join(process.cwd(), 'src', 'App.tsx'), 'utf8');
  const routes = [...appSource.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);
  const routeSet = new Set(routes);

  it('defines every route referenced by the sidebar', () => {
    expect(NAV_ITEMS.length).toBe(13); // 12 modules + supplementary DCF
    for (const item of NAV_ITEMS) {
      expect(routeSet.has(item.path), `sidebar path ${item.path} has no route`).toBe(true);
    }
  });

  it('defines every route referenced by the command bar', () => {
    expect(COMMANDS.length).toBeGreaterThanOrEqual(21);
    for (const cmd of COMMANDS) {
      const path = cmd.path.split('?')[0];
      expect(routeSet.has(path), `command "${cmd.label}" → ${cmd.path} has no route`).toBe(true);
    }
  });

  it('exposes all twelve core modules plus the DCF module', () => {
    const required = [
      '/', '/statements', '/banking', '/credit', '/capital', '/forecast',
      '/valuation', '/dcf', '/scenarios', '/peers', '/research', '/sources', '/settings',
    ];
    for (const p of required) {
      expect(routeSet.has(p), `missing route ${p}`).toBe(true);
    }
  });

  it('ships the required terminal commands', () => {
    const labels = COMMANDS.map((c) => c.label);
    for (const l of ['JPM IS', 'JPM BS', 'JPM NII', 'JPM CREDIT', 'JPM CAPITAL', 'JPM VALUATION', 'JPM FORECAST', 'JPM PEERS']) {
      expect(labels, `missing command ${l}`).toContain(l);
    }
    // Bare "JPM" must resolve: some command carries the 'jpm' keyword.
    expect(COMMANDS.some((c) => c.keywords.includes('jpm'))).toBe(true);
    // Query-param commands must point at pages that honour them.
    expect(COMMANDS.find((c) => c.label === 'JPM IS')?.path).toBe('/statements?tab=income');
    expect(COMMANDS.find((c) => c.label === 'JPM BS')?.path).toBe('/statements?tab=balance');
    expect(COMMANDS.find((c) => c.label === 'JPM CF')?.path).toBe('/statements?tab=cashflow');
    expect(COMMANDS.find((c) => c.label === 'JPM NII')?.path).toBe('/banking?section=nii');
    expect(COMMANDS.find((c) => c.label === 'JPM LIQUIDITY')?.path).toBe('/capital?section=liquidity');
  });

  it('points each sidebar item at a distinct page', () => {
    const paths = NAV_ITEMS.map((i) => i.path);
    expect(new Set(paths).size).toBe(paths.length);
  });
});

/* ------------------------------------------------------------------ */
/* 2. Persistence across a simulated refresh                           */
/* ------------------------------------------------------------------ */

describe('Persistence (localStorage)', () => {
  it('restores settings, assumptions and report drafts after refresh', async () => {
    const { useStore } = await import('../store/useStore');
    useStore.getState().updateSettings({ decimals: 3, numberDisplay: 'BILLIONS', showDemoBanner: false });
    useStore.getState().setAssumption('loanGrowth', 0.0731);
    useStore.getState().setReportSection('summary', 'draft audit text');
    useStore.getState().setSelectedPeriod('FY2023');
    await flush();

    // Simulated refresh: fresh module registry, same storage.
    vi.resetModules();
    const { useStore: refreshed } = await import('../store/useStore');
    const s = refreshed.getState();
    expect(s.settings.decimals).toBe(3);
    expect(s.settings.numberDisplay).toBe('BILLIONS');
    expect(s.settings.showDemoBanner).toBe(false);
    expect(s.assumptions.loanGrowth).toBeCloseTo(0.0731, 10);
    expect(s.report.find((r) => r.id === 'summary')?.body).toBe('draft audit text');
    expect(s.selectedPeriod).toBe('FY2023');
  });

  it('restores scenario parameters after refresh', async () => {
    const { useStore } = await import('../store/useStore');
    useStore.getState().setScenarioParam('BULL', 'costOfEquity', 0.0812);
    useStore.getState().setScenarioParam('BEAR', 'terminalGrowth', 0.0111);
    useStore.getState().setActiveScenario('BEAR');
    await flush();

    vi.resetModules();
    const { useStore: refreshed } = await import('../store/useStore');
    const s = refreshed.getState();
    expect(s.scenarios.BULL.costOfEquity).toBeCloseTo(0.0812, 10);
    expect(s.scenarios.BEAR.terminalGrowth).toBeCloseTo(0.0111, 10);
    expect(s.activeScenario).toBe('BEAR');
  });

  it('restores imported observations and market price after refresh', async () => {
    const { useStore } = await import('../store/useStore');
    useStore.getState().setMarketPrice({ value: 244.5, asOf: '2026-12-15', source: 'test entry' });
    useStore.getState().addObservations([
      {
        id: 'obs-test-1',
        ticker: 'JPM',
        metricId: 'loans',
        metricLabel: 'Total loans',
        period: 'FY2024',
        periodType: 'ACTUAL',
        value: 1_600_000,
        unit: 'USD_M',
        reportingBasis: 'GAAP',
        classification: 'REPORTED_ACTUAL',
        verification: 'USER_ATTESTED',
        source: { sourceName: '10-K test' },
      },
    ]);
    await flush();

    vi.resetModules();
    const { useStore: refreshed } = await import('../store/useStore');
    const s = refreshed.getState();
    expect(s.marketPrice.value).toBe(244.5);
    expect(s.marketPrice.source).toBe('test entry');
    expect(s.observations).toHaveLength(1);
    expect(s.observations[0].value).toBe(1_600_000);
    expect(s.observations[0].classification).toBe('REPORTED_ACTUAL');
  });

  it('restores DCF assumptions after refresh', async () => {
    const { useDcfStore } = await import('../store/useDcfStore');
    useDcfStore.getState().setWaccParam('beta', 1.42);
    useDcfStore.getState().setYearAssumption(2, 'revenueGrowth', 0.0625);
    useDcfStore.getState().setTerminalParam('perpetualGrowth', 0.031);
    useDcfStore.getState().setBridgeParam('dilutedShares', 3_100);
    await flush();

    vi.resetModules();
    const { useDcfStore: refreshed } = await import('../store/useDcfStore');
    const s = refreshed.getState();
    expect(s.wacc.beta).toBeCloseTo(1.42, 10);
    expect(s.years[2].revenueGrowth).toBeCloseTo(0.0625, 10);
    expect(s.perpetualGrowth).toBeCloseTo(0.031, 10);
    expect(s.bridge.dilutedShares).toBe(3_100);
  });
});

/* ------------------------------------------------------------------ */
/* 3. Model config export → import round-trip                          */
/* ------------------------------------------------------------------ */

describe('Model config JSON round-trip', () => {
  it('exports then re-imports settings, assumptions and scenarios', async () => {
    const { useStore } = await import('../store/useStore');
    const s = useStore.getState();
    s.updateSettings({ decimals: 2, pctDecimals: 2 });
    s.setAssumption('assetYield', 0.0413);
    s.setScenarioParam('BULL', 'loanGrowth', 0.091);
    s.setValuationMethod('RESIDUAL_INCOME');
    const json = useStore.getState().exportModelJson();
    expect(json).toContain('jr-terminal-model/v1');

    // Fresh store (defaults), then import the exported config.
    vi.resetModules();
    (globalThis as unknown as { localStorage: Storage }).localStorage.clear();
    const { useStore: fresh } = await import('../store/useStore');
    expect(fresh.getState().assumptions.assetYield).not.toBeCloseTo(0.0413, 6); // defaults differ

    const result = fresh.getState().importModelJson(json);
    expect(result.ok).toBe(true);
    expect(fresh.getState().settings.decimals).toBe(2);
    expect(fresh.getState().assumptions.assetYield).toBeCloseTo(0.0413, 10);
    expect(fresh.getState().scenarios.BULL.loanGrowth).toBeCloseTo(0.091, 10);
    expect(fresh.getState().valuationMethod).toBe('RESIDUAL_INCOME');
  });

  it('rejects a foreign or corrupt model file without mutating state', async () => {
    const { useStore } = await import('../store/useStore');
    const before = useStore.getState().assumptions.loanGrowth;
    expect(useStore.getState().importModelJson('not json at all').ok).toBe(false);
    expect(useStore.getState().importModelJson('{"schema":"something-else"}').ok).toBe(false);
    expect(useStore.getState().assumptions.loanGrowth).toBe(before);
  });
});

/* ------------------------------------------------------------------ */
/* 4. CSV / XLSX import end-to-end with validation                     */
/* ------------------------------------------------------------------ */

const OPTS: NormaliseOptions = {
  ticker: 'JPM',
  unit: 'USD_M',
  reportingBasis: 'GAAP',
  classification: 'REPORTED_ACTUAL',
  sourceName: 'Integration test source',
  sourceUrl: 'https://example.org/filing',
};

describe('CSV import end-to-end', () => {
  const csv = [
    'ticker,metricId,period,value,sourceName',
    'JPM,loans,FY2024,"1,500,000",10-K',
    'JPM,deposits,FY2024,1900000,10-K',
    'JPM,loans,FY2024,1550000,10-K', // duplicate → last value wins
    'JPM,netIncome,FY2024,not-a-number,10-K', // invalid number
    'JPM,eps,FY2024,,10-K', // missing value
  ].join('\n');

  it('validates rows and reports duplicates / missing / invalid', () => {
    const records = parseCsvText(csv);
    const preview = buildImportPreview(records, OPTS);
    expect(preview.rowCount).toBe(5);
    expect(preview.valid).toHaveLength(2); // loans (last wins) + deposits
    expect(preview.duplicates).toHaveLength(1);
    expect(preview.missing).toHaveLength(1);
    const invalidCount = preview.issues.filter((i) => i.severity === 'error' && i.field === 'value').length;
    expect(invalidCount).toBe(1);
    const loans = preview.valid.find((r) => r.metricId === 'loans');
    expect(loans?.value).toBe(1_550_000); // last duplicate wins
  });

  it('converts preview rows into attributed observations', () => {
    const preview = buildImportPreview(parseCsvText(csv), OPTS);
    const obs = previewToObservations(preview);
    expect(obs).toHaveLength(2);
    expect(obs.every((o) => o.ticker === 'JPM')).toBe(true);
    expect(obs.every((o) => o.classification === 'REPORTED_ACTUAL')).toBe(true);
    // Row-level sourceName overrides the block-level default — attribution
    // follows the row, which is what an auditor wants.
    expect(obs.every((o) => o.source?.sourceName === '10-K')).toBe(true);
    expect(obs.every((o) => o.verification === 'USER_ATTESTED')).toBe(true);
    const loans = obs.find((o) => o.metricId === 'loans');
    expect(loans?.value).toBe(1_550_000);
    expect(loans?.period).toBe('FY2024');
  });

  it('rejects an unknown layout with a clear error', () => {
    const preview = buildImportPreview(parseCsvText('foo,bar\n1,2'), OPTS);
    expect(preview.valid).toHaveLength(0);
    expect(preview.issues.some((i) => /Could not detect layout/.test(i.message))).toBe(true);
  });
});

describe('XLSX import end-to-end', () => {
  function makeXlsxBlob(): Blob {
    const aoa = [
      ['ticker', 'metricId', 'period', 'value', 'sourceName'],
      ['JPM', 'totalNetRevenue', 'FY2024', 172_000, 'Annual report'],
      ['JPM', 'netIncome', 'FY2024', 54_000, 'Annual report'],
      ['BAC', 'netIncome', 'FY2024', 27_000, 'Annual report'], // peer row
      ['JPM', 'eps', 'FY2024', 'oops', 'Annual report'], // invalid
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'data');
    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const file = new File([bytes], 'import.xlsx');
    return file;
  }

  it('reads an .xlsx file and validates its rows', async () => {
    const { records, error, sheets } = await readSpreadsheet(makeXlsxBlob() as unknown as File);
    expect(error).toBeUndefined();
    expect(sheets).toEqual(['data']);
    expect(records).toHaveLength(4);

    const preview = buildImportPreview(records, OPTS);
    expect(preview.valid).toHaveLength(3); // 2 JPM valid + 1 BAC valid (ticker per row)
    const invalid = preview.issues.filter((i) => i.severity === 'error');
    expect(invalid.length).toBeGreaterThanOrEqual(1);

    const obs = previewToObservations(preview);
    const tickers = new Set(obs.map((o) => o.ticker));
    expect(tickers).toEqual(new Set(['JPM', 'BAC']));
    expect(obs.find((o) => o.metricId === 'totalNetRevenue')?.value).toBe(172_000);
  });

  it('surfaces a read error for a corrupt file instead of throwing', async () => {
    const corrupt = new File([new Uint8Array([1, 2, 3, 4])], 'broken.xlsx');
    const result = await readSpreadsheet(corrupt);
    expect(result.records).toHaveLength(0);
    expect(result.error).toBeTruthy();
  });
});

/* ------------------------------------------------------------------ */
/* 5. DDM / residual income recalculation on input changes             */
/* ------------------------------------------------------------------ */

describe('Valuation recalculation', () => {
  const dps = [3.0, 3.2, 3.4, 3.6, 3.8];

  it('DDM recalculates when the cost of equity changes', () => {
    const low = computeDdm({ dividendsPerShare: dps, costOfEquity: 0.09, terminalGrowth: 0.03 });
    const high = computeDdm({ dividendsPerShare: dps, costOfEquity: 0.11, terminalGrowth: 0.03 });
    expect(low.valid && high.valid).toBe(true);
    expect(high.valuePerShare).toBeLessThan(low.valuePerShare);
  });

  it('DDM recalculates when terminal growth changes', () => {
    const g2 = computeDdm({ dividendsPerShare: dps, costOfEquity: 0.1, terminalGrowth: 0.02 });
    const g4 = computeDdm({ dividendsPerShare: dps, costOfEquity: 0.1, terminalGrowth: 0.04 });
    expect(g4.valuePerShare).toBeGreaterThan(g2.valuePerShare);
  });

  it('DDM recalculates when the dividend stream changes', () => {
    const base = computeDdm({ dividendsPerShare: dps, costOfEquity: 0.1, terminalGrowth: 0.03 });
    const raised = computeDdm({ dividendsPerShare: dps.map((d) => d * 1.2), costOfEquity: 0.1, terminalGrowth: 0.03 });
    expect(raised.valuePerShare).toBeCloseTo(base.valuePerShare * 1.2, 6); // linear in dividends
  });

  it('residual income recalculates when Ke or book value changes', () => {
    const common = {
      currentCommonBookValue: 400_000,
      netIncomeToCommon: [50_000, 53_000, 56_000, 59_000, 62_000],
      dividendsToCommon: [20_000, 21_000, 22_000, 23_000, 24_000],
      sharesOutstanding: 2_900,
    };
    const a = computeResidualIncome({ ...common, costOfEquity: 0.09, terminalGrowth: 0.03 });
    const b = computeResidualIncome({ ...common, costOfEquity: 0.12, terminalGrowth: 0.03 });
    const c = computeResidualIncome({ ...common, costOfEquity: 0.09, terminalGrowth: 0.03, currentCommonBookValue: 500_000 });
    const richer = computeResidualIncome({
      ...common,
      netIncomeToCommon: [60_000, 64_000, 68_000, 72_000, 76_000],
      costOfEquity: 0.09,
      terminalGrowth: 0.03,
    });
    expect(a.valid && b.valid && c.valid && richer.valid).toBe(true);
    expect(b.valuePerShare).toBeLessThan(a.valuePerShare); // higher Ke → lower PV
    // Same income stream against a LARGER book earns less excess return:
    // RI = NI − Ke × book falls, so value per share declines. Correct RI behaviour.
    expect(c.valuePerShare).toBeLessThan(a.valuePerShare);
    // More income at the same book raises residual income and value.
    expect(richer.valuePerShare).toBeGreaterThan(a.valuePerShare);
  });

  it('residual income value equals book per share plus PV of RI per share', () => {
    const r = computeResidualIncome({
      currentCommonBookValue: 400_000,
      netIncomeToCommon: [50_000, 53_000, 56_000, 59_000, 62_000],
      dividendsToCommon: [20_000, 21_000, 22_000, 23_000, 24_000],
      costOfEquity: 0.1,
      terminalGrowth: 0.03,
      sharesOutstanding: 2_000,
    });
    expect(r.valid).toBe(true);
    const perShare = r.intrinsicEquityValue / 2_000;
    expect(r.valuePerShare).toBeCloseTo(perShare, 8);
    expect(r.intrinsicEquityValue).toBeCloseTo(
      400_000 + r.pvResidualIncome + r.pvTerminalValue,
      6,
    );
  });
});

/* ------------------------------------------------------------------ */
/* 6. Exporters — CSV builders and export → re-import round-trip       */
/* ------------------------------------------------------------------ */

describe('Exporters', () => {
  it('statementToCsv writes metadata, headers, labels and values', () => {
    const rows: StatementRow[] = [
      {
        id: 'nii',
        label: 'Net interest income',
        kind: 'formula',
        emphasis: 'subtotal',
        values: { FY2024: 68_500, FY2025: 72_000 },
        formula: 'interest income − interest expense',
      },
      {
        id: 'tax',
        label: 'Income tax expense, "provision"',
        kind: 'input',
        emphasis: 'normal',
        values: { FY2024: 12_000 },
        note: 'as reported',
      },
    ];
    const csv = statementToCsv(rows, ['FY2024', 'FY2025'], ['DEMONSTRATION dataset', 'USD m']);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('# DEMONSTRATION dataset');
    expect(lines[1]).toBe('# USD m');
    expect(lines[2]).toBe('Row,Kind,Formula / Note,FY2024,FY2025');
    expect(lines[3]).toBe('Net interest income,FORMULA,interest income − interest expense,68500,72000');
    // Comma + double-quote inside a label must be RFC-escaped and parse back.
    expect(lines[4]).toContain('"Income tax expense, ""provision"""');
    // A period with no value exports as an empty cell, not 0.
    expect(lines[4].endsWith(',12000,')).toBe(true);
  });

  it('observationsToCsv carries full source attribution', () => {
    const csv = observationsToCsv([observationFixture()]);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('ticker');
    expect(lines[0]).toContain('classification');
    expect(lines[0]).toContain('sourceName');
    expect(lines[0]).toContain('publicationDate');
    const cells = lines[1].split(',');
    expect(cells[0]).toBe('JPM');
    expect(cells[8]).toBe('REPORTED_ACTUAL'); // classification column
    expect(lines[1]).toContain('Filing, Section 7'); // source name survives escaping
  });

  it('round-trips exported observations CSV back through the importer', () => {
    const original = observationFixture();
    const csv = observationsToCsv([original]);
    const records = parseCsvText(csv);
    const preview = buildImportPreview(records, {
      ...OPTS,
      unit: original.unit,
      reportingBasis: original.reportingBasis,
      classification: 'REPORTED_ACTUAL',
    });
    expect(preview.valid).toHaveLength(1);
    const reimported = previewToObservations(preview)[0];
    expect(reimported.ticker).toBe(original.ticker);
    expect(reimported.metricId).toBe(original.metricId);
    expect(reimported.period).toBe(original.period);
    expect(reimported.value).toBe(original.value);
    expect(reimported.classification).toBe(original.classification);
    expect(reimported.source?.sourceName).toBe(original.source?.sourceName);
  });
});

function observationFixture(): FinancialObservation {
  return {
    id: 'obs-fixture',
    ticker: 'JPM',
    metricId: 'netIncome',
    metricLabel: 'Net income',
    period: 'FY2024',
    periodType: 'ACTUAL',
    value: 54_000,
    unit: 'USD_M',
    reportingBasis: 'GAAP',
    classification: 'REPORTED_ACTUAL',
    verification: 'USER_ATTESTED',
    source: {
      sourceName: 'Filing, Section 7',
      sourceUrl: 'https://example.org/filing',
    },
  };
}
