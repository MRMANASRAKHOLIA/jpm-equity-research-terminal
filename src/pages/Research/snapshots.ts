/**
 * Data-snapshot builder for the research report.
 *
 * Each report section can append a plain-text block of the CURRENT model
 * figures relevant to that section. Every value comes from useModel() /
 * the store — nothing here invents a number.
 */

import type { useFormat } from '../../store/useModel';
import type { Model } from '../../engine/dataset';
import { inputOrNull } from '../../engine/dataset';
import type {
  FinancialObservation,
  ForecastAssumptions,
  ScenarioAssumptions,
  ScenarioId,
} from '../../types';
import type { PeerEntry } from '../../store/useStore';
import { computeDdm } from '../../engine/dividendDiscount';
import { computeResidualIncome } from '../../engine/residualIncome';
import { median } from '../../engine/relativeValuation';
import { safeGrowth } from '../../utils/format';
import { DEMO_DATA_NOTICE } from '../../data/demo/demoData';

type Fmt = ReturnType<typeof useFormat>;

export interface SnapshotItem {
  label: string;
  value: string;
}

export interface SnapshotCtx {
  model: Model;
  fmt: Fmt;
  scenarios: Record<ScenarioId, ScenarioAssumptions>;
  activeScenario: ScenarioId;
  assumptions: ForecastAssumptions;
  peers: Record<string, PeerEntry>;
  includedPeers: string[];
  marketPrice: number | null;
  observations: FinancialObservation[];
  /** SEC filing observations (present in real-data mode). */
  secObservations?: FinancialObservation[];
  /** Active data source, for provenance wording. */
  dataSource?: 'DEMO' | 'SEC';
}

/** DDM + residual-income cross-check using the active scenario's Ke / g. */
function valuationItems(ctx: SnapshotCtx): SnapshotItem[] {
  const { fmt, model, scenarios, activeScenario, marketPrice } = ctx;
  const scenario = scenarios[activeScenario];
  const forecastPeriods = ['FY2027E', 'FY2028E', 'FY2029E', 'FY2030E', 'FY2031E'] as const;
  const rows = forecastPeriods.map((p) => model.resolved[p]).filter(Boolean);
  const items: SnapshotItem[] = [];

  if (rows.length > 0) {
    const dividendsPerShare = rows.map((r) =>
      r.inputs.dilutedWeightedAvgShares > 0
        ? Math.max(0, -r.inputs.dividendsPaid) / r.inputs.dilutedWeightedAvgShares
        : 0,
    );
    const ddm = computeDdm({
      dividendsPerShare,
      costOfEquity: scenario.costOfEquity,
      terminalGrowth: scenario.terminalGrowth,
    });
    items.push({
      label: `DDM value per share (${activeScenario} scenario)`,
      value: ddm.valid ? fmt.usd(ddm.valuePerShare) : `not computable — ${ddm.errors[0] ?? 'engine error'}`,
    });

    const base = model.resolved['FY2026E'] ?? model.resolved['FY2025'];
    if (base) {
      const ri = computeResidualIncome({
        currentCommonBookValue: base.derived.balance.commonEquity,
        netIncomeToCommon: rows.map((r) => r.derived.income.netIncomeToCommon),
        dividendsToCommon: rows.map((r) => Math.max(0, -r.inputs.dividendsPaid)),
        costOfEquity: scenario.costOfEquity,
        terminalGrowth: scenario.terminalGrowth,
        sharesOutstanding: base.inputs.commonSharesOutstanding,
      });
      items.push({
        label: 'Residual income value per share',
        value: ri.valid ? fmt.usd(ri.valuePerShare) : `not computable — ${ri.errors[0] ?? 'engine error'}`,
      });
    }
  }

  items.push(
    { label: 'Cost of equity (active scenario)', value: fmt.pct(scenario.costOfEquity) },
    { label: 'Terminal growth (active scenario)', value: fmt.pct(scenario.terminalGrowth) },
    {
      label: 'Market price (user-entered)',
      value: marketPrice != null ? fmt.usd(marketPrice) : 'not entered — set on the Peers page',
    },
  );
  return items;
}

