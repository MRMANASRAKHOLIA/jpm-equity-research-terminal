/**
 * Scenario module (route /scenarios).
 *
 * Three editable scenarios (BULL / BASE / BEAR) overlaid on the forecast
 * engine, with valuation outcomes (DDM + residual income), a per-scenario
 * net-income chart and four heat-tinted sensitivity matrices. All math is
 * delegated to src/engine — this file only renders and wires controls.
 */
import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';

import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import AssumptionInput from '../../components/ui/AssumptionInput';
import EmptyState from '../../components/ui/EmptyState';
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
import { runScenario, type ScenarioOutcome } from '../../engine/scenarios';
import {
  ddmSensitivity,
  ptbvRotceSensitivity,
  range,
  roeKeSensitivity,
  transformSensitivity,
  type SensitivityMatrix,
} from '../../engine/sensitivity';
import { exportGridCsv } from '../../data/exports/exporters';
import { DISCLAIMER, type ScenarioAssumptions, type ScenarioId } from '../../types';

/* ------------------------------------------------------------------ */
/* Static configuration                                                */
/* ------------------------------------------------------------------ */

const SCENARIO_IDS: ScenarioId[] = ['BULL', 'BASE', 'BEAR'];

const SCENARIO_STYLE: Record<ScenarioId, { header: string; accent: string; chart: string; blurb: string }> = {
  BULL: {
    header: 'text-terminal-pos',
    accent: 'border-terminal-pos/50',
    chart: CHART_COLORS.green,
    blurb: 'Stronger growth, wider margin, lower credit cost, lower discount rate.',
  },
  BASE: {
    header: 'text-terminal-orange',
    accent: 'border-terminal-orange/50',
    chart: CHART_COLORS.orange,
    blurb: 'Mid-case assumptions aligned with the central forecast view.',
  },
  BEAR: {
    header: 'text-terminal-neg',
    accent: 'border-terminal-neg/50',
    chart: CHART_COLORS.red,
    blurb: 'Slower growth, compressed margin, higher credit cost, higher discount rate.',
  },
};

type NumericScenarioKey = Exclude<keyof ScenarioAssumptions, 'id' | 'label'>;

interface ScenarioSpec {
  key: NumericScenarioKey;
  label: string;
  definition: string;
}

const SCENARIO_SPECS: ScenarioSpec[] = [
  {
    key: 'loanGrowth',
    label: 'Loan growth',
    definition: 'Annual growth applied to period-end total loans in the scenario forecast.',
  },
  {
    key: 'depositGrowth',
    label: 'Deposit growth',
    definition: 'Annual growth applied to period-end total deposits in the scenario forecast.',
  },
  {
    key: 'netInterestMargin',
    label: 'Net interest margin',
    definition: 'Net interest income ÷ average interest-earning assets — the spread the scenario earns.',
  },
  {
    key: 'fundingCost',
    label: 'Funding cost',
    definition: 'Average annualised cost of interest-bearing liabilities in the scenario.',
  },
  {
    key: 'noninterestRevenueGrowth',
    label: 'Noninterest revenue growth',
    definition:
      'Applied to all four fee-revenue lines: investment banking, markets, asset management and fiduciary & other.',
  },
  {
    key: 'expenseGrowth',
    label: 'Expense growth',
    definition: 'Applied to every noninterest expense line (compensation, technology, occupancy, other).',
  },
  {
    key: 'creditLossRate',
    label: 'Credit-loss rate',
    definition: 'Net charge-off rate (net charge-offs ÷ average loans) driving provisions in the scenario.',
  },
  {
    key: 'costOfEquity',
    label: 'Cost of equity',
    definition: 'Discount rate for the dividend discount and residual income valuations.',
  },
  {
    key: 'terminalGrowth',
    label: 'Terminal growth',
    definition: 'Perpetual growth beyond FY2031E. Must stay below the cost of equity or the value is undefined.',
  },
];

