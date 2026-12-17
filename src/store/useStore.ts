/**
 * Global application store (Zustand + persist).
 * Holds settings, forecast assumptions, scenarios, imported observations,
 * peer/market data, valuation preferences and the research report draft.
 * Persisted to localStorage so user work survives navigation and refresh.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppSettings,
  FinancialObservation,
  ForecastAssumptions,
  FiscalPeriod,
  ScenarioAssumptions,
  ScenarioId,
} from '../types';
import { DEFAULT_SCENARIOS } from '../engine/scenarios';
import { DEFAULT_ASSUMPTIONS, DEFAULT_SETTINGS } from './defaults';
import { BUNDLED_SNAPSHOT } from '../data/real/bundled';
import { fetchLiveQuotes, fetchLiveSnapshot } from '../data/real/liveRefresh';
import type { SecSnapshot } from '../data/real/snapshot';

export { DEFAULT_ASSUMPTIONS, DEFAULT_SETTINGS };

/* ------------------------------------------------------------------ */
/* Real-data (SEC) state                                               */
/* ------------------------------------------------------------------ */

export type DataSource = 'DEMO' | 'SEC';
export type SecStatus = 'IDLE' | 'REFRESHING' | 'ERROR';

/** Provenance of the loaded SEC snapshot (bundled or live-refreshed). */
export interface SecMeta {
  schema: string;
  generatedAt: string;
  secRetrievedAt: string;
  priceRetrievedAt: string | null;
  companies: { ticker: string; cik: string; entityName: string }[];
  /** ticker → metricIds with no usable fact in the source. */
  gaps: Record<string, string[]>;
  notes: string[];
  priceNote: string;
}

const metaFromSnapshot = (s: SecSnapshot): SecMeta => ({
  schema: s.schema,
  generatedAt: s.generatedAt,
  secRetrievedAt: s.secRetrievedAt,
  priceRetrievedAt: s.priceRetrievedAt,
  companies: s.companies,
  gaps: s.gaps,
  notes: s.notes,
  priceNote: s.priceNote,
});

const peersFromSnapshot = (s: SecSnapshot): Record<string, PeerEntry> =>
  Object.fromEntries(s.peers.map((p) => [p.ticker, p]));

const PRICE_SOURCE = (s: SecSnapshot): string =>
  `Yahoo Finance (delayed end-of-day) via SEC snapshot ${s.generatedAt.slice(0, 10)}`;

/** Market price carried by a snapshot: the subject company's delayed quote. */
const priceFromSnapshot = (s: SecSnapshot): MarketPriceState => {
  const jpm = s.prices.find((p) => p.ticker === 'JPM');
  return jpm
    ? { value: jpm.price, asOf: jpm.asOf, source: PRICE_SOURCE(s) }
    : { value: null, asOf: null, source: null };
};

/** True when the current price came from a snapshot/quote feed (safe to replace). */
const isFeedPrice = (p: MarketPriceState): boolean =>
  p.value == null || (p.source != null && /snapshot|yahoo/i.test(p.source));

export interface PeerEntry {
  ticker: string;
  name: string;
  metrics: Record<string, number>;
  asOf?: string;
  sourceName?: string;
  sourceUrl?: string;
  imported: boolean;
}

export interface MarketPriceState {
  value: number | null;
  asOf: string | null;
  source: string | null;
}

export interface ReportSection {
  id: string;
  title: string;
  body: string;
}

