/**
 * DCF module state (Zustand + persist, key: jr-terminal-dcf).
 *
 * Holds every editable assumption of the conventional FCFF/WACC valuation:
 * subject/base inputs, per-year projection drivers, WACC inputs, terminal
 * method, equity bridge, dependence threshold and per-section source notes.
 * All values are user assumptions — the engine derives every output.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DcfYearAssumptions, TerminalMethod, WaccInput, DcfBridgeInput } from '../engine/dcf';

export const DEFAULT_DCF_YEARS: DcfYearAssumptions[] = [
  { revenueGrowth: 0.04, ebitMargin: 0.22, taxRate: 0.21, daPctOfRevenue: 0.03, capexPctOfRevenue: 0.035, nwcPctOfRevenue: 0.08 },
  { revenueGrowth: 0.04, ebitMargin: 0.225, taxRate: 0.21, daPctOfRevenue: 0.03, capexPctOfRevenue: 0.035, nwcPctOfRevenue: 0.08 },
  { revenueGrowth: 0.035, ebitMargin: 0.23, taxRate: 0.21, daPctOfRevenue: 0.03, capexPctOfRevenue: 0.035, nwcPctOfRevenue: 0.08 },
  { revenueGrowth: 0.035, ebitMargin: 0.23, taxRate: 0.21, daPctOfRevenue: 0.03, capexPctOfRevenue: 0.035, nwcPctOfRevenue: 0.08 },
  { revenueGrowth: 0.03, ebitMargin: 0.235, taxRate: 0.21, daPctOfRevenue: 0.03, capexPctOfRevenue: 0.035, nwcPctOfRevenue: 0.08 },
];

export const DEFAULT_DCF_WACC: WaccInput = {
  riskFreeRate: 0.0425,
  beta: 1.05,
  equityRiskPremium: 0.055,
  preTaxCostOfDebt: 0.0525,
  taxRate: 0.21,
  marketValueOfEquity: 120_000,
  marketValueOfDebt: 30_000,
};

export const DEFAULT_DCF_BRIDGE: DcfBridgeInput = {
  marketValueOfDebt: 30_000,
  preferredEquity: 0,
  nonControllingInterests: 0,
  cashAndNonOperating: 5_000,
  dilutedShares: 2_750,
};

export type DcfSourceKey = 'projections' | 'wacc' | 'terminal' | 'bridge';

export interface DcfSources extends Record<DcfSourceKey, string> {
  projections: string;
  wacc: string;
  terminal: string;
  bridge: string;
}

export const DEFAULT_DCF_SOURCES: DcfSources = {
  projections: '',
  wacc: '',
  terminal: '',
  bridge: '',
};

export interface DcfState {
  subjectName: string;
  /** Base-year revenue, USD millions. */
  baseRevenue: number;
  /** Reference note for the base revenue figure (source field). */
  baseRevenueSource: string;
  baseNwcPct: number;
  years: DcfYearAssumptions[];
  wacc: WaccInput;
  terminalMethod: TerminalMethod;
  perpetualGrowth: number;
  exitMultiple: number;
  /** TV dependence warning threshold (0.75 = 75%), user configurable. */
  tvDependenceThreshold: number;
  bridge: DcfBridgeInput;
  sources: DcfSources;

  /* actions */
  setSubjectName: (v: string) => void;
  setBaseRevenue: (v: number) => void;
  setBaseRevenueSource: (v: string) => void;
  setBaseNwcPct: (v: number) => void;
  setYearAssumption: (index: number, key: keyof DcfYearAssumptions, value: number) => void;
  resetYears: () => void;
  setWaccParam: (key: keyof WaccInput, value: number) => void;
  setTerminalMethod: (m: TerminalMethod) => void;
  setTerminalParam: (key: 'perpetualGrowth' | 'exitMultiple' | 'tvDependenceThreshold', value: number) => void;
  setBridgeParam: (key: keyof DcfBridgeInput, value: number) => void;
  setSource: (key: DcfSourceKey, value: string) => void;
  resetDcf: () => void;
}

const finite = (value: number, fallback: number): number => (Number.isFinite(value) ? value : fallback);

export const useDcfStore = create<DcfState>()(
  persist(
    (set) => ({
      subjectName: 'Illustrative Co. (non-financial template)',
      baseRevenue: 100_000,
      baseRevenueSource: 'Illustrative default — replace with the subject company’s reported base-year revenue.',
      baseNwcPct: 0.08,
      years: DEFAULT_DCF_YEARS.map((y) => ({ ...y })),
      wacc: { ...DEFAULT_DCF_WACC },
      terminalMethod: 'GORDON',
      perpetualGrowth: 0.025,
      exitMultiple: 10,
      tvDependenceThreshold: 0.75,
      bridge: { ...DEFAULT_DCF_BRIDGE },
      sources: { ...DEFAULT_DCF_SOURCES },

      setSubjectName: (v) => set({ subjectName: v }),
      setBaseRevenue: (v) => set({ baseRevenue: finite(v, 0) }),
      setBaseRevenueSource: (v) => set({ baseRevenueSource: v }),
      setBaseNwcPct: (v) => set({ baseNwcPct: finite(v, 0) }),
      setYearAssumption: (index, key, value) =>
        set((s) => {
          if (index < 0 || index >= s.years.length || !Number.isFinite(value)) return s;
          const years = s.years.map((y, i) => (i === index ? { ...y, [key]: value } : y));
          return { years };
        }),
      resetYears: () => set({ years: DEFAULT_DCF_YEARS.map((y) => ({ ...y })) }),
      setWaccParam: (key, value) =>
        set((s) => (Number.isFinite(value) ? { wacc: { ...s.wacc, [key]: value } } : s)),
      setTerminalMethod: (m) => set({ terminalMethod: m }),
      setTerminalParam: (key, value) =>
        set((s) => (Number.isFinite(value) ? { [key]: value } : s)),
      setBridgeParam: (key, value) =>
        set((s) => (Number.isFinite(value) ? { bridge: { ...s.bridge, [key]: value } } : s)),
      setSource: (key, value) => set((s) => ({ sources: { ...s.sources, [key]: value } })),
      resetDcf: () =>
        set({
          subjectName: 'Illustrative Co. (non-financial template)',
          baseRevenue: 100_000,
          baseRevenueSource: 'Illustrative default — replace with the subject company’s reported base-year revenue.',
          baseNwcPct: 0.08,
          years: DEFAULT_DCF_YEARS.map((y) => ({ ...y })),
          wacc: { ...DEFAULT_DCF_WACC },
          terminalMethod: 'GORDON',
          perpetualGrowth: 0.025,
          exitMultiple: 10,
          tvDependenceThreshold: 0.75,
          bridge: { ...DEFAULT_DCF_BRIDGE },
          sources: { ...DEFAULT_DCF_SOURCES },
        }),
    }),
    { name: 'jr-terminal-dcf', version: 1 },
  ),
);