/** Median peer multiples when peers with metrics are included. */
function peerItems(ctx: SnapshotCtx): SnapshotItem[] {
  const { fmt, peers, includedPeers } = ctx;
  const included = includedPeers.map((t) => peers[t]).filter((p): p is PeerEntry => Boolean(p));
  if (included.length === 0) {
    return [
      {
        label: 'Peer data',
        value: 'No peer data imported — add peers on the Peers page or import observations on Settings.',
      },
    ];
  }

  const keys = new Set<string>();
  for (const p of included) {
    for (const [k, v] of Object.entries(p.metrics)) {
      if (typeof v === 'number' && Number.isFinite(v)) keys.add(k);
    }
  }
  if (keys.size === 0) {
    return [
      { label: 'Peer records', value: `${included.length} included, but no numeric metrics loaded yet.` },
      { label: 'Tickers', value: included.map((p) => p.ticker).join(', ') },
    ];
  }

  const items: SnapshotItem[] = [{ label: 'Peers included', value: `${included.length} — ${included.map((p) => p.ticker).join(', ')}` }];
  for (const key of Array.from(keys).sort()) {
    const values = included.map((p) => p.metrics[key]).filter((v): v is number => typeof v === 'number');
    const m = median(values);
    const formatted = m == null ? '—' : /pe|pb/i.test(key) ? fmt.mult(m) : fmt.num(m);
    items.push({ label: `Median ${key} (${values.length} peers)`, value: formatted });
  }
  return items;
}

/**
 * Plain-text label/value pairs for a report section, formatted with the
 * user's display settings. Returns a short "no data" note when the model
 * has no resolved periods.
 */
