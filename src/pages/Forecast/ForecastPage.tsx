/**
 * Forecast module (route /forecast).
 *
 * FY2026E is an estimate built from nine-month actuals + an estimated Q4;
 * FY2027E–FY2031E are produced by the forecast engine from the editable
 * assumptions held in the global store. The UI only renders — all math lives
 * in src/engine.
 */
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import KpiCard from '../../components/ui/KpiCard';
import AssumptionInput from '../../components/ui/AssumptionInput';
import EmptyState from '../../components/ui/EmptyState';
import ClassificationBadge from '../../components/ui/ClassificationBadge';
import StatementTable from '../../components/tables/StatementTable';
import SortableTable, { type Column } from '../../components/tables/SortableTable';
import ChartCard from '../../components/charts/ChartCard';
import {
  AXIS_PROPS,
  CHART_COLORS,
  GRID_PROPS,
  LEGEND_PROPS,
  TOOLTIP_PROPS,
} from '../../components/charts/chartTheme';
import { useFormat, useModel } from '../../store/useModel';
import { useStore } from '../../store/useStore';
import { buildStatementRows } from '../../data/statementRows';
import { DEMO_DATASET } from '../../data/demo/demoData';
import { inputOrNull } from '../../engine/dataset';
import {
  derivePeriod,
  type DerivedStatements,
  type PeriodInputs,
} from '../../engine/forecasting';
import {
  DISCLAIMER,
  FORECAST_PERIODS,
  type DataClassification,
  type FiscalPeriod,
  type ForecastAssumptionKey,
  type StatementRow,
  type StatementType,
} from '../../types';

/* ------------------------------------------------------------------ */
/* Assumption editor specification                                     */
/* ------------------------------------------------------------------ */

interface AssumptionSpec {
  key: ForecastAssumptionKey;
  label: string;
  definition: string;
  /** growth: signed rate · ratio: level ratio · count: absolute number (millions) */
  kind: 'growth' | 'ratio' | 'count';
}