export const REPORT_SECTIONS: ReportSection[] = [
  { id: 'summary', title: '1. Investment Summary', body: '' },
  { id: 'company', title: '2. Company Overview', body: '' },
  { id: 'segments', title: '3. Business Segments', body: '' },
  { id: 'industry', title: '4. Banking Industry Overview', body: '' },
  { id: 'historical', title: '5. Historical Financial Performance', body: '' },
  { id: 'profitability', title: '6. Revenue & Profitability Analysis', body: '' },
  { id: 'credit', title: '7. Credit Risk', body: '' },
  { id: 'capital', title: '8. Capital Adequacy', body: '' },
  { id: 'projections', title: '9. Financial Projections', body: '' },
  { id: 'valuation', title: '10. Valuation', body: '' },
  { id: 'peers', title: '11. Peer Comparison', body: '' },
  { id: 'scenarios', title: '12. Bull, Base and Bear Scenarios', body: '' },
  { id: 'risks', title: '13. Investment Risks', body: '' },
  { id: 'conclusion', title: '14. Conclusion', body: '' },
  { id: 'sources', title: '15. Data Sources & Disclosures', body: '' },
];

export interface ValuationWeights {
  ddm: number;
  residualIncome: number;
  pe: number;
  ptbv: number;
}

interface TerminalState {
  settings: AppSettings;
  assumptions: ForecastAssumptions;
  scenarios: Record<ScenarioId, ScenarioAssumptions>;
  activeScenario: ScenarioId;
  expenseMode: 'GROWTH' | 'EFFICIENCY_TARGET';
  provisionMode: 'COVERAGE_ROLL' | 'PROVISION_RATIO';
  observations: FinancialObservation[];
  peers: Record<string, PeerEntry>;
  includedPeers: string[];
  marketPrice: MarketPriceState;
  valuationMethod: 'DDM' | 'RESIDUAL_INCOME' | 'RELATIVE';
  valuationWeights: ValuationWeights | null;
  report: ReportSection[];
  reportSavedAt: string | null;
  creditCommentary: string;
  selectedPeriod: FiscalPeriod;

  /* real-data (SEC) state — derived from the bundled snapshot, never persisted */
  dataSource: DataSource;
  secObservations: FinancialObservation[];
  secPeers: Record<string, PeerEntry>;
  secMeta: SecMeta | null;
  secStatus: SecStatus;
  secError: string | null;

  /* actions */
  updateSettings: (patch: Partial<AppSettings>) => void;
  setAssumption: (key: keyof ForecastAssumptions, value: number) => void;
  setAssumptions: (patch: Partial<ForecastAssumptions>) => void;
  resetAssumptions: () => void;
  setScenarioParam: (id: ScenarioId, key: keyof ScenarioAssumptions, value: number) => void;
  resetScenarios: () => void;
  setActiveScenario: (id: ScenarioId) => void;
  setExpenseMode: (m: 'GROWTH' | 'EFFICIENCY_TARGET') => void;
  setProvisionMode: (m: 'COVERAGE_ROLL' | 'PROVISION_RATIO') => void;
  addObservations: (rows: FinancialObservation[]) => void;
  removeObservation: (id: string) => void;
  clearObservations: () => void;
  upsertPeer: (entry: PeerEntry) => void;
  removePeer: (ticker: string) => void;
  togglePeer: (ticker: string) => void;
  setMarketPrice: (p: MarketPriceState) => void;
  setValuationMethod: (m: 'DDM' | 'RESIDUAL_INCOME' | 'RELATIVE') => void;
  setValuationWeights: (w: ValuationWeights | null) => void;
  setReportSection: (id: string, body: string) => void;
  markReportSaved: () => void;
  setCreditCommentary: (text: string) => void;
  setSelectedPeriod: (p: FiscalPeriod) => void;
  setDataSource: (d: DataSource) => void;
  /** Replace the SEC dataset with a (bundled or freshly fetched) snapshot. */
  applySecSnapshot: (snap: SecSnapshot) => void;
  /** Live-refresh from SEC EDGAR through the same-origin proxy. */
  refreshSec: () => Promise<void>;
  /** Live-refresh market quotes only (fast, ~1s) through /yahoo proxy. */
  refreshQuotes: () => Promise<void>;
  exportModelJson: () => string;
  importModelJson: (json: string) => { ok: boolean; error?: string };
  resetAll: () => void;
}

const initialReport = (): ReportSection[] => REPORT_SECTIONS.map((s) => ({ ...s }));