interface ComparisonRow {
  id: string;
  label: string;
  definition: string;
  format: 'num' | 'usd' | 'pct';
  get: (o: ScenarioOutcome) => number | null;
  errors?: (o: ScenarioOutcome) => string[];
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    id: 'netRevenue',
    label: 'Net revenue (FY2031E)',
    definition: 'Net interest income + total noninterest revenue in the final forecast year (USD m).',
    format: 'num',
    get: (o) => o.finalYear?.netRevenue ?? null,
  },
  {
    id: 'netIncome',
    label: 'Net income (FY2031E)',
    definition: 'Net income after tax and preferred dividends in the final forecast year (USD m).',
    format: 'num',
    get: (o) => o.finalYear?.netIncome ?? null,
  },
  {
    id: 'eps',
    label: 'Diluted EPS (FY2031E)',
    definition: 'Net income to common ÷ diluted weighted-average shares in the final forecast year (USD).',
    format: 'usd',
    get: (o) => o.finalYear?.eps ?? null,
  },
  {
    id: 'roe',
    label: 'ROE (FY2031E)',
    definition: 'Return on common equity = net income to common ÷ average common equity.',
    format: 'pct',
    get: (o) => o.finalYear?.roe ?? null,
  },
  {
    id: 'cet1',
    label: 'CET1 (FY2031E)',
    definition: 'Common equity Tier 1 capital ÷ risk-weighted assets in the final forecast year.',
    format: 'pct',
    get: (o) => o.finalYear?.cet1Ratio ?? null,
  },
  {
    id: 'ddm',
    label: 'DDM value / share',
    definition: 'Dividend discount model: PV of FY2027E–FY2031E dividends per share plus a terminal value.',
    format: 'usd',
    get: (o) => o.ddm.valuePerShare,
    errors: (o) => o.ddm.errors,
  },
  {
    id: 'ri',
    label: 'Residual income value / share',
    definition:
      'Residual income model: book value plus PV of economic profit (ROE − cost of equity) over the explicit horizon and terminal residual income.',
    format: 'usd',
    get: (o) => o.residualIncome.valuePerShare,
    errors: (o) => o.residualIncome.errors,
  },
];

/* ------------------------------------------------------------------ */
/* Heat-tinted sensitivity table                                       */
/* ------------------------------------------------------------------ */

interface HeatTableProps {
  matrix: SensitivityMatrix;
  filename: string;
  /** Formats a cell value for display. */
  format: (v: number) => string;
  /** Formats a column-axis value for display (headers, CSV column names). */
  axisFormat: (v: number) => string;
  /** Formats a row-axis value; defaults to axisFormat. */
  rowFormat?: (v: number) => string;
  tint: 'orange' | 'green';
  /** Tooltip text for invalid (null) cells. */
  nullTitle: string;
  meta: string[];
}

const TINT_RGB = { orange: '255,153,0', green: '0,193,118' };