const ASSUMPTION_GROUPS: { name: string; items: AssumptionSpec[] }[] = [
  {
    name: 'Revenue',
    items: [
      {
        key: 'loanGrowth',
        label: 'Loan growth',
        kind: 'growth',
        definition:
          'Annual growth applied to period-end total loans. Drives average loans, which set net interest income and the provision base.',
      },
      {
        key: 'depositGrowth',
        label: 'Deposit growth',
        kind: 'growth',
        definition:
          'Annual growth applied to period-end total deposits. Deposits fund the balance sheet and set the interest-bearing funding mix.',
      },
      {
        key: 'interestEarningAssetGrowth',
        label: 'Interest-earning asset growth',
        kind: 'growth',
        definition:
          'Annual growth applied to the total interest-earning asset base (loans + securities + deposits with banks + trading assets); securities absorb the residual.',
      },
      {
        key: 'assetYield',
        label: 'Asset yield %',
        kind: 'ratio',
        definition:
          'Average annualised yield earned on interest-earning assets (interest income ÷ average interest-earning assets). Used to cross-check NIM against funding cost.',
      },
      {
        key: 'fundingCost',
        label: 'Funding cost %',
        kind: 'ratio',
        definition:
          'Average annualised cost of interest-bearing liabilities (interest expense ÷ average interest-bearing liabilities).',
      },
      {
        key: 'netInterestMargin',
        label: 'Net interest margin %',
        kind: 'ratio',
        definition:
          'Net interest income ÷ average interest-earning assets — the core spread the bank earns between assets and funding.',
      },
      {
        key: 'investmentBankingGrowth',
        label: 'Investment banking growth',
        kind: 'growth',
        definition: 'Annual growth applied to investment banking fee revenue (advisory and underwriting).',
      },
      {
        key: 'marketsGrowth',
        label: 'Markets growth',
        kind: 'growth',
        definition: 'Annual growth applied to markets revenue (trading and principal transactions).',
      },
      {
        key: 'assetManagementGrowth',
        label: 'Asset management growth',
        kind: 'growth',
        definition: 'Annual growth applied to asset and wealth management fees (management and performance fees).',
      },
      {
        key: 'otherNoninterestRevenueGrowth',
        label: 'Other noninterest revenue growth',
        kind: 'growth',
        definition:
          'Annual growth applied to fiduciary and other noninterest revenue (fees, commissions, treasury and lending-related income).',
      },
    ],
  },
  {
    name: 'Expense',
    items: [
      {
        key: 'compensationGrowth',
        label: 'Compensation growth',
        kind: 'growth',
        definition: 'Annual growth in compensation expense (salaries, incentives and benefits).',
      },
      {
        key: 'technologyGrowth',
        label: 'Technology growth',
        kind: 'growth',
        definition: 'Annual growth in technology expense (software, data centres, cloud and IT services).',
      },
      {
        key: 'occupancyGrowth',
        label: 'Occupancy growth',
        kind: 'growth',
        definition: 'Annual growth in occupancy expense (premises rent, maintenance and related costs).',
      },
      {
        key: 'otherOperatingGrowth',
        label: 'Other operating growth',
        kind: 'growth',
        definition:
          'Annual growth applied to professional services and other noninterest expense (legal, marketing, FDIC premium and general overhead).',
      },
      {
        key: 'efficiencyRatio',
        label: 'Efficiency ratio %',
        kind: 'ratio',
        definition:
          'Total noninterest expense ÷ total net revenue. Lower is better. Acts as a driver only in EFFICIENCY_TARGET mode; otherwise it is a monitored output.',
      },
    ],
  },
  {
    name: 'Credit',
    items: [
      {
        key: 'netChargeOffRate',
        label: 'Net charge-off rate',
        kind: 'ratio',
        definition:
          'Net charge-offs (gross charge-offs − recoveries) ÷ average loans, annualised. The realised credit loss rate charged against the portfolio.',
      },
      {
        key: 'provisionToLoans',
        label: 'Provision / loans',
        kind: 'ratio',
        definition:
          'Provision for credit losses ÷ average loans. Drives the income-statement credit charge directly in PROVISION_RATIO mode.',
      },
      {
        key: 'nplRatio',
        label: 'NPL ratio',
        kind: 'ratio',
        definition: 'Nonperforming loans ÷ total loans. Measures the share of the loan book that is not performing.',
      },
      {
        key: 'allowanceCoverage',
        label: 'Allowance coverage',
        kind: 'ratio',
        definition:
          'Allowance for credit losses ÷ total loans. The target reserve coverage the engine rolls the allowance toward in COVERAGE_ROLL mode.',
      },
    ],
  },
  {
    name: 'Capital',
    items: [
      {
        key: 'cet1Ratio',
        label: 'CET1 ratio',
        kind: 'ratio',
        definition:
          'Common equity Tier 1 capital ÷ risk-weighted assets. CET1 capital each forecast year is set to this ratio × projected RWA.',
      },
      {
        key: 'rwaGrowth',
        label: 'RWA growth',
        kind: 'growth',
        definition: 'Annual growth in risk-weighted assets; determines how much capital the bank must hold as it grows.',
      },
      {
        key: 'dividendPayoutRatio',
        label: 'Dividend payout ratio',
        kind: 'ratio',
        definition:
          'Common dividends ÷ net income to common shareholders. The share of earnings returned as cash dividends each year.',
      },
      {
        key: 'shareRepurchasePctOfEquity',
        label: 'Share repurchase % of equity',
        kind: 'ratio',
        definition:
          'Share repurchases as a percentage of prior-period common equity. Retired shares are repurchased at prior-period book value per share.',
      },
      {
        key: 'dilutedShareCount',
        label: 'Diluted share count (m)',
        kind: 'count',
        definition:
          'Diluted weighted-average share count in millions used for basic/diluted EPS in every forecast year.',
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* FY2026E estimate construction rows                                  */
/* ------------------------------------------------------------------ */

interface EstimateRow {
  label: string;
  definition: string;
  get: (derived: DerivedStatements, inputs: PeriodInputs) => number;
}

const ESTIMATE_ROWS: EstimateRow[] = [
  {
    label: 'Interest income',
    definition: 'Total interest earned on loans, securities and other interest-earning assets (flow, summed).',
    get: (_d, i) => i.interestIncome,
  },
  {
    label: 'Net interest income',
    definition: 'Interest income − interest expense (flow, summed).',
    get: (d) => d.netInterestIncome,
  },
  {
    label: 'Total noninterest revenue',
    definition:
      'Investment banking + markets + asset management + fiduciary & other revenue (flow, summed).',
    get: (d) => d.noninterestRevenue,
  },
  {
    label: 'Total net revenue',
    definition: 'Net interest income + total noninterest revenue (flow, summed).',
    get: (d) => d.income.totalNetRevenue,
  },
  {
    label: 'Total noninterest expense',
    definition:
      'Compensation + occupancy + technology + professional services + other noninterest expense (flow, summed).',
    get: (d) => d.income.totalNoninterestExpense,
  },
  {
    label: 'Provision for credit losses',
    definition: 'Charge against earnings for expected credit losses (flow, summed).',
    get: (_d, i) => i.provisionForCreditLosses,
  },
  {
    label: 'Net income',
    definition: 'Income before taxes − income tax expense (flow, summed).',
    get: (d) => d.income.netIncome,
  },
];

/* ------------------------------------------------------------------ */
/* Statement row merging across forecast periods                       */
/* ------------------------------------------------------------------ */

function mergeStatementRows(
  type: StatementType,
  resolved: Record<
    string,
    {
      inputs: PeriodInputs;
      derived: DerivedStatements;
      classifications?: Record<string, DataClassification>;
    }
  >,
  periods: FiscalPeriod[],
): StatementRow[] {
  const map = new Map<string, StatementRow>();
  for (const p of periods) {
    const r = resolved[p];
    if (!r) continue;
    for (const row of buildStatementRows(type, {
      period: p,
      inputs: r.inputs,
      derived: r.derived,
      classifications: r.classifications,
    })) {
      const existing = map.get(row.id);
      if (existing) existing.values = { ...existing.values, ...row.values };
      else map.set(row.id, { ...row, values: { ...row.values } });
    }
  }
  return Array.from(map.values());
}

/* ------------------------------------------------------------------ */
/* Highlights table row model                                          */
/* ------------------------------------------------------------------ */

interface HighlightRow {
  id: string;
  label: string;
  definition: string;
  format: 'num' | 'pct';
  values: Partial<Record<FiscalPeriod, number>>;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const TABLE_PERIODS: FiscalPeriod[] = ['FY2026E', ...FORECAST_PERIODS];

export default function ForecastPage() {
  const model = useModel();
  const f = useFormat();

  const assumptions = useStore((s) => s.assumptions);
  const setAssumption = useStore((s) => s.setAssumption);
  const resetAssumptions = useStore((s) => s.resetAssumptions);
  const expenseMode = useStore((s) => s.expenseMode);
  const setExpenseMode = useStore((s) => s.setExpenseMode);
  const provisionMode = useStore((s) => s.provisionMode);
  const setProvisionMode = useStore((s) => s.setProvisionMode);

  /* ---- FY2026E construction explainer ---- */
  const dataSource = useStore((s) => s.dataSource);
  const demoEstimate = dataSource === 'DEMO';
  const estimate = DEMO_DATASET.estimate;
  const estParts = useMemo(
    () =>
      demoEstimate
        ? {
            nine: derivePeriod(estimate.nineMonth),
            q4: derivePeriod(estimate.q4),
            fy: derivePeriod(estimate.fullYear),
          }
        : null,
    [demoEstimate, estimate],
  );

  /* ---- Resolved forecast periods ---- */
  const availablePeriods = useMemo(
    () => TABLE_PERIODS.filter((p) => model.resolved[p] != null),
    [model],
  );

  const incomeRows = useMemo(
    () => mergeStatementRows('income', model.resolved, availablePeriods),
    [model, availablePeriods],
  );

  const chartData = useMemo(
    () =>
      availablePeriods.map((p) => {
        const r = model.resolved[p];
        return {
          period: p as string,
          revenue: r?.derived.income.totalNetRevenue ?? null,
          netIncome: r?.derived.income.netIncome ?? null,
          eps: r?.derived.income.dilutedEps ?? null,
          loans: r?.inputs.loans ?? null,
          deposits: r?.inputs.deposits ?? null,
        };
      }),
    [model, availablePeriods],
  );

  const cet1Data = useMemo(() => {
    const periods: FiscalPeriod[] = ['FY2024', 'FY2025', ...FORECAST_PERIODS];
    return periods
      .filter((p) => model.resolved[p] != null)
      .map((p) => ({
        period: p as string,
        cet1: model.resolved[p]?.derived.cet1Ratio != null ? (model.resolved[p]?.derived.cet1Ratio ?? 0) * 100 : null,
      }));
  }, [model]);

  const efficiencyData = useMemo(
    () =>
      availablePeriods.map((p) => {
        const ratio = model.resolved[p]?.derived.income.efficiencyRatio;
        return { period: p as string, efficiency: ratio != null ? ratio * 100 : null };
      }),
    [model, availablePeriods],
  );

  /* ---- Balance-sheet & cash-flow highlights ---- */
  const highlightRows = useMemo<HighlightRow[]>(() => {
    // NOT_TAGGED inputs (SEC source: RWA, dividends, buybacks are custom
    // tags companyfacts does not expose) render as an em dash, not 0.
    const inp = (p: FiscalPeriod, key: Parameters<typeof inputOrNull>[1]): number | null => {
      const r = model.resolved[p];
      return r ? inputOrNull(r, key) : null;
    };
    const make = (
      id: string,
      label: string,
      definition: string,
      format: 'num' | 'pct',
      pick: (p: FiscalPeriod) => number | null | undefined,
    ): HighlightRow => {
      const values: Partial<Record<FiscalPeriod, number>> = {};
      for (const p of availablePeriods) {
        const v = pick(p);
        if (v != null && Number.isFinite(v)) values[p] = v;
      }
      return { id, label, definition, format, values };
    };
    return [
      make('loans', 'Loans (period-end)', 'Total loans at period end; grown by the loan-growth assumption.', 'num', (p) =>
        model.resolved[p]?.inputs.loans,
      ),
      make('deposits', 'Deposits (period-end)', 'Total deposits at period end; grown by the deposit-growth assumption.', 'num', (p) =>
        model.resolved[p]?.inputs.deposits,
      ),
      make('cet1', 'CET1 ratio', 'Common equity Tier 1 capital ÷ risk-weighted assets.', 'pct', (p) =>
        model.resolved[p]?.derived.cet1Ratio,
      ),
      make('rwa', 'Risk-weighted assets', 'Regulatory risk-weighted assets; grown by the RWA-growth assumption.', 'num', (p) =>
        inp(p, 'riskWeightedAssets'),
      ),
      make('dividends', 'Dividends paid', 'Common dividends paid (cash outflow, negative).', 'num', (p) =>
        inp(p, 'dividendsPaid'),
      ),
      make('buybacks', 'Share repurchases', 'Share buybacks (cash outflow, negative) sized as % of prior-period common equity.', 'num', (p) =>
        inp(p, 'shareRepurchases'),
      ),
    ];
  }, [model, availablePeriods]);

  const highlightColumns = useMemo<Column<HighlightRow>[]>(
    () => [
      {
        key: 'label',
        label: 'Highlight (USD m unless noted)',
        align: 'left',
        sortable: false,
        render: (r) => (
          <span className="text-terminal-muted" title={r.definition}>
            {r.label}
          </span>
        ),
      },
      ...availablePeriods.map<Column<HighlightRow>>((p) => ({
        key: p,
        label: p,
        value: (r) => r.values[p] ?? null,
        render: (r) => {
          const v = r.values[p];
          if (v == null) return <span className="text-terminal-dim">—</span>;
          return <span title={`${r.label} · ${p}`}>{r.format === 'pct' ? f.pct(v) : f.num(v)}</span>;
        },
      })),
    ],
    [availablePeriods, f],
  );

  /* ---- Key outputs (FY2031E vs FY2026E) ---- */
  const finalP: FiscalPeriod = 'FY2031E';
  const estP: FiscalPeriod = 'FY2026E';
  const finalR = model.resolved[finalP];
  const estR = model.resolved[estP];

  const hasForecast = availablePeriods.length > 0;

  return (
    <div>
      <PageHeader
        index="06"
        title="Forecast Model"
        subtitle="FY2026E estimate (nine-month actual + estimated Q4) and an assumption-driven FY2027E–FY2031E forecast. Every figure below is model output — edit assumptions to move it."
        actions={
          <span className="flex items-center gap-1.5 text-[10px] num text-terminal-dim">
            <span className="border border-terminal-border px-1.5 py-0.5">EXPENSE · {expenseMode === 'GROWTH' ? 'GROWTH' : 'EFFICIENCY TARGET'}</span>
            <span className="border border-terminal-border px-1.5 py-0.5">PROVISION · {provisionMode === 'COVERAGE_ROLL' ? 'COVERAGE ROLL' : 'PROVISION RATIO'}</span>
          </span>
        }
      />

      <div className="p-4 flex flex-col gap-3">
        {/* ---------------------------------------------------------- */}
        {/* 1. FY2026E construction explainer                          */}
        {/* ---------------------------------------------------------- */}
        <Panel
          title="FY2026E estimate construction"
          description={
            demoEstimate
              ? 'FY2026E is not a reported full year. It is built as nine-month actual results (Jan–Sep 2026) plus an estimated fourth quarter from the demonstration dataset.'
              : 'FY2026E is not a reported full year. Flows are nine-month 2026 actuals (Jan–Sep, filed with the Q3 10-Q) plus a modelled Q4; balance-sheet stocks are the reported 30-Sep-2026 position carried to year end; rates and share counts apply the nine-month figure. Every FY2026E observation is classified MODEL_CALCULATED with its exact formula in the provenance.'
          }
          meta={demoEstimate ? 'DEMO DATASET' : 'SEC EDGAR XBRL · MODEL_CALCULATED'}
          actions={
            <ClassificationBadge classification={demoEstimate ? 'DEMONSTRATION' : 'MODEL_CALCULATED'} />
          }
        >
          {!demoEstimate || !estParts ? (
            /* SEC mode: reported FY2025 against the modelled FY2026E — the
               nine-month/Q4 split is disclosed per figure in the observation
               provenance, never reconstructed from demonstration data. */
            (() => {
              const fy26 = model.resolved['FY2026E'];
              const fy25 = model.resolved['FY2025'];
              return (
                <>
                  <div className="overflow-x-auto border border-terminal-border">
                    <table className="w-full border-collapse min-w-max">
                      <thead>
                        <tr>
                          <th className="th text-left">FY2026E construction (USD m)</th>
                          <th className="th">FY2025 actual</th>
                          <th className="th">FY2026E (model)</th>
                          <th className="th">Change</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fy26 &&
                          ESTIMATE_ROWS.map((row) => {
                            const cur = row.get(fy26.derived, fy26.inputs);
                            const prev = fy25 ? row.get(fy25.derived, fy25.inputs) : null;
                            const delta = prev != null && prev !== 0 ? (cur - prev) / Math.abs(prev) : null;
                            return (
                              <tr key={row.label} className="hover:bg-terminal-hover">
                                <td className="td td-left text-terminal-muted" title={row.definition}>
                                  {row.label}
                                </td>
                                <td className="td">{prev == null ? '—' : f.num(prev)}</td>
                                <td className="td text-terminal-orange font-semibold bg-terminal-bg2">{f.num(cur)}</td>
                                <td className={`td ${delta == null ? '' : delta >= 0 ? 'text-terminal-green' : 'text-terminal-red'}`}>
                                  {delta == null ? '—' : `${delta >= 0 ? '+' : ''}${f.pct(delta)}`}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[10px] text-terminal-dim mt-1.5">
                    FY2025 is reported (SEC EDGAR XBRL). FY2026E is model output from nine-month 2026 actuals plus a modelled
                    fourth quarter — the Q4 component is an estimate, not reported data, so the full-year column inherits that
                    uncertainty. FY2026E is the base period for the FY2027E–FY2031E forecast.
                  </p>
                </>
              );
            })()
          ) : (
            <>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="border border-terminal-orange text-terminal-orange num text-[9px] px-1.5 py-0.5 uppercase tracking-widest">
              Estimate
            </span>
            <span className="text-[10px] text-terminal-muted">
              Income-statement and cash-flow items are <span className="text-terminal-text">flows summed</span> (9M actual + estimated
              Q4). Balance-sheet items (loans, deposits, CET1, RWA) are <span className="text-terminal-text">period-end</span> — they
              take the Q4 position, not a sum.
            </span>
          </div>
          <div className="overflow-x-auto border border-terminal-border">
            <table className="w-full border-collapse min-w-max">
              <thead>
                <tr>
                  <th className="th text-left">FY2026E construction (USD m)</th>
                  <th className="th">9M actual</th>
                  <th className="th">Estimated Q4</th>
                  <th className="th">Full-year estimate</th>
                </tr>
              </thead>
              <tbody>
                {ESTIMATE_ROWS.map((row) => {
                  const vals = [estParts.nine, estParts.q4, estParts.fy].map((d, i) => {
                    const inputs = [estimate.nineMonth, estimate.q4, estimate.fullYear][i];
                    return row.get(d, inputs);
                  });
                  return (
                    <tr key={row.label} className="hover:bg-terminal-hover">
                      <td className="td td-left text-terminal-muted" title={row.definition}>
                        {row.label}
                      </td>
                      {vals.map((v, i) => (
                        <td
                          key={i}
                          className={`td ${i === 2 ? 'text-terminal-orange font-semibold bg-terminal-bg2' : ''}`}
                          title={`${row.label} · ${['nine-month actual', 'estimated Q4', 'FY2026E full year'][i]} · ${row.definition}`}
                        >
                          {f.num(v)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-terminal-dim mt-1.5">
            Q4 is an estimate, not reported data — the full-year column inherits that uncertainty. FY2026E is the base period for the
            FY2027E–FY2031E forecast.
          </p>
            </>
          )}
        </Panel>

        {/* ---------------------------------------------------------- */}
        {/* 2+3. Assumptions (left) · outputs (right)                  */}
        {/* ---------------------------------------------------------- */}
        <div className="grid gap-3 lg:grid-cols-[310px_minmax(0,1fr)] items-start">
          {/* Assumptions editor */}
          <div className="panel flex flex-col lg:sticky lg:top-[58px] lg:max-h-[calc(100vh-72px)]">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-terminal-border">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-terminal-orange">Assumptions</h2>
              <button className="btn" onClick={resetAssumptions} title="Restore the default forecast assumption set.">
                Reset assumptions
              </button>
            </div>
            <div className="p-3 overflow-y-auto min-w-0">
              <p className="text-[10px] text-terminal-dim leading-relaxed mb-2">
                Percent fields accept plain numbers: type <span className="num text-terminal-text">4.5</span> for 4.5%. Changes apply
                to FY2027E–FY2031E immediately.
              </p>

              {ASSUMPTION_GROUPS.map((group) => (
                <div key={group.name} className="mb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="label-xs text-terminal-orange">{group.name}</span>
                    <span className="flex-1 border-b border-terminal-border" />
                  </div>
                  <div className="border border-terminal-border/60 px-2 py-0.5 bg-terminal-bg/40">
                    {group.items.map((spec) => (
                      <AssumptionInput
                        key={spec.key}
                        label={spec.label}
                        value={assumptions[spec.key]}
                        onChange={(v) => setAssumption(spec.key, v)}
                        definition={spec.definition}
                        percent={spec.kind !== 'count'}
                        unit={spec.kind === 'count' ? 'm' : '%'}
                        min={spec.kind === 'growth' ? -100 : spec.kind === 'ratio' ? 0 : 1}
                        max={spec.kind === 'count' ? 10_000 : 100}
                      />
                    ))}
                  </div>
                </div>
              ))}

              {/* Mode toggles */}
              <div className="mt-1 pt-3 border-t border-terminal-border">
                <div className="label-xs mb-1.5">Expense mode</div>
                <div className="flex gap-1.5 mb-1.5">
                  <button
                    className={`btn flex-1 justify-center ${expenseMode === 'GROWTH' ? 'btn-active' : ''}`}
                    onClick={() => setExpenseMode('GROWTH')}
                    title="Each expense line grows at its own assumption."
                  >
                    Growth
                  </button>
                  <button
                    className={`btn flex-1 justify-center ${expenseMode === 'EFFICIENCY_TARGET' ? 'btn-active' : ''}`}
                    onClick={() => setExpenseMode('EFFICIENCY_TARGET')}
                    title="Total expense is scaled to hit the efficiency-ratio target."
                  >
                    Efficiency target
                  </button>
                </div>
                <p className="text-[10px] text-terminal-dim leading-relaxed mb-3">
                  {expenseMode === 'GROWTH'
                    ? 'GROWTH — compensation, technology, occupancy and other operating each compound at their own assumption; the efficiency ratio is an outcome, not a driver.'
                    : 'EFFICIENCY_TARGET — expense lines are scaled so total noninterest expense ÷ net revenue equals the efficiency-ratio assumption; growth rates only set the relative mix.'}
                </p>

                <div className="label-xs mb-1.5">Provision mode</div>
                <div className="flex gap-1.5 mb-1.5">
                  <button
                    className={`btn flex-1 justify-center ${provisionMode === 'COVERAGE_ROLL' ? 'btn-active' : ''}`}
                    onClick={() => setProvisionMode('COVERAGE_ROLL')}
                    title="Allowance rolls toward coverage × loans; provision absorbs the change."
                  >
                    Coverage roll
                  </button>
                  <button
                    className={`btn flex-1 justify-center ${provisionMode === 'PROVISION_RATIO' ? 'btn-active' : ''}`}
                    onClick={() => setProvisionMode('PROVISION_RATIO')}
                    title="Provision = provision/loans × average loans."
                  >
                    Provision ratio
                  </button>
                </div>
                <p className="text-[10px] text-terminal-dim leading-relaxed">
                  {provisionMode === 'COVERAGE_ROLL'
                    ? 'COVERAGE_ROLL — the allowance is rolled toward allowance-coverage × loans and the provision = net charge-offs + change in allowance (floored at zero).'
                    : 'PROVISION_RATIO — the provision is set directly as provision/loans × average loans and the allowance rolls with charge-offs and that provision.'}
                </p>
              </div>
            </div>
          </div>

          {/* Outputs */}
          <div className="flex flex-col gap-3 min-w-0">
            {/* Model status */}
            <Panel
              title="Model status"
              description="Warnings raised by the dataset builder and the forecast engine for the current assumption set."
              meta={`${model.warnings.length} warning${model.warnings.length === 1 ? '' : 's'}`}
            >
              {model.warnings.length === 0 ? (
                <p className="text-[11px] text-terminal-pos">No warnings — assumptions sit inside plausible ranges and sheets tie.</p>
              ) : (
                <ul className="max-h-36 overflow-y-auto flex flex-col gap-1 pr-1">
                  {model.warnings.map((w, i) => (
                    <li key={i} className="text-[11px] text-terminal-orange flex gap-1.5">
                      <span className="text-terminal-dim shrink-0">▸</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 pt-2 border-t border-terminal-border text-[10px] text-terminal-dim leading-relaxed">
                <span className="label-xs mr-1">Propagation</span>
                an assumption edit is written to the store and <span className="num text-terminal-muted">useModel()</span> rebuilds the
                model: FY2026E comes from the nine-month actual + estimated Q4 build and does <em>not</em> move with assumptions, while
                FY2027E–FY2031E are re-run through <span className="num text-terminal-muted">runForecast</span> using the current expense
                and provision modes. Every page reads the same resolved periods, so statements, banking, credit, capital and valuation
                views update together.
              </div>
            </Panel>

            {/* Forecast income statement */}
            <Panel
              title="Forecast income statement"
              description="Full statement rows for every resolved forecast period. ƒ = model-calculated, • = input."
              meta="USD m"
            >
              {hasForecast ? (
                <StatementTable
                  rows={incomeRows}
                  periods={availablePeriods}
                  type="income"
                  exportName="jr-terminal-forecast-income"
                  classificationOf={(rowId) =>
                    (incomeRows.find((r) => r.id === rowId)?.kind === 'formula'
                      ? 'MODEL_CALCULATED'
                      : 'FORECAST') as DataClassification
                  }
                  sourceNote={
                    dataSource === 'SEC'
                      ? 'FY2026E built from nine-month 2026 actuals filed with the Q3 10-Q plus a modelled Q4 (SEC EDGAR XBRL, MODEL_CALCULATED with per-figure formulas); FY2027E–FY2031E are model forecasts from the editable assumptions on this page.'
                      : 'FY2026E built from nine-month actuals + estimated Q4 (demonstration data); FY2027E–FY2031E are model forecasts from the editable assumptions on this page.'
                  }
                />
              ) : (
                <EmptyState
                  title="No forecast periods"
                  message="The model did not resolve any forecast period. Check the model status warnings above and the FY2025/FY2026E base data on Settings."
                />
              )}
            </Panel>

            {/* Balance-sheet & cash-flow highlights */}
            <Panel
              title="Balance-sheet & cash-flow highlights"
              description="Key balance-sheet levels and capital-return lines across the estimate and forecast periods."
              meta="USD m · CET1 as %"
            >
              <SortableTable
                columns={highlightColumns}
                rows={highlightRows}
                rowKey={(r) => r.id}
                emptyMessage="No forecast periods resolved."
              />
            </Panel>

            {/* ------------------------------------------------------ */}
            {/* 4. Charts                                               */}
            {/* ------------------------------------------------------ */}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <ChartCard
                title="Total net revenue"
                description="Net interest income + noninterest revenue by period. FY2026E (estimate) is highlighted in orange; forecast years in blue."
                meta="USD m"
              >
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} />
                    <YAxis {...AXIS_PROPS} width={46} />
                    <RTooltip {...TOOLTIP_PROPS} formatter={(v) => `${f.num(Number(v))} USD m`} />
                    <Bar dataKey="revenue" name="Total net revenue" isAnimationActive={false}>
                      {chartData.map((d) => (
                        <Cell
                          key={d.period}
                          fill={d.period === 'FY2026E' ? CHART_COLORS.orange : CHART_COLORS.blue}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Net income & diluted EPS"
                description="Bars are net income (USD m, left axis); the line is diluted EPS (USD, right axis)."
                meta="USD m / USD"
              >
                <ResponsiveContainer width="100%" height={200}>
                  <ComposedChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} />
                    <YAxis yAxisId="l" {...AXIS_PROPS} width={46} />
                    <YAxis yAxisId="r" orientation="right" {...AXIS_PROPS} width={44} />
                    <RTooltip
                      {...TOOLTIP_PROPS}
                      formatter={(v, name) => (name === 'Diluted EPS' ? `${f.usd(Number(v))}` : `${f.num(Number(v))} USD m`)}
                    />
                    <Legend {...LEGEND_PROPS} />
                    <Bar yAxisId="l" dataKey="netIncome" name="Net income" fill={CHART_COLORS.blue} isAnimationActive={false} />
                    <Line
                      yAxisId="r"
                      dataKey="eps"
                      name="Diluted EPS"
                      stroke={CHART_COLORS.orange}
                      strokeWidth={1.5}
                      dot={{ r: 2, fill: CHART_COLORS.orange }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="CET1 ratio"
                description="Common equity Tier 1 ratio across actual and forecast periods. The dashed line is the CET1 assumption, which sets forecast CET1 capital directly."
                meta="%"
              >
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={cet1Data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} />
                    <YAxis {...AXIS_PROPS} width={44} unit="%" />
                    <RTooltip {...TOOLTIP_PROPS} formatter={(v) => `${Number(v).toFixed(2)}%`} />
                    <ReferenceLine
                      y={assumptions.cet1Ratio * 100}
                      stroke={CHART_COLORS.orange}
                      strokeDasharray="4 3"
                      label={{ value: 'assumed', fill: CHART_COLORS.orange, fontSize: 9, position: 'insideTopRight' }}
                    />
                    <Line
                      dataKey="cet1"
                      name="CET1 ratio"
                      stroke={CHART_COLORS.green}
                      strokeWidth={1.5}
                      dot={{ r: 2 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Loans vs deposits"
                description="Period-end loan and deposit balances through the forecast horizon."
                meta="USD m"
              >
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} />
                    <YAxis {...AXIS_PROPS} width={46} />
                    <RTooltip {...TOOLTIP_PROPS} formatter={(v) => `${f.num(Number(v))} USD m`} />
                    <Legend {...LEGEND_PROPS} />
                    <Bar dataKey="loans" name="Loans" fill={CHART_COLORS.blue} isAnimationActive={false} />
                    <Bar dataKey="deposits" name="Deposits" fill={CHART_COLORS.orange2} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard
                title="Efficiency ratio trend"
                description="Total noninterest expense ÷ total net revenue by period. The dashed line is the efficiency-ratio assumption (the active target in EFFICIENCY_TARGET mode)."
                meta="%"
              >
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={efficiencyData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} />
                    <YAxis {...AXIS_PROPS} width={44} unit="%" />
                    <RTooltip {...TOOLTIP_PROPS} formatter={(v) => `${Number(v).toFixed(1)}%`} />
                    <ReferenceLine
                      y={assumptions.efficiencyRatio * 100}
                      stroke={CHART_COLORS.orange}
                      strokeDasharray="4 3"
                      label={{ value: 'assumption', fill: CHART_COLORS.orange, fontSize: 9, position: 'insideTopRight' }}
                    />
                    <Line
                      dataKey="efficiency"
                      name="Efficiency ratio"
                      stroke={CHART_COLORS.orange}
                      strokeWidth={1.5}
                      dot={{ r: 2 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            {/* ------------------------------------------------------ */}
            {/* 5. Key outputs strip                                    */}
            {/* ------------------------------------------------------ */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
              <KpiCard
                label="Net revenue FY2031E"
                definition="Total net revenue = net interest income + total noninterest revenue (USD m)."
                value={finalR?.derived.income.totalNetRevenue ?? null}
                previous={estR?.derived.income.totalNetRevenue ?? null}
                period="FY2031E"
                previousPeriod="FY2026E"
                classification="FORECAST"
              />
              <KpiCard
                label="Net income FY2031E"
                definition="Net income after tax and preferred dividends (USD m)."
                value={finalR?.derived.income.netIncome ?? null}
                previous={estR?.derived.income.netIncome ?? null}
                period="FY2031E"
                previousPeriod="FY2026E"
                classification="FORECAST"
              />
              <KpiCard
                label="Diluted EPS FY2031E"
                definition="Diluted earnings per share = net income to common ÷ diluted weighted-average shares (USD)."
                value={finalR?.derived.income.dilutedEps ?? null}
                previous={estR?.derived.income.dilutedEps ?? null}
                period="FY2031E"
                previousPeriod="FY2026E"
                format="usd"
                classification="FORECAST"
              />
              <KpiCard
                label="ROE FY2031E"
                definition="Return on common equity = net income to common ÷ average common equity."
                value={finalR?.derived.returnOnCommonEquity ?? null}
                previous={estR?.derived.returnOnCommonEquity ?? null}
                period="FY2031E"
                previousPeriod="FY2026E"
                format="pct"
                classification="FORECAST"
              />
              <KpiCard
                label="CET1 FY2031E"
                definition="Common equity Tier 1 capital ÷ risk-weighted assets."
                value={finalR?.derived.cet1Ratio ?? null}
                previous={estR?.derived.cet1Ratio ?? null}
                period="FY2031E"
                previousPeriod="FY2026E"
                format="pct"
                classification="FORECAST"
              />
            </div>

            {/* ------------------------------------------------------ */}
            {/* 6. Footer                                               */}
            {/* ------------------------------------------------------ */}
            <p className="text-[10px] text-terminal-dim leading-relaxed border-t border-terminal-border pt-2">
              Forecasts on this page are model output produced from editable assumptions — they are not company guidance, estimates or
              reported results. {DISCLAIMER}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