export function buildSectionSnapshot(sectionId: string, ctx: SnapshotCtx): SnapshotItem[] {
  const { fmt, model } = ctx;
  const fy21 = model.resolved['FY2021'];
  const fy25 = model.resolved['FY2025'];
  const f31 = model.resolved['FY2031E'];
  const last = model.resolved['FY2026E'] ?? fy25;

  if (!fy25) {
    return [{ label: 'Model', value: 'No resolved periods available — model could not be built.' }];
  }

  switch (sectionId) {
    case 'summary':
      return [
        { label: 'Total net revenue FY2025', value: fmt.num(fy25.derived.income.totalNetRevenue) },
        { label: 'Net income FY2025', value: fmt.num(fy25.derived.income.netIncome) },
        { label: 'Diluted EPS FY2025', value: fmt.usd(fy25.derived.income.dilutedEps) },
        { label: 'Return on common equity FY2025', value: fmt.pct(fy25.derived.returnOnCommonEquity) },
        { label: 'CET1 ratio FY2025', value: fmt.pct(fy25.derived.cet1Ratio) },
      ];

    case 'company':
      return [
        { label: 'Total assets FY2025', value: fmt.num(fy25.derived.balance.totalAssets) },
        { label: 'Total deposits FY2025', value: fmt.num(fy25.inputs.deposits) },
        { label: 'Total loans FY2025', value: fmt.num(fy25.inputs.loans) },
        { label: 'Common shares outstanding FY2025', value: `${fmt.num(fy25.inputs.commonSharesOutstanding)} m` },
        { label: 'Deposits / loans FY2025', value: fy25.inputs.loans > 0 ? fmt.mult(fy25.inputs.deposits / fy25.inputs.loans, 2) : '—' },
      ];

    case 'segments': {
      const segments = fy25.segments ?? [];
      if (segments.length === 0) return [{ label: 'Segments', value: 'No segment data for FY2025.' }];
      const items: SnapshotItem[] = [{ label: 'Basis', value: 'MANAGED — segment rows never add to GAAP consolidated totals.' }];
      for (const s of segments) {
        items.push(
          { label: `${s.label} — net revenue (managed)`, value: fmt.num(s.netRevenue) },
          { label: `${s.label} — net income (managed)`, value: fmt.num(s.netIncome) },
        );
      }
      return items;
    }

    case 'industry': {
      const prev = model.resolved['FY2024'];
      const items: SnapshotItem[] = [
        { label: 'Net yield (NIM) FY2025', value: fmt.pct(fy25.derived.netYield) },
        { label: 'Efficiency ratio FY2025', value: fmt.pct(fy25.derived.income.efficiencyRatio) },
      ];
      if (prev) {
        items.push(
          { label: 'Loan growth FY2024 → FY2025', value: fmt.pct(safeGrowth(fy25.inputs.loans, prev.inputs.loans)) },
          { label: 'Deposit growth FY2024 → FY2025', value: fmt.pct(safeGrowth(fy25.inputs.deposits, prev.inputs.deposits)) },
        );
      }
      return items;
    }

    case 'historical': {
      const items: SnapshotItem[] = [];
      if (fy21) {
        items.push(
          { label: 'Total net revenue FY2021', value: fmt.num(fy21.derived.income.totalNetRevenue) },
          { label: 'Total net revenue FY2021 → FY2025 growth', value: fmt.pct(safeGrowth(fy25.derived.income.totalNetRevenue, fy21.derived.income.totalNetRevenue)) },
          { label: 'Net income FY2021', value: fmt.num(fy21.derived.income.netIncome) },
        );
      }
      items.push(
        { label: 'Total net revenue FY2025', value: fmt.num(fy25.derived.income.totalNetRevenue) },
        { label: 'Net income FY2025', value: fmt.num(fy25.derived.income.netIncome) },
      );
      if (fy21) items.push({ label: 'Net income FY2021 → FY2025 growth', value: fmt.pct(safeGrowth(fy25.derived.income.netIncome, fy21.derived.income.netIncome)) });
      return items;
    }

    case 'profitability':
      return [
        { label: 'Net interest income FY2025', value: fmt.num(fy25.derived.netInterestIncome) },
        { label: 'Total noninterest revenue FY2025', value: fmt.num(fy25.derived.noninterestRevenue) },
        { label: 'Pre-provision net revenue FY2025', value: fmt.num(fy25.derived.income.preProvisionNetRevenue) },
        { label: 'Efficiency ratio FY2025', value: fmt.pct(fy25.derived.income.efficiencyRatio) },
        { label: 'Return on common equity FY2025', value: fmt.pct(fy25.derived.returnOnCommonEquity) },
      ];

    case 'credit':
      return [
        { label: 'Net charge-off rate FY2025', value: fmt.pct(fy25.derived.ncoRate) },
        { label: 'NPL ratio FY2025', value: fmt.pct(fy25.derived.nplRatio) },
        { label: 'Allowance / loans FY2025', value: fmt.pct(fy25.derived.allowanceCoverage) },
        { label: 'Provision for credit losses FY2025', value: fmt.num(inputOrNull(fy25, 'provisionForCreditLosses')) },
        { label: 'Gross charge-offs FY2025', value: fmt.num(inputOrNull(fy25, 'grossChargeOffs')) },
        { label: 'Recoveries FY2025', value: fmt.num(inputOrNull(fy25, 'recoveries')) },
      ];

    case 'capital':
      return [
        { label: 'CET1 ratio FY2025', value: fmt.pct(fy25.derived.cet1Ratio) },
        { label: 'Tangible book value per share FY2025', value: fmt.usd(fy25.derived.tbvps) },
        { label: 'Book value per share FY2025', value: fmt.usd(fy25.derived.bookValuePerShare) },
        { label: 'CET1 capital FY2025', value: fmt.num(inputOrNull(fy25, 'cet1Capital')) },
        { label: 'Risk-weighted assets FY2025', value: fmt.num(inputOrNull(fy25, 'riskWeightedAssets')) },
        {
          label: 'Liquidity coverage ratio FY2025',
          value: (() => {
            const lcr = inputOrNull(fy25, 'liquidityCoverageRatio');
            return lcr != null ? fmt.pct(lcr / 100) : 'not exposed by the SEC source';
          })(),
        },
      ];

    case 'projections': {
      const items: SnapshotItem[] = [];
      const first = model.resolved['FY2027E'];
      if (first) {
        items.push(
          { label: 'FY2027E total net revenue', value: fmt.num(first.derived.income.totalNetRevenue) },
          { label: 'FY2027E net income', value: fmt.num(first.derived.income.netIncome) },
          { label: 'FY2027E diluted EPS', value: fmt.usd(first.derived.income.dilutedEps) },
        );
      }
      if (f31) {
        items.push(
          { label: 'FY2031E total net revenue', value: fmt.num(f31.derived.income.totalNetRevenue) },
          { label: 'FY2031E net income', value: fmt.num(f31.derived.income.netIncome) },
          { label: 'FY2031E diluted EPS', value: fmt.usd(f31.derived.income.dilutedEps) },
        );
      }
      items.push(
        { label: 'Loan growth assumption', value: fmt.pct(ctx.assumptions.loanGrowth) },
        { label: 'Efficiency ratio assumption', value: fmt.pct(ctx.assumptions.efficiencyRatio) },
      );
      return items;
    }

    case 'valuation':
      return valuationItems(ctx);

    case 'peers':
      return peerItems(ctx);

    case 'scenarios': {
      const s = ctx.scenarios[ctx.activeScenario];
      return [
        { label: 'Active scenario', value: `${s.id} — ${s.label}` },
        { label: 'Loan growth', value: fmt.pct(s.loanGrowth) },
        { label: 'Deposit growth', value: fmt.pct(s.depositGrowth) },
        { label: 'Net interest margin', value: fmt.pct(s.netInterestMargin) },
        { label: 'Credit loss rate', value: fmt.pct(s.creditLossRate) },
        { label: 'Cost of equity', value: fmt.pct(s.costOfEquity) },
        { label: 'Terminal growth', value: fmt.pct(s.terminalGrowth) },
      ];
    }

    case 'risks':
      return [
        { label: 'Net charge-off rate assumption', value: fmt.pct(ctx.assumptions.netChargeOffRate) },
        { label: 'NPL ratio assumption', value: fmt.pct(ctx.assumptions.nplRatio) },
        { label: 'Provision / loans assumption', value: fmt.pct(ctx.assumptions.provisionToLoans) },
        { label: 'CET1 target assumption', value: fmt.pct(ctx.assumptions.cet1Ratio) },
        { label: 'Net interest margin assumption', value: fmt.pct(ctx.assumptions.netInterestMargin) },
        { label: 'Model warnings', value: model.warnings.length > 0 ? `${model.warnings.length} — first: ${model.warnings[0]}` : 'none' },
      ];

    case 'conclusion': {
      const items: SnapshotItem[] = [
        { label: 'Net income FY2025', value: fmt.num(fy25.derived.income.netIncome) },
        { label: 'Diluted EPS FY2025', value: fmt.usd(fy25.derived.income.dilutedEps) },
      ];
      items.push(...valuationItems(ctx));
      items.push({ label: 'Forecast horizon', value: 'FY2027E – FY2031E' });
      return items;
    }

    case 'sources': {
      const sec = ctx.secObservations ?? [];
      const all = ctx.dataSource === 'SEC' ? [...sec, ...ctx.observations] : ctx.observations;
      const sources = new Set(
        all.map((o) => o.source?.sourceName).filter((n): n is string => Boolean(n)),
      );
      const items: SnapshotItem[] = [
        {
          label: ctx.dataSource === 'SEC' ? 'SEC filing observations' : 'Imported observations',
          value: ctx.dataSource === 'SEC'
            ? `${sec.length} filing records (+${ctx.observations.length} user-imported)`
            : String(ctx.observations.length),
        },
        { label: 'Distinct cited sources', value: sources.size > 0 ? Array.from(sources).join(' | ') : 'none imported yet' },
        {
          label: 'FY2025 input provenance',
          value: fy25.isDemo
            ? 'Demonstration dataset (synthetic)'
            : ctx.dataSource === 'SEC'
              ? 'SEC EDGAR XBRL companyfacts filings (+ any user-imported overrides)'
              : 'Imported / user-entered data present',
        },
      ];
      if (fy25.isDemo) items.push({ label: 'Demonstration notice', value: DEMO_DATA_NOTICE });
      if (last) items.push({ label: 'Latest resolved period', value: last.period });
      return items;
    }

    default:
      return [{ label: 'Snapshot', value: `No snapshot map for section "${sectionId}".` }];
  }
}