function HeatTable({ matrix, filename, format, axisFormat, rowFormat, tint, nullTitle, meta }: HeatTableProps) {
  const rgb = TINT_RGB[tint];
  const rowFmt = rowFormat ?? axisFormat;

  const finite: number[] = [];
  for (const row of matrix.cells) for (const c of row) if (c != null && Number.isFinite(c)) finite.push(c);
  const min = finite.length > 0 ? Math.min(...finite) : 0;
  const max = finite.length > 0 ? Math.max(...finite) : 1;
  const span = max - min;

  const alphaFor = (v: number): number => (span === 0 ? 0.12 : 0.05 + 0.18 * ((v - min) / span));
  const legendAlphas = [0.05, 0.095, 0.14, 0.185, 0.23];

  const exportCsv = (): void => {
    const columns: { key: string; label: string }[] = [
      { key: 'y', label: matrix.yLabel },
      ...matrix.xValues.map((x, i) => ({ key: `x${i}`, label: `${matrix.xLabel} ${axisFormat(x)}` })),
    ];
    const rows: Record<string, unknown>[] = matrix.yValues.map((y, yi) => {
      const row: Record<string, unknown> = { y: rowFmt(y) };
      matrix.xValues.forEach((_, xi) => {
        const cell = matrix.cells[yi][xi];
        row[`x${xi}`] = cell == null ? '' : cell;
      });
      return row;
    });
    exportGridCsv(filename, columns, rows, [
      `JR TERMINAL — ${matrix.yLabel} × ${matrix.xLabel} sensitivity`,
      ...meta,
      `Exported ${new Date().toISOString().slice(0, 10)}`,
    ]);
  };

  return (
    <div className="flex flex-col min-w-0">
      <div className="overflow-x-auto border border-terminal-border">
        <table className="w-full border-collapse min-w-max">
          <thead>
            <tr>
              <th className="th text-left sticky left-0 z-10 bg-terminal-bg2">
                <span title={matrix.yLabel}>{matrix.yLabel} ↓ / {matrix.xLabel} →</span>
              </th>
              {matrix.xValues.map((x, i) => (
                <th key={i} className="th" title={`${matrix.xLabel} = ${axisFormat(x)}`}>
                  {axisFormat(x)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.yValues.map((y, yi) => (
              <tr key={yi} className="hover:bg-terminal-hover/40">
                <td className="td td-left sticky left-0 z-10 bg-terminal-panel text-terminal-muted" title={`${matrix.yLabel} = ${rowFmt(y)}`}>
                  {rowFmt(y)}
                </td>
                {matrix.xValues.map((_, xi) => {
                  const cell = matrix.cells[yi][xi];
                  if (cell == null || !Number.isFinite(cell)) {
                    return (
                      <td
                        key={xi}
                        className="td bg-terminal-bg text-terminal-dim"
                        title={nullTitle}
                        style={{ cursor: 'help' }}
                      >
                        n/a
                      </td>
                    );
                  }
                  return (
                    <td
                      key={xi}
                      className="td"
                      style={{ backgroundColor: `rgba(${rgb},${alphaFor(cell).toFixed(3)})` }}
                      title={`${matrix.yLabel} ${rowFmt(y)} · ${matrix.xLabel} ${axisFormat(matrix.xValues[xi])} → ${format(cell)}`}
                    >
                      {format(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-1.5">
        <span className="flex items-center gap-1.5">
          <span className="text-[9px] text-terminal-dim uppercase tracking-wider">Legend</span>
          <span className="flex items-center gap-px">
            {legendAlphas.map((a) => (
              <span
                key={a}
                className="inline-block w-4 h-2.5 border border-terminal-border/60"
                style={{ backgroundColor: `rgba(${rgb},${a})` }}
              />
            ))}
          </span>
          <span className="num text-[9px] text-terminal-dim">
            {format(min)} → {format(max)}
          </span>
        </span>
        <span className="text-[9px] text-terminal-dim">
          grey <span className="num">n/a</span> = mathematically invalid cell
        </span>
        <button className="btn ml-auto" onClick={exportCsv} title="Download this matrix as CSV.">
          <Download size={11} /> Export CSV
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ScenariosPage() {
  const model = useModel();
  const f = useFormat();

  const assumptions = useStore((s) => s.assumptions);
  const scenarios = useStore((s) => s.scenarios);
  const activeScenario = useStore((s) => s.activeScenario);
  const setActiveScenario = useStore((s) => s.setActiveScenario);
  const setScenarioParam = useStore((s) => s.setScenarioParam);
  const resetScenarios = useStore((s) => s.resetScenarios);
  const expenseMode = useStore((s) => s.expenseMode);
  const provisionMode = useStore((s) => s.provisionMode);

  /* ---- Base period: FY2026E estimate, falling back to FY2025 actual ---- */
  const baseResolved = model.resolved['FY2026E'] ?? model.resolved['FY2025'] ?? null;
  const baseLabel: string = model.resolved['FY2026E'] ? 'FY2026E' : model.resolved['FY2025'] ? 'FY2025' : '—';

  /* ---- Run all three scenarios ---- */
  const outcomes = useMemo(() => {
    if (!baseResolved) return null;
    const valuation = {
      currentCommonBookValue: baseResolved.derived.balance.commonEquity,
      sharesOutstanding: baseResolved.inputs.commonSharesOutstanding,
    };
    const options = { expenseMode, provisionMode };
    return {
      BULL: runScenario(baseResolved.inputs, assumptions, scenarios.BULL, valuation, options),
      BASE: runScenario(baseResolved.inputs, assumptions, scenarios.BASE, valuation, options),
      BEAR: runScenario(baseResolved.inputs, assumptions, scenarios.BEAR, valuation, options),
    } satisfies Record<ScenarioId, ScenarioOutcome>;
  }, [baseResolved, assumptions, scenarios, expenseMode, provisionMode]);

  /* ---- Per-scenario net income by forecast year ---- */
  const scenarioNiData = useMemo(() => {
    if (!outcomes) return [];
    const baseYears = outcomes.BASE.forecast.years;
    return baseYears.map((y, i) => ({
      period: y.period as string,
      BULL: outcomes.BULL.forecast.years[i]?.derived.income.netIncome ?? null,
      BASE: outcomes.BASE.forecast.years[i]?.derived.income.netIncome ?? null,
      BEAR: outcomes.BEAR.forecast.years[i]?.derived.income.netIncome ?? null,
    }));
  }, [outcomes]);

  /* ---- Sensitivity matrices ---- */
  const sensitivities = useMemo(() => {
    if (!outcomes || !baseResolved) return null;

    const payout = assumptions.dividendPayoutRatio;
    const shares = assumptions.dilutedShareCount;
    const baseForecast = outcomes.BASE.forecast;

    // (a) DDM: DPS stream = net income to common × payout ÷ diluted shares.
    const dps = baseForecast.years.map((y) =>
      shares > 0 ? Math.max(0, y.derived.income.netIncomeToCommon * payout) / shares : 0,
    );
    const ddm = ddmSensitivity(dps, range(0.08, 0.13, 6), range(0.01, 0.04, 4));

    // (b) Residual income: ROE × Ke on FY2026E book value per share.
    const bvps =
      baseResolved.inputs.commonSharesOutstanding > 0
        ? baseResolved.derived.balance.commonEquity / baseResolved.inputs.commonSharesOutstanding
        : 0;
    const roeKe = roeKeSensitivity({
      bookValuePerShare: bvps,
      roeValues: range(0.08, 0.18, 6),
      keValues: range(0.08, 0.13, 6),
      terminalGrowth: scenarios.BASE.terminalGrowth,
      horizonYears: 5,
      payoutRatio: payout,
    });

    // (c) First-order NIM × credit-loss sensitivity of FY2031E net income.
    const lastYear = baseForecast.years[baseForecast.years.length - 1];
    const avgIEA = lastYear?.inputs.averageInterestEarningAssets ?? 0;
    const avgLoans = lastYear?.inputs.averageLoans ?? 0;
    const taxRate = baseResolved.inputs.effectiveTaxRate;
    const baseNetIncome = lastYear?.derived.income.netIncome ?? 0;
    const baseNim = scenarios.BASE.netInterestMargin;
    const baseLoss = scenarios.BASE.creditLossRate;
    // Average balances are not exposed by the SEC companyfacts source: with a
    // zero denominator every cell would equal the anchor — a matrix that looks
    // like a sensitivity but never moves. Show nothing instead.
    const nimLoss =
      avgIEA > 0 && avgLoans > 0
        ? transformSensitivity(
            range(0.024, 0.036, 7),
            range(0.002, 0.012, 6),
            (nim, loss) => {
              const delta = ((nim - baseNim) * avgIEA - (loss - baseLoss) * avgLoans) * (1 - taxRate);
              const value = baseNetIncome + delta;
              return Number.isFinite(value) ? value : null;
            },
            'NIM',
            'Credit-loss rate',
          )
        : null;

    // (d) P/TBV × ROTCE on FY2026E tangible book value per share.
    const tbvps = baseResolved.derived.tbvps;
    const ptbv =
      tbvps != null && tbvps > 0
        ? ptbvRotceSensitivity({
            tangibleBookValuePerShare: tbvps,
            ptbvValues: range(1.0, 2.5, 7),
            rotceValues: range(0.1, 0.2, 6),
          })
        : null;

    return { ddm, roeKe, nimLoss, ptbv };
  }, [outcomes, baseResolved, assumptions, scenarios]);

  const pctAxis = (v: number): string => `${(v * 100).toFixed(2)}%`;
  const xAxis = (v: number): string => `${v.toFixed(2)}x`;
  const usd2 = (v: number): string => f.usd(v, 2);
  const num0 = (v: number): string => f.num(v);

  return (
    <div>
      <PageHeader
        index="08"
        title="Scenario Analysis"
        subtitle="Bull, base and bear assumptions with valuation outcomes and four sensitivity matrices. Scenarios overlay the shared forecast engine — the active scenario drives valuation and other pages."
        actions={
          <button className="btn" onClick={resetScenarios} title="Restore the default BULL / BASE / BEAR assumption set.">
            Reset scenarios
          </button>
        }
      />

      <div className="p-4 flex flex-col gap-3">
        {/* Active scenario selector */}
        <div className="panel px-3 py-2 flex flex-wrap items-center gap-2">
          <span className="label-xs">Active scenario</span>
          {SCENARIO_IDS.map((id) => (
            <button
              key={id}
              className={`btn ${activeScenario === id ? 'btn-active' : ''} ${activeScenario === id ? SCENARIO_STYLE[id].header : ''}`}
              onClick={() => setActiveScenario(id)}
              title={`Set ${id} as the active scenario for valuation, report and other pages.`}
            >
              {id}
            </button>
          ))}
          <span className="text-[10px] text-terminal-dim ml-1">
            Active: <span className={`num ${SCENARIO_STYLE[activeScenario].header}`}>{activeScenario}</span> — used by the valuation
            module and the research report. Base period: <span className="num text-terminal-muted">{baseLabel}</span>.
          </span>
        </div>

        {!outcomes || !baseResolved ? (
          <EmptyState
            title="No base period"
            message="Scenarios need a resolved FY2026E (or FY2025) base period to run the forecast engine. Check the model status warnings on the Forecast page and the data on Settings."
          />
        ) : (
          <>
            {/* ------------------------------------------------------ */}
            {/* 1. Scenario editors                                     */}
            {/* ------------------------------------------------------ */}
            <div className="grid gap-3 lg:grid-cols-3">
              {SCENARIO_IDS.map((id) => {
                const s = scenarios[id];
                const style = SCENARIO_STYLE[id];
                const isActive = activeScenario === id;
                return (
                  <section key={id} className={`panel flex flex-col ${isActive ? style.accent : ''}`}>
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-terminal-border">
                      <h2 className={`text-[11px] font-semibold uppercase tracking-wider ${style.header}`}>{s.label}</h2>
                      {isActive && (
                        <span className={`num text-[9px] border px-1 ${style.header} ${style.accent}`}>ACTIVE</span>
                      )}
                      <span className="ml-auto text-[9px] text-terminal-dim num">{id}</span>
                    </div>
                    <div className="p-3 flex flex-col">
                      <p className="text-[10px] text-terminal-dim leading-relaxed mb-1.5">{style.blurb}</p>
                      <div className="border border-terminal-border/60 px-2 py-0.5 bg-terminal-bg/40">
                        {SCENARIO_SPECS.map((spec) => (
                          <AssumptionInput
                            key={spec.key}
                            label={spec.label}
                            value={s[spec.key]}
                            onChange={(v) => setScenarioParam(id, spec.key, v)}
                            definition={spec.definition}
                            percent
                            unit="%"
                            min={spec.key === 'terminalGrowth' || spec.key === 'costOfEquity' ? 0 : -100}
                            max={100}
                          />
                        ))}
                      </div>
                      <div className="flex gap-1.5 mt-2">
                        <button
                          className={`btn flex-1 justify-center ${isActive ? 'btn-active' : ''}`}
                          onClick={() => setActiveScenario(id)}
                          disabled={isActive}
                        >
                          {isActive ? 'Active' : 'Make active'}
                        </button>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {/* ------------------------------------------------------ */}
            {/* 2. Scenario outcomes comparison                         */}
            {/* ------------------------------------------------------ */}
            <Panel
              title="Scenario outcomes"
              description="All three scenarios run through the same forecast engine from the same base period; only the scenario overlay differs."
              meta={`Base ${baseLabel}`}
            >
              <div className="overflow-x-auto border border-terminal-border">
                <table className="w-full border-collapse min-w-max">
                  <thead>
                    <tr>
                      <th className="th text-left">Metric</th>
                      {SCENARIO_IDS.map((id) => (
                        <th
                          key={id}
                          className={`th min-w-[150px] ${
                            id === 'BASE' ? 'bg-terminal-hover text-terminal-orange' : ''
                          }`}
                          title={id === 'BASE' ? 'Base case (highlighted)' : `${id} case`}
                        >
                          {scenarios[id].label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.id} className="hover:bg-terminal-hover">
                        <td className="td td-left text-terminal-muted" title={row.definition}>
                          {row.label}
                        </td>
                        {SCENARIO_IDS.map((id) => {
                          const o = outcomes[id];
                          const v = row.get(o);
                          const errs = row.errors?.(o) ?? [];
                          const display =
                            v == null
                              ? '—'
                              : row.format === 'pct'
                                ? f.pct(v)
                                : row.format === 'usd'
                                  ? f.usd(v)
                                  : f.num(v);
                          return (
                            <td
                              key={id}
                              className={`td ${id === 'BASE' ? 'bg-terminal-hover' : ''}`}
                              title={`${row.label} · ${scenarios[id].label} · ${row.definition}`}
                            >
                              <span className={v == null ? 'text-terminal-dim' : ''}>{display}</span>
                              {errs.length > 0 && (
                                <div className="text-[9px] text-terminal-neg text-left leading-tight mt-0.5" title={errs.join(' · ')}>
                                  {errs.join(' · ')}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] text-terminal-dim mt-1.5">
                Red text under a value is a model validation error (for example terminal growth at or above the cost of equity) — the
                value is withheld because it is not mathematically defined, not because data is missing.
              </p>
            </Panel>

            {/* ------------------------------------------------------ */}
            {/* 3. Per-scenario net income chart                        */}
            {/* ------------------------------------------------------ */}
            <ChartCard
              title="Net income by scenario"
              description="Grouped forecast net income (USD m) for FY2027E–FY2031E under each scenario's assumptions."
              meta="USD m"
              footer="Bars come from each scenario's own run of the forecast engine — they are not scaled from a single base path."
            >
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={scenarioNiData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid {...GRID_PROPS} />
                  <XAxis dataKey="period" {...AXIS_PROPS} />
                  <YAxis {...AXIS_PROPS} width={52} />
                  <RTooltip {...TOOLTIP_PROPS} formatter={(v) => `${f.num(Number(v))} USD m`} />
                  <Legend {...LEGEND_PROPS} />
                  <Bar dataKey="BULL" name="BULL" fill={SCENARIO_STYLE.BULL.chart} isAnimationActive={false} />
                  <Bar dataKey="BASE" name="BASE" fill={SCENARIO_STYLE.BASE.chart} isAnimationActive={false} />
                  <Bar dataKey="BEAR" name="BEAR" fill={SCENARIO_STYLE.BEAR.chart} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* ------------------------------------------------------ */}
            {/* 4. Sensitivity matrices                                 */}
            {/* ------------------------------------------------------ */}
            <div className="grid gap-3 xl:grid-cols-2">
              <Panel
                title="DDM sensitivity — Ke × terminal growth"
                description="Dividend discount value per share at each cost-of-equity (rows) and terminal-growth (columns) pair, discounting the base-case dividend stream (net income to common × payout ÷ diluted shares) for FY2027E–FY2031E."
                meta="USD / share"
              >
                {sensitivities ? (
                  <HeatTable
                    matrix={sensitivities.ddm}
                    filename="jr-terminal-sensitivity-ddm.csv"
                    format={usd2}
                    axisFormat={pctAxis}
                    tint="orange"
                    nullTitle="Ke ≤ g — the Gordon terminal value is undefined when the discount rate does not exceed terminal growth."
                    meta={[`Base scenario DPS stream · payout ${(assumptions.dividendPayoutRatio * 100).toFixed(1)}%`]}
                  />
                ) : (
                  <p className="text-[11px] text-terminal-muted">Sensitivity unavailable — no base period resolved.</p>
                )}
              </Panel>

              <Panel
                title="Residual income sensitivity — ROE × Ke"
                description="Residual-income value per share at each ROE (rows) and cost-of-equity (columns), on a five-year constant-book proxy using FY2026E book value per share, the base-case terminal growth and the payout assumption."
                meta="USD / share"
              >
                {sensitivities ? (
                  <HeatTable
                    matrix={sensitivities.roeKe}
                    filename="jr-terminal-sensitivity-roe-ke.csv"
                    format={usd2}
                    axisFormat={pctAxis}
                    tint="orange"
                    nullTitle="Ke ≤ terminal growth — terminal residual income cannot be capitalised."
                    meta={[
                      `Terminal growth ${(scenarios.BASE.terminalGrowth * 100).toFixed(2)}% · horizon 5y · payout ${(assumptions.dividendPayoutRatio * 100).toFixed(1)}%`,
                    ]}
                  />
                ) : (
                  <p className="text-[11px] text-terminal-muted">Sensitivity unavailable — no base period resolved.</p>
                )}
              </Panel>

              <Panel
                title="FY2031E net income — NIM × credit-loss rate"
                description="First-order sensitivity of FY2031E net income (USD m) around the base case: ΔNI ≈ ((NIM − base NIM) × average earning assets − (loss rate − base loss rate) × average loans) × (1 − tax rate), anchored on the base-case FY2031E net income. A local linear approximation — not a re-run of the model."
                meta="USD m"
              >
                {sensitivities?.nimLoss ? (
                  <HeatTable
                    matrix={sensitivities.nimLoss}
                    filename="jr-terminal-sensitivity-nim-credit.csv"
                    format={num0}
                    axisFormat={pctAxis}
                    tint="green"
                    nullTitle="Not available for this parameter combination."
                    meta={[
                      `Anchor: BASE FY2031E net income · NIM base ${(scenarios.BASE.netInterestMargin * 100).toFixed(2)}% · loss-rate base ${(scenarios.BASE.creditLossRate * 100).toFixed(2)}%`,
                    ]}
                  />
                ) : (
                  <p className="text-[11px] text-terminal-muted">
                    {sensitivities
                      ? 'Not computable — average interest-earning assets and average loans are not exposed by the SEC companyfacts source, so there is no denominator for this approximation. No substitute value is used.'
                      : 'Sensitivity unavailable — no base period resolved.'}
                  </p>
                )}
              </Panel>

              <Panel
                title="P/TBV × ROTCE — implied price"
                description="Implied price per share = P/TBV multiple × FY2026E tangible book value per share. The ROTCE axis is informational: it frames the multiple an analyst would justify for that return level."
                meta="USD / share"
              >
                {sensitivities?.ptbv ? (
                  <HeatTable
                    matrix={sensitivities.ptbv}
                    filename="jr-terminal-sensitivity-ptbv-rotce.csv"
                    format={usd2}
                    axisFormat={pctAxis}
                    rowFormat={xAxis}
                    tint="orange"
                    nullTitle="Not available — FY2026E tangible book value per share could not be computed."
                    meta={[`FY2026E TBVPS basis · base ${baseLabel}`]}
                  />
                ) : (
                  <p className="text-[11px] text-terminal-muted">
                    {sensitivities
                      ? 'Not computable — FY2026E tangible book value per share is unavailable (goodwill or intangibles not tagged for the period). No substitute value is used.'
                      : 'Sensitivity unavailable — no base period resolved.'}
                  </p>
                )}
              </Panel>
            </div>

            {/* ------------------------------------------------------ */}
            {/* 5. Footer                                               */}
            {/* ------------------------------------------------------ */}
            <p className="text-[10px] text-terminal-dim leading-relaxed border-t border-terminal-border pt-2">
              Scenarios are analytical constructs, not predictions — they are internally consistent assumption sets used to frame a
              range of outcomes. {DISCLAIMER}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