/**
 * Peer universe for display/computation: in SEC mode the bundled filing-based
 * peers are the base and any user-edited peer entry wins over them; in
 * demonstration mode only user entries exist.
 */
export const selectMergedPeers = (s: TerminalState): Record<string, PeerEntry> =>
  s.dataSource === 'SEC' ? { ...s.secPeers, ...s.peers } : s.peers;

export const useStore = create<TerminalState>()(
  persist(
    (set, get) => ({
      settings: { ...DEFAULT_SETTINGS },
      assumptions: { ...DEFAULT_ASSUMPTIONS },
      scenarios: {
        BULL: { ...DEFAULT_SCENARIOS.BULL },
        BASE: { ...DEFAULT_SCENARIOS.BASE },
        BEAR: { ...DEFAULT_SCENARIOS.BEAR },
      },
      activeScenario: 'BASE',
      expenseMode: 'GROWTH',
      provisionMode: 'COVERAGE_ROLL',
      observations: [],
      peers: {},
      includedPeers: [...DEFAULT_SETTINGS.defaultPeers],
      marketPrice: priceFromSnapshot(BUNDLED_SNAPSHOT),
      valuationMethod: 'DDM',
      valuationWeights: null,
      report: initialReport(),
      reportSavedAt: null,
      creditCommentary: '',
      selectedPeriod: 'FY2025',

      /* Real data by default: the bundled SEC snapshot ships with the build. */
      dataSource: 'SEC',
      secObservations: BUNDLED_SNAPSHOT.observations,
      secPeers: peersFromSnapshot(BUNDLED_SNAPSHOT),
      secMeta: metaFromSnapshot(BUNDLED_SNAPSHOT),
      secStatus: 'IDLE',
      secError: null,

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setAssumption: (key, value) =>
        set((s) => ({
          assumptions: { ...s.assumptions, [key]: Number.isFinite(value) ? value : s.assumptions[key] },
        })),
      setAssumptions: (patch) => set((s) => ({ assumptions: { ...s.assumptions, ...patch } })),
      resetAssumptions: () => set({ assumptions: { ...DEFAULT_ASSUMPTIONS } }),
      setScenarioParam: (id, key, value) =>
        set((s) => ({
          scenarios: {
            ...s.scenarios,
            [id]: { ...s.scenarios[id], [key]: Number.isFinite(value) ? value : s.scenarios[id][key] },
          },
        })),
      resetScenarios: () =>
        set({
          scenarios: {
            BULL: { ...DEFAULT_SCENARIOS.BULL },
            BASE: { ...DEFAULT_SCENARIOS.BASE },
            BEAR: { ...DEFAULT_SCENARIOS.BEAR },
          },
        }),
      setActiveScenario: (id) => set({ activeScenario: id }),
      setExpenseMode: (m) => set({ expenseMode: m }),
      setProvisionMode: (m) => set({ provisionMode: m }),
      addObservations: (rows) =>
        set((s) => {
          const key = (o: FinancialObservation) => `${o.ticker}|${o.metricId}|${o.period}`;
          const index = new Map(s.observations.map((o) => [key(o), o]));
          for (const r of rows) index.set(key(r), r); // duplicate detection: latest wins
          return { observations: Array.from(index.values()) };
        }),
      removeObservation: (id) => set((s) => ({ observations: s.observations.filter((o) => o.id !== id) })),
      clearObservations: () => set({ observations: [] }),
      upsertPeer: (entry) => set((s) => ({ peers: { ...s.peers, [entry.ticker]: entry } })),
      removePeer: (ticker) =>
        set((s) => {
          const peers = { ...s.peers };
          delete peers[ticker];
          return { peers, includedPeers: s.includedPeers.filter((t) => t !== ticker) };
        }),
      togglePeer: (ticker) =>
        set((s) => ({
          includedPeers: s.includedPeers.includes(ticker)
            ? s.includedPeers.filter((t) => t !== ticker)
            : [...s.includedPeers, ticker],
        })),
      setMarketPrice: (p) => set({ marketPrice: p }),
      setValuationMethod: (m) => set({ valuationMethod: m }),
      setValuationWeights: (w) => set({ valuationWeights: w }),
      setReportSection: (id, body) =>
        set((s) => ({ report: s.report.map((r) => (r.id === id ? { ...r, body } : r)) })),
      markReportSaved: () => set({ reportSavedAt: new Date().toISOString() }),
      setCreditCommentary: (text) => set({ creditCommentary: text }),
      setSelectedPeriod: (p) => set({ selectedPeriod: p }),
      setDataSource: (d) => set({ dataSource: d }),

      applySecSnapshot: (snap) =>
        set((s) => {
          const jpm = snap.prices.find((p) => p.ticker === 'JPM');
          const marketPrice =
            jpm && isFeedPrice(s.marketPrice)
              ? { value: jpm.price, asOf: jpm.asOf, source: PRICE_SOURCE(snap) }
              : s.marketPrice;
          return {
            secObservations: snap.observations,
            secPeers: peersFromSnapshot(snap),
            secMeta: metaFromSnapshot(snap),
            secStatus: 'IDLE',
            secError: null,
            marketPrice,
          };
        }),

      refreshSec: async () => {
        if (get().secStatus === 'REFRESHING') return;
        set({ secStatus: 'REFRESHING', secError: null });
        try {
          const snap = await fetchLiveSnapshot();
          get().applySecSnapshot(snap);
        } catch (err) {
          set({
            secStatus: 'ERROR',
            secError:
              (err instanceof Error ? err.message : String(err)) +
              ' — the bundled snapshot stays in force until a refresh succeeds.',
          });
        }
      },
      refreshQuotes: async () => {
        if (get().secStatus === 'REFRESHING') return;
        set({ secStatus: 'REFRESHING', secError: null });
        try {
          const prices = await fetchLiveQuotes();
          const jpm = prices.find((p) => p.ticker === 'JPM');
          const priceMap = new Map(prices.map((p) => [p.ticker, p]));
          set((s) => {
            const nextPeers: Record<string, PeerEntry> = { ...s.secPeers };
            for (const [ticker, peer] of Object.entries(nextPeers)) {
              const q = priceMap.get(ticker);
              if (q) {
                nextPeers[ticker] = {
                  ...peer,
                  metrics: { ...peer.metrics, sharePrice: q.price },
                  asOf: q.asOf,
                };
              }
            }
            return {
              secPeers: nextPeers,
              secStatus: 'IDLE',
              secError: null,
              marketPrice: jpm
                ? {
                    value: jpm.price,
                    asOf: jpm.asOf,
                    source: `Yahoo Finance (live delayed quote ${jpm.asOf})`,
                  }
                : s.marketPrice,
              secMeta: s.secMeta
                ? {
                    ...s.secMeta,
                    priceRetrievedAt: new Date().toISOString().slice(0, 10),
                  }
                : null,
            };
          });
        } catch (err) {
          set({
            secStatus: 'ERROR',
            secError: err instanceof Error ? err.message : String(err),
          });
        }
      },

      exportModelJson: () => {
        const s = get();
        return JSON.stringify(
          {
            schema: 'jr-terminal-model/v1',
            exportedAt: new Date().toISOString(),
            settings: s.settings,
            assumptions: s.assumptions,
            scenarios: s.scenarios,
            activeScenario: s.activeScenario,
            expenseMode: s.expenseMode,
            provisionMode: s.provisionMode,
            observations: s.observations,
            peers: s.peers,
            includedPeers: s.includedPeers,
            marketPrice: s.marketPrice,
            valuationMethod: s.valuationMethod,
            valuationWeights: s.valuationWeights,
            report: s.report,
            creditCommentary: s.creditCommentary,
            selectedPeriod: s.selectedPeriod,
          },
          null,
          2,
        );
      },
      importModelJson: (json) => {
        try {
          const data = JSON.parse(json);
          if (!data || typeof data !== 'object' || data.schema !== 'jr-terminal-model/v1') {
            return { ok: false, error: 'Unrecognised model file (expected schema jr-terminal-model/v1).' };
          }
          set((s) => ({
            settings: { ...s.settings, ...(data.settings ?? {}) },
            assumptions: { ...s.assumptions, ...(data.assumptions ?? {}) },
            scenarios: { ...s.scenarios, ...(data.scenarios ?? {}) },
            activeScenario: (data.activeScenario as ScenarioId) ?? s.activeScenario,
            expenseMode: data.expenseMode ?? s.expenseMode,
            provisionMode: data.provisionMode ?? s.provisionMode,
            observations: Array.isArray(data.observations) ? data.observations : s.observations,
            peers: data.peers ?? s.peers,
            includedPeers: Array.isArray(data.includedPeers) ? data.includedPeers : s.includedPeers,
            marketPrice: data.marketPrice ?? s.marketPrice,
            valuationMethod: data.valuationMethod ?? s.valuationMethod,
            valuationWeights: data.valuationWeights ?? s.valuationWeights,
            report: Array.isArray(data.report) && data.report.length > 0 ? data.report : s.report,
            creditCommentary: typeof data.creditCommentary === 'string' ? data.creditCommentary : s.creditCommentary,
            selectedPeriod: data.selectedPeriod ?? s.selectedPeriod,
          }));
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON.' };
        }
      },
      resetAll: () =>
        set((s) => ({
          settings: { ...DEFAULT_SETTINGS },
          assumptions: { ...DEFAULT_ASSUMPTIONS },
          scenarios: {
            BULL: { ...DEFAULT_SCENARIOS.BULL },
            BASE: { ...DEFAULT_SCENARIOS.BASE },
            BEAR: { ...DEFAULT_SCENARIOS.BEAR },
          },
          activeScenario: 'BASE',
          expenseMode: 'GROWTH',
          provisionMode: 'COVERAGE_ROLL',
          observations: [],
          peers: {},
          includedPeers: [...DEFAULT_SETTINGS.defaultPeers],
          marketPrice: priceFromSnapshot(BUNDLED_SNAPSHOT),
          valuationMethod: 'DDM',
          valuationWeights: null,
          report: initialReport(),
          reportSavedAt: null,
          creditCommentary: '',
          selectedPeriod: 'FY2025',
          // sec* state and dataSource are untouched: they are not user data.
          secError: null,
          secStatus: 'IDLE' as SecStatus,
          dataSource: s.dataSource,
        })),
    }),
    {
      name: 'jr-terminal-store',
      version: 1,
      /**
       * SEC state is derived from the bundled snapshot (or a live refresh) and
       * must never be persisted: a stale localStorage copy would silently
       * override newer shipped data. Only user-authored state is stored.
       */
      partialize: (s) => ({
        settings: s.settings,
        assumptions: s.assumptions,
        scenarios: s.scenarios,
        activeScenario: s.activeScenario,
        expenseMode: s.expenseMode,
        provisionMode: s.provisionMode,
        observations: s.observations,
        peers: s.peers,
        includedPeers: s.includedPeers,
        marketPrice: s.marketPrice,
        valuationMethod: s.valuationMethod,
        valuationWeights: s.valuationWeights,
        report: s.report,
        reportSavedAt: s.reportSavedAt,
        creditCommentary: s.creditCommentary,
        selectedPeriod: s.selectedPeriod,
        dataSource: s.dataSource,
      }),
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<TerminalState>) } as TerminalState;
        // A legacy store persisted a null price: fall back to the snapshot quote.
        if (merged.marketPrice.value == null && current.marketPrice.value != null) {
          merged.marketPrice = current.marketPrice;
        }
        return merged;
      },
    },
  ),
);
