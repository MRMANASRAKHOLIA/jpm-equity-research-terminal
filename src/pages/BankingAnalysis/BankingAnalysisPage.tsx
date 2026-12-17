import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import ChartCard from '../../components/charts/ChartCard';
import EmptyState from '../../components/ui/EmptyState';
import KpiCard from '../../components/ui/KpiCard';
import ClassificationBadge from '../../components/ui/ClassificationBadge';
import {
  AXIS_PROPS,
  CHART_COLORS,
  GRID_PROPS,
  LEGEND_PROPS,
  TOOLTIP_PROPS,
} from '../../components/charts/chartTheme';
import { useFormat, useModel } from '../../store/useModel';
import { useStore } from '../../store/useStore';
import { DEMO_DATASET } from '../../data/demo/demoData';
import { DISCLAIMER, periodType, type DataClassification, type FiscalPeriod } from '../../types';
import type { Model, ResolvedPeriod } from '../../engine/dataset';
import { hasInputs, inputOrNull } from '../../engine/dataset';
import {
  averageBalance,
  computeAssetYield,
  computeFundingCost,
  computeGrowth,
  computeNetYield,
  mixShare,
} from '../../engine/bankingMetrics';
import PeriodGrid, { GridLegend, type GridRow } from './PeriodGrid';

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

interface SectionProps {
  model: Model;
  periods: FiscalPeriod[];
}

type ValueFn = (rp: ResolvedPeriod, prev: ResolvedPeriod | null, index: number) => number | null | undefined;

function buildComputed(periods: FiscalPeriod[], model: Model, fn: ValueFn): Partial<Record<FiscalPeriod, number | null>> {
  const out: Partial<Record<FiscalPeriod, number | null>> = {};
  periods.forEach((p, i) => {
    const rp = model.resolved[p];
    const prev = i > 0 ? model.resolved[periods[i - 1]] : null;
    const v = fn(rp, prev, i);
    out[p] = v == null || !Number.isFinite(v) ? null : v;
  });
  return out;
}

function buildGrowth(
  periods: FiscalPeriod[],
  model: Model,
  get: (rp: ResolvedPeriod) => number | null | undefined,
): Partial<Record<FiscalPeriod, number | null>> {
  return buildComputed(periods, model, (rp, prev) => (prev ? computeGrowth(get(rp), get(prev)) : null));
}

/** Period-average of a period-end balance series (FY2021 uses period-end only).
 * Null when either end is NOT_TAGGED: an average over a missing balance would
 * silently pull the series toward zero. */
function buildAverage(
  periods: FiscalPeriod[],
  model: Model,
  endOf: (rp: ResolvedPeriod) => number | null,
): Partial<Record<FiscalPeriod, number | null>> {
  const out: Partial<Record<FiscalPeriod, number | null>> = {};
  periods.forEach((p, i) => {
    const cur = endOf(model.resolved[p]);
    if (cur == null) {
      out[p] = null;
      return;
    }
    if (i === 0) {
      out[p] = cur;
      return;
    }
    const prev = endOf(model.resolved[periods[i - 1]]);
    out[p] = prev == null ? null : averageBalance(prev, cur);
  });
  return out;
}

function periodClassification(rp: ResolvedPeriod): DataClassification {
  // Reported SEC facts outrank user overrides; demonstration data is never
  // labelled as reported.
  const hasReported = Object.values(rp.classifications ?? {}).some((c) => c === 'REPORTED_ACTUAL');
  if (hasReported) return 'REPORTED_ACTUAL';
  if (rp.isDemo) return 'DEMONSTRATION';
  if (periodType(rp.period) === 'FORECAST') return 'FORECAST';
  if (rp.overrides.length > 0) return 'USER_ENTERED';
  return 'MODEL_CALCULATED';
}

/** Compact USD-millions axis ticks (values are already in millions). */
function usdTick(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}T`;
  if (abs >= 1000) return `${Math.round(v / 1000)}B`;
  return String(Math.round(v));
}

const SEGMENT_COLORS: Record<string, string> = {
  CCB: CHART_COLORS.orange,
  CIB: CHART_COLORS.blue,
  AWM: CHART_COLORS.green,
  CORP: CHART_COLORS.grey,
};

/* ------------------------------------------------------------------ */
/* 1. NII                                                              */
/* ------------------------------------------------------------------ */

function NiiSection({ model, periods }: SectionProps) {
  const f = useFormat();
  const dataSource = useStore((s) => s.dataSource);

  const rows: GridRow[] = [
    {
      id: 'interest-income',
      label: 'Interest income',
      kind: 'input',
      basis: 'INCOME',
      definition:
        'Total interest earned on loans, securities and other interest-earning assets before funding expense (USD millions).',
      values: buildComputed(periods, model, (rp) => rp.inputs.interestIncome),
    },
    {
      id: 'interest-expense',
      label: 'Interest expense',
      kind: 'input',
      basis: 'INCOME',
      definition: 'Interest paid on deposits and borrowings — the cost of funding (USD millions).',
      values: buildComputed(periods, model, (rp) => rp.inputs.interestExpense),
    },
    {
      id: 'nii',
      label: 'Net interest income (NII)',
      kind: 'formula',
      basis: 'INCOME',
      emphasis: 'total',
      formula: 'NII = interest income − interest expense',
      definition: 'Net interest income earned in the period after deducting funding expense.',
      values: buildComputed(periods, model, (rp) => rp.derived.netInterestIncome),
    },
    {
      id: 'nii-growth',
      label: 'NII growth (period on period)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      formula: 'growth = (NIIₜ − NIIₜ₋₁) / |NIIₜ₋₁|',
      definition: 'Growth in net interest income versus the immediately preceding fiscal period.',
      values: buildGrowth(periods, model, (rp) => rp.derived.netInterestIncome),
    },
  ];

  /* ---- Earning-asset driver breakdown (balances vs income) ---- */

  const avgIea = buildComputed(periods, model, (rp) => inputOrNull(rp, 'averageInterestEarningAssets'));
  const driverDefs: GridRow[] = [
    {
      id: 'iea',
      label: 'Interest-earning assets — average',
      kind: 'input',
      basis: 'BALANCE',
      definition:
        'Period-average balance of interest-earning assets. This is the denominator of net yield (NII ÷ average interest-earning assets).',
      values: avgIea,
    },
    {
      id: 'loans',
      label: 'Loans — average balance',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Period-average total loans (denominator for charge-off and provision rates).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'averageLoans')),
    },
    {
      id: 'securities',
      label: 'Investment securities — average balance',
      kind: 'formula',
      basis: 'BALANCE',
      formula: 'average = (prior period-end + current period-end) / 2',
      definition:
        'Average investment-securities balance derived from period-end balances (no average is supplied by the dataset). FY2021 uses period-end only.',
      values: buildAverage(periods, model, (rp) => inputOrNull(rp, 'investmentSecurities')),
    },
    {
      id: 'deposits-with-banks',
      label: 'Deposits with banks — average balance',
      kind: 'formula',
      basis: 'BALANCE',
      formula: 'average = (prior period-end + current period-end) / 2',
      definition:
        'Average interest-bearing balances placed with other financial institutions, derived from period-end balances. FY2021 uses period-end only.',
      values: buildAverage(periods, model, (rp) => inputOrNull(rp, 'depositsWithBanks')),
    },
    {
      id: 'ib-deposits',
      label: 'Interest-bearing deposits — average balance',
      kind: 'formula',
      basis: 'BALANCE',
      formula: 'average = (prior period-end + current period-end) / 2',
      definition:
        'Average customer deposits that pay interest, derived from period-end balances. FY2021 uses period-end only.',
      values: buildAverage(periods, model, (rp) => inputOrNull(rp, 'interestBearingDeposits')),
    },
    {
      id: 'borrowings',
      label: 'Borrowings & wholesale funding — average balance',
      kind: 'formula',
      basis: 'BALANCE',
      formula: 'federal funds + repos + short-term borrowings + long-term debt; average = (prior + current period-end) / 2',
      definition:
        'Average interest-bearing non-deposit funding (federal funds purchased, repurchase agreements, short-term borrowings and long-term debt). FY2021 uses period-end only.',
      values: buildAverage(periods, model, (rp) => {
        // Incomplete when any component is NOT_TAGGED: the sum would quietly
        // omit that funding line, so the row shows an em dash instead.
        if (!hasInputs(rp, 'federalFundsPurchased', 'repurchaseAgreements', 'shortTermBorrowings', 'longTermDebt')) {
          return null;
        }
        return (
          (inputOrNull(rp, 'federalFundsPurchased') ?? 0) +
          (inputOrNull(rp, 'repurchaseAgreements') ?? 0) +
          (inputOrNull(rp, 'shortTermBorrowings') ?? 0) +
          (inputOrNull(rp, 'longTermDebt') ?? 0)
        );
      }),
    },
    {
      id: 'nii-income',
      label: 'Net interest income — period income',
      kind: 'formula',
      basis: 'INCOME',
      formula: 'NII = interest income − interest expense',
      definition: 'Income measure (not a balance): net interest income generated in the period.',
      values: buildComputed(periods, model, (rp) => rp.derived.netInterestIncome),
    },
  ];

  const shareSub = (vals: Partial<Record<FiscalPeriod, number | null>>): Partial<Record<FiscalPeriod, ReactNode>> => {
    const out: Partial<Record<FiscalPeriod, ReactNode>> = {};
    for (const p of periods) {
      const v = vals[p];
      const iea = inputOrNull(model.resolved[p], 'averageInterestEarningAssets');
      const s = v != null && iea != null ? mixShare(v, iea) : null;
      out[p] = s != null ? f.pct(s) : '—';
    }
    return out;
  };

  const driverRows: GridRow[] = driverDefs.map((d) =>
    d.basis === 'BALANCE' ? { ...d, sub: shareSub(d.values) } : d,
  );

  const chartData = periods.map((p) => {
    const rp = model.resolved[p];
    return {
      period: p,
      interestIncome: rp.inputs.interestIncome,
      interestExpense: rp.inputs.interestExpense,
      nii: rp.derived.netInterestIncome,
    };
  });

  return (
    <>
      <Panel
        title="Net interest income"
        description="NII = interest income − interest expense for each fiscal period (FY2021–FY2026E plus forecast years FY2027E–FY2031E from the model)."
        meta="USD millions"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={rows} />
      </Panel>

      <ChartCard
        title="Interest income, funding expense and NII"
        description="Stacked bars decompose interest income into funding expense and NII; the line traces NII."
        footer="Stack total = interest income (interest expense + NII segment). Values are period flows in USD millions."
      >
        <ResponsiveContainer width="100%" height={240}>
          <ComposedChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
            <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
            <Legend {...LEGEND_PROPS} />
            <Bar dataKey="interestExpense" name="Interest expense" stackId="nii" fill={CHART_COLORS.dim} />
            <Bar dataKey="nii" name="NII (stacked)" stackId="nii" fill={CHART_COLORS.orange} />
            <Line dataKey="nii" name="NII trend" stroke={CHART_COLORS.green} strokeWidth={1.5} dot={{ r: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <Panel
        title="Earning-asset drivers — balances vs income"
        description="Average balances of the main interest-earning asset and funding drivers, with each driver's share of average interest-earning assets (mixShare). Funding rows are liabilities; their share is a funding-coverage indicator against the earning-asset base, not an asset-mix share."
        meta="BALANCE = period balance · INCOME = period flow"
      >
        <GridLegend extra="share shown under each balance = mixShare(driver, average interest-earning assets)" />
        <PeriodGrid periods={periods} rows={driverRows} />
        <p className="text-[10px] text-terminal-dim mt-1.5">
          Averages of period-end balances use (prior period-end + current period-end) ÷ 2; FY2021 has no prior period
          and uses period-end.{' '}
          {dataSource === 'SEC'
            ? 'Average balances for loans, interest-earning assets and interest-bearing liabilities are not exposed by the SEC companyfacts API — those rows show an em dash (NO DATA), never a substitute value.'
            : 'Loans, interest-earning assets and interest-bearing liabilities are supplied as period averages by the demonstration dataset.'}
        </p>
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Net yield / NIM                                                  */
/* ------------------------------------------------------------------ */

function NimSection({ model, periods }: SectionProps) {
  const dataSource = useStore((s) => s.dataSource);
  const demoSeries = dataSource === 'DEMO';
  const [view, setView] = useState<'ANNUAL' | 'QUARTERLY'>('ANNUAL');
  const [kpiPeriod, setKpiPeriod] = useState<FiscalPeriod>('FY2025');
  const kpiP = periods.includes(kpiPeriod) ? kpiPeriod : periods[periods.length - 1];
  const kpiIdx = periods.indexOf(kpiP);
  const kpiRp = model.resolved[kpiP];
  const kpiPrev = kpiIdx > 0 ? model.resolved[periods[kpiIdx - 1]] : null;

  // Null-safe: average balances are NOT_TAGGED in the SEC source, so every
  // yield below is an em dash rather than a figure over a zero denominator.
  const netYield = (rp: ResolvedPeriod): number | null => {
    const iea = inputOrNull(rp, 'averageInterestEarningAssets');
    return iea == null ? null : computeNetYield(rp.derived.netInterestIncome, iea);
  };
  const assetYield = (rp: ResolvedPeriod): number | null => {
    const iea = inputOrNull(rp, 'averageInterestEarningAssets');
    return iea == null ? null : computeAssetYield(rp.inputs.interestIncome, iea);
  };
  const fundingCost = (rp: ResolvedPeriod): number | null => {
    const abl = inputOrNull(rp, 'averageInterestBearingLiabilities');
    return abl == null ? null : computeFundingCost(rp.inputs.interestExpense, abl);
  };

  const rows: GridRow[] = [
    {
      id: 'net-yield',
      label: 'Net yield (annualised NII ÷ avg earning assets)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'net yield = NII ÷ average interest-earning assets × (basis days ÷ period days)',
      definition:
        'Annualised net interest yield: net interest income generated per dollar of average interest-earning assets. Annual periods use a 365/365 basis.',
      values: buildComputed(periods, model, (rp) => netYield(rp)),
    },
    {
      id: 'asset-yield',
      label: 'Asset yield (gross)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'asset yield = interest income ÷ average interest-earning assets',
      definition: 'Annualised gross yield earned on the interest-earning asset base, before funding cost.',
      values: buildComputed(periods, model, (rp) => assetYield(rp)),
    },
    {
      id: 'funding-cost',
      label: 'Funding cost',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'funding cost = interest expense ÷ average interest-bearing liabilities',
      definition: 'Annualised cost of interest-bearing funding (deposits that pay interest plus borrowings).',
      values: buildComputed(periods, model, (rp) => fundingCost(rp)),
    },
    {
      id: 'spread',
      label: 'Spread (asset yield − funding cost)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'spread = asset yield − funding cost',
      definition:
        'Gross spread between asset yield and funding cost. Cross-check: this is not identical to net yield, because net yield is measured on total earning assets while funding cost is measured on interest-bearing liabilities.',
      values: buildComputed(periods, model, (rp) => {
        const a = assetYield(rp);
        const b = fundingCost(rp);
        if (a == null || b == null) return null;
        return a - b;
      }),
    },
  ];

  const annualData = periods.map((p) => {
    const rp = model.resolved[p];
    const y = netYield(rp);
    return { period: p, yield: y == null ? null : y * 100 };
  });

  const quarterlyData = demoSeries
    ? DEMO_DATASET.quarterly.map((q) => ({
        period: q.period,
        yield: q.netYield * 100,
      }))
    : [];

  const chartData = view === 'ANNUAL' || !demoSeries ? annualData : quarterlyData;

  const kpi = {
    netYield: netYield(kpiRp),
    assetYield: assetYield(kpiRp),
    fundingCost: fundingCost(kpiRp),
    spread:
      assetYield(kpiRp) != null && fundingCost(kpiRp) != null
        ? (assetYield(kpiRp) as number) - (fundingCost(kpiRp) as number)
        : null,
  };
  const kpiPrevYield = kpiPrev
    ? {
        netYield: netYield(kpiPrev),
        assetYield: assetYield(kpiPrev),
        fundingCost: fundingCost(kpiPrev),
        spread:
          assetYield(kpiPrev) != null && fundingCost(kpiPrev) != null
            ? (assetYield(kpiPrev) as number) - (fundingCost(kpiPrev) as number)
            : null,
      }
    : null;

  return (
    <>
      <Panel
        title="Annualised net yield & cross-check"
        description="Annualised net yield = NII ÷ average interest-earning assets. The cross-check strip decomposes it into asset yield, funding cost and the resulting gross spread."
        meta="annual periods · 365/365 basis"
        actions={
          <select
            className="select"
            value={kpiP}
            onChange={(e) => setKpiPeriod(e.target.value as FiscalPeriod)}
            aria-label="Cross-check period"
          >
            {periods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        }
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={rows} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
          <KpiCard
            label="Net yield"
            definition="Annualised NII ÷ average interest-earning assets (365/365)."
            value={kpi.netYield}
            previous={kpiPrevYield?.netYield ?? null}
            previousPeriod={kpiIdx > 0 ? periods[kpiIdx - 1] : undefined}
            period={kpiP}
            format="pct"
          />
          <KpiCard
            label="Asset yield"
            definition="Annualised interest income ÷ average interest-earning assets."
            value={kpi.assetYield}
            previous={kpiPrevYield?.assetYield ?? null}
            previousPeriod={kpiIdx > 0 ? periods[kpiIdx - 1] : undefined}
            period={kpiP}
            format="pct"
          />
          <KpiCard
            label="Funding cost"
            definition="Annualised interest expense ÷ average interest-bearing liabilities."
            value={kpi.fundingCost}
            previous={kpiPrevYield?.fundingCost ?? null}
            previousPeriod={kpiIdx > 0 ? periods[kpiIdx - 1] : undefined}
            period={kpiP}
            format="pct"
          />
          <KpiCard
            label="Gross spread"
            definition="Asset yield − funding cost. Cross-check against net yield."
            value={kpi.spread}
            previous={kpiPrevYield?.spread ?? null}
            previousPeriod={kpiIdx > 0 ? periods[kpiIdx - 1] : undefined}
            period={kpiP}
            format="pct"
          />
        </div>
      </Panel>

      <ChartCard
        title="Net yield trend"
        description="Annual net yield by fiscal period, or the quarterly demonstration series (2024Q1–2025Q4)."
        actions={
          <span className="flex gap-1.5">
            <button
              className={`btn ${view === 'ANNUAL' ? 'btn-active' : ''}`}
              onClick={() => setView('ANNUAL')}
              type="button"
            >
              Annual
            </button>
            <button
              className={`btn ${view === 'QUARTERLY' ? 'btn-active' : ''}`}
              onClick={() => setView('QUARTERLY')}
              type="button"
              disabled={!demoSeries}
              title={demoSeries ? undefined : 'Quarterly series exists only in demonstration mode'}
            >
              Quarterly
            </button>
          </span>
        }
        meta={view === 'ANNUAL' && demoSeries ? 'FY periods' : demoSeries ? '2024Q1–2025Q4' : 'FY periods'}
        footer={
          !demoSeries
            ? 'Annual points are computed from the resolved model (NII ÷ average interest-earning assets). Quarterly yield data is not exposed by the SEC source — demonstration only.'
            : view === 'ANNUAL'
              ? 'Annual points are computed from the resolved model (NII ÷ average interest-earning assets).'
              : 'Quarterly points come from the demonstration quarterly series (netYield field) — synthetic data, not reported results.'
        }
      >
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={(v) => `${Number(v).toFixed(2)}%`} />
            <RTooltip
              {...TOOLTIP_PROPS}
              formatter={(value) => `${Number(value).toFixed(2)}%`}
            />
            <Legend {...LEGEND_PROPS} />
            <Line
              dataKey="yield"
              name={view === 'ANNUAL' ? 'Net yield (annual)' : 'Net yield (quarterly)'}
              stroke={CHART_COLORS.orange}
              strokeWidth={1.8}
              dot={{ r: 2 }}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <Panel title="Reporting basis — GAAP vs FTE" description="Reporting-basis disclosure for net interest income.">
        <EmptyState
          title="FTE basis not available — import required"
          message="GAAP net interest income and fully taxable-equivalent (FTE) managed net interest income are different reporting bases and are not interchangeable. The loaded dataset contains GAAP NII only — no FTE adjustment data is present, so no FTE figures are shown or estimated. Import FTE data via Settings → Data to display this basis alongside GAAP."
        />
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Loans                                                            */
/* ------------------------------------------------------------------ */

function LoansSection({ model, periods }: SectionProps) {
  const f = useFormat();
  const dataSource = useStore((s) => s.dataSource);

  const rows: GridRow[] = [
    {
      id: 'avg-loans',
      label: 'Average loans',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Period-average total loans — denominator for net charge-off and provision rates.',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'averageLoans')),
    },
    {
      id: 'ending-loans',
      label: 'Ending loans',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Total loans at period end, net of unearned income and before allowance for credit losses.',
      values: buildComputed(periods, model, (rp) => rp.inputs.loans),
    },
    {
      id: 'yoy-growth',
      label: 'Loan growth (period on period)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      formula: 'growth = (loansₜ − loansₜ₋₁) / |loansₜ₋₁|',
      definition: 'Growth in ending loans versus the previous fiscal period.',
      values: buildGrowth(periods, model, (rp) => rp.inputs.loans),
    },
    {
      id: 'loans-to-iea',
      label: 'Loans ÷ average interest-earning assets',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      formula: 'share = average loans ÷ average interest-earning assets',
      definition: 'Share of the average interest-earning asset base held in loans (mixShare).',
      values: buildComputed(periods, model, (rp) => {
        const avgLoans = inputOrNull(rp, 'averageLoans');
        const iea = inputOrNull(rp, 'averageInterestEarningAssets');
        return avgLoans != null && iea != null ? mixShare(avgLoans, iea) : null;
      }),
    },
  ];

  const chartData = periods.map((p, i) => {
    const rp = model.resolved[p];
    const prev = i > 0 ? model.resolved[periods[i - 1]] : null;
    const g = prev ? computeGrowth(rp.inputs.loans, prev.inputs.loans) : null;
    return { period: p, loans: rp.inputs.loans, growth: g == null ? null : g * 100 };
  });

  const mixRows: GridRow[] = [
    { id: 'mix-consumer', label: 'Consumer', kind: 'input', basis: 'BALANCE', definition: 'Consumer (retail) loan balances.', values: {} },
    { id: 'mix-card', label: 'Credit card', kind: 'input', basis: 'BALANCE', definition: 'Credit card receivable balances.', values: {} },
    { id: 'mix-mortgage', label: 'Residential mortgage', kind: 'input', basis: 'BALANCE', definition: 'First-lien and other residential mortgage balances.', values: {} },
    { id: 'mix-ci', label: 'Commercial & industrial (C&I)', kind: 'input', basis: 'BALANCE', definition: 'Commercial and industrial lending balances.', values: {} },
    { id: 'mix-cre', label: 'Commercial real estate (CRE)', kind: 'input', basis: 'BALANCE', definition: 'Commercial real estate lending balances.', values: {} },
  ];

  return (
    <>
      <Panel
        title="Loan portfolio — average, ending balance and growth"
        description="Average and period-end total loans with period-on-period growth. Figures use the loaded dataset (total loans only)."
        meta="USD millions"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={rows} />
      </Panel>

      <ChartCard
        title="Loans trend and growth"
        description="Ending loan balances (bars) with period-on-period growth (line, right axis)."
        footer="Bars: USD millions. Line: growth % versus the previous fiscal period."
      >
        <ResponsiveContainer width="100%" height={240}>
          <ComposedChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
            <YAxis yAxisId="right" orientation="right" {...AXIS_PROPS} width={40} tickFormatter={(v) => `${Number(v).toFixed(1)}%`} />
            <RTooltip
              {...TOOLTIP_PROPS}
              formatter={(value, name) => (name === 'Growth' ? `${Number(value).toFixed(2)}%` : f.num(Number(value)))}
            />
            <Legend {...LEGEND_PROPS} />
            <Bar dataKey="loans" name="Ending loans" fill={CHART_COLORS.orange} />
            <Line
              yAxisId="right"
              dataKey="growth"
              name="Growth"
              stroke={CHART_COLORS.green}
              strokeWidth={1.5}
              dot={{ r: 2 }}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <Panel
        title="Portfolio mix — sub-portfolio detail"
        description="Loan mix by sub-portfolio. The loaded dataset provides total loans only."
        meta="not imported"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={mixRows} />
        <div className="mt-2">
          <EmptyState
            title="Sub-portfolio data not available"
            message={
              dataSource === 'SEC'
                ? 'Sub-portfolio (consumer, credit card, mortgage, C&I, CRE) loan splits are reported in narrative filings, not in the XBRL companyfacts API, so they are shown as “—” rather than estimated. Total-loan figures above are real reported values.'
                : 'Sub-portfolio data not imported — import via Settings → Data. The current demonstration dataset reports total loans only; consumer, credit card, residential mortgage, C&I and CRE splits are shown as “—” rather than estimated or fabricated.'
            }
          />
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Deposits                                                         */
/* ------------------------------------------------------------------ */

function DepositsSection({ model, periods }: SectionProps) {
  const f = useFormat();

  const rows: GridRow[] = [
    {
      id: 'avg-deposits',
      label: 'Average deposits',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Period-average total customer deposits.',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'averageDeposits')),
    },
    {
      id: 'ending-deposits',
      label: 'Ending deposits',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Total customer deposits at period end (interest-bearing plus noninterest-bearing).',
      values: buildComputed(periods, model, (rp) => rp.inputs.deposits),
    },
    {
      id: 'deposit-growth',
      label: 'Deposit growth (period on period)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      formula: 'growth = (depositsₜ − depositsₜ₋₁) / |depositsₜ₋₁|',
      definition: 'Growth in ending deposits versus the previous fiscal period.',
      values: buildGrowth(periods, model, (rp) => rp.inputs.deposits),
    },
    {
      id: 'ib-deposits',
      label: 'Interest-bearing deposits',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Period-end deposit balances that pay interest (interest-bearing mix input).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'interestBearingDeposits')),
    },
    {
      id: 'nib-deposits',
      label: 'Noninterest-bearing deposits',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Period-end deposit balances that pay no interest — the lowest-cost funding.',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'noninterestBearingDeposits')),
    },
    {
      id: 'ib-share',
      label: 'Interest-bearing share of deposits',
      kind: 'formula',
      basis: 'SHARE',
      format: 'pct',
      formula: 'share = interest-bearing deposits ÷ (interest-bearing + noninterest-bearing deposits)',
      definition: 'Proportion of the deposit mix that bears interest; the complement is the noninterest-bearing share.',
      values: buildComputed(periods, model, (rp) => {
        const ib = inputOrNull(rp, 'interestBearingDeposits');
        const nib = inputOrNull(rp, 'noninterestBearingDeposits');
        return ib != null && nib != null ? mixShare(ib, ib + nib) : null;
      }),
    },
    {
      id: 'funding-cost',
      label: 'Funding cost (interest expense ÷ avg interest-bearing liabilities)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'funding cost = interest expense ÷ average interest-bearing liabilities × (basis days ÷ period days)',
      definition: 'Annualised cost of all interest-bearing funding (interest-bearing deposits plus borrowings).',
      values: buildComputed(periods, model, (rp) => {
        const abl = inputOrNull(rp, 'averageInterestBearingLiabilities');
        return abl == null ? null : computeFundingCost(rp.inputs.interestExpense, abl);
      }),
    },
  ];

  const mixData = periods.map((p) => {
    const rp = model.resolved[p];
    return {
      period: p,
      interestBearing: inputOrNull(rp, 'interestBearingDeposits'),
      noninterestBearing: inputOrNull(rp, 'noninterestBearingDeposits'),
    };
  });

  const fundingData = periods.map((p) => {
    const rp = model.resolved[p];
    const abl = inputOrNull(rp, 'averageInterestBearingLiabilities');
    const c = abl == null ? null : computeFundingCost(rp.inputs.interestExpense, abl);
    return { period: p, fundingCost: c == null ? null : c * 100 };
  });

  return (
    <>
      <Panel
        title="Deposit base & mix"
        description="Average and ending deposits, growth and the interest-bearing vs noninterest-bearing mix."
        meta="USD millions"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={rows} />
        <p className="text-[10px] text-terminal-dim mt-1.5">
          Deposit mix note: the FY2026E interest-bearing/noninterest-bearing split comes from the estimated Q4 balance
          sheet (nine-month actuals do not carry a period-end mix). FY2027E+ mix is modelled from the FY2026E share.
        </p>
      </Panel>

      <ChartCard
        title="Deposit mix — interest-bearing vs noninterest-bearing"
        description="Stacked period-end deposit balances by type."
        footer="Stack total = interest-bearing + noninterest-bearing deposits (period-end mix input). USD millions."
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={mixData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
            <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
            <Legend {...LEGEND_PROPS} />
            <Bar dataKey="interestBearing" name="Interest-bearing" stackId="mix" fill={CHART_COLORS.orange} />
            <Bar dataKey="noninterestBearing" name="Noninterest-bearing" stackId="mix" fill={CHART_COLORS.blue} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Funding cost trend"
        description="Annualised funding cost = interest expense ÷ average interest-bearing liabilities, by period."
        footer="Percent of average interest-bearing liabilities. Annual periods use a 365/365 basis."
      >
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={fundingData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={(v) => `${Number(v).toFixed(2)}%`} />
            <RTooltip {...TOOLTIP_PROPS} formatter={(value) => `${Number(value).toFixed(2)}%`} />
            <Legend {...LEGEND_PROPS} />
            <Line
              dataKey="fundingCost"
              name="Funding cost"
              stroke={CHART_COLORS.red}
              strokeWidth={1.8}
              dot={{ r: 2 }}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Segments (MANAGED basis)                                         */
/* ------------------------------------------------------------------ */

function SegmentsSection({ model, periods }: SectionProps) {
  const f = useFormat();
  const [selected, setSelected] = useState<FiscalPeriod>('FY2025');
  const p = periods.includes(selected) ? selected : periods[periods.length - 1];
  const idx = periods.indexOf(p);
  const rp = model.resolved[p];
  const prevRp = idx > 0 ? model.resolved[periods[idx - 1]] : null;
  const segments = rp.segments;
  const prevSegments = prevRp?.segments;
  const totalRevenue = segments ? segments.reduce((s, x) => s + x.netRevenue, 0) : 0;

  const groupedData = periods.map((pp) => {
    const segs = model.resolved[pp].segments ?? [];
    const byId = Object.fromEntries(segs.map((s) => [s.id, s.netRevenue]));
    return {
      period: pp,
      CCB: byId.CCB ?? null,
      CIB: byId.CIB ?? null,
      AWM: byId.AWM ?? null,
      CORP: byId.CORP ?? null,
    };
  });

  const isForecastPeriod = periodType(p) === 'FORECAST';

  return (
    <>
      <div className="border border-terminal-blue/50 bg-terminal-bg2 px-3 py-2 text-[11px] text-terminal-blue leading-relaxed">
        <span className="num uppercase tracking-wider font-semibold">MANAGED BASIS</span> — segment results are
        reported on a managed basis and are not combined with consolidated GAAP totals.
      </div>

      <Panel
        title="Segment snapshot"
        description="Net revenue, net income, expenses, year-on-year revenue growth and contribution to total managed net revenue for the selected period."
        meta="MANAGED basis"
        actions={
          <span className="flex items-center gap-2">
            <ClassificationBadge classification={periodClassification(rp)} small />
            <select
              className="select"
              value={p}
              onChange={(e) => setSelected(e.target.value as FiscalPeriod)}
              aria-label="Segment snapshot period"
            >
              {periods.map((pp) => (
                <option key={pp} value={pp}>
                  {pp}
                </option>
              ))}
            </select>
          </span>
        }
      >
        {!segments || segments.length === 0 ? (
          <EmptyState
            title="No segment data for this period"
            message="Segment results are not available for the selected period. Choose another period or import segment data via Settings → Data."
          />
        ) : (
          <>
            <p className="text-[10px] text-terminal-dim mb-2">
              Contribution is measured against the sum of managed-basis segment net revenue for {p}.{' '}
              {isForecastPeriod &&
                'Forecast-period segments are allocated from consolidated totals using the FY2025 managed-basis share pattern — model-allocated, not reported.'}
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {segments.map((seg) => {
                const prev = prevSegments?.find((s) => s.id === seg.id);
                const growth = prev ? computeGrowth(seg.netRevenue, prev.netRevenue) : null;
                const contribution = mixShare(seg.netRevenue, totalRevenue);
                const expenseData = periods.map((pp) => {
                  const s = model.resolved[pp].segments?.find((x) => x.id === seg.id);
                  return { period: pp, expenses: s ? s.expenses : null };
                });
                return (
                  <div key={seg.id} className="panel p-3">
                    <div className="flex items-center gap-2 border-b border-terminal-border pb-1.5 mb-2">
                      <span
                        className="w-2 h-2 shrink-0"
                        style={{ backgroundColor: SEGMENT_COLORS[seg.id] ?? CHART_COLORS.grey }}
                        aria-hidden
                      />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-terminal-text">
                        {seg.label}
                      </span>
                      <span className="num text-[10px] text-terminal-dim ml-auto">{seg.id}</span>
                    </div>
                    <dl className="text-[11px] flex flex-col">
                      <SegmentLine label="Net revenue" value={f.num(seg.netRevenue)} prev={prev ? f.num(prev.netRevenue) : '—'} unit="USD m" />
                      <SegmentLine label="Net income" value={f.num(seg.netIncome)} prev={prev ? f.num(prev.netIncome) : '—'} unit="USD m" />
                      <SegmentLine label="Expenses" value={f.num(seg.expenses)} prev={prev ? f.num(prev.expenses) : '—'} unit="USD m" />
                      <SegmentLine
                        label="Revenue growth YoY"
                        value={growth == null ? '—' : f.pct(growth)}
                        prev={prev ? 'vs prior period' : 'no prior period'}
                        unit=""
                      />
                      <SegmentLine
                        label="Contribution to total net revenue"
                        value={contribution == null ? '—' : f.pct(contribution)}
                        prev="MANAGED"
                        unit=""
                      />
                    </dl>
                    <div className="mt-2 pt-2 border-t border-terminal-border/70">
                      <div className="text-[10px] uppercase tracking-wider text-terminal-dim mb-1">
                        Expense trend (USD m)
                      </div>
                      <ResponsiveContainer width="100%" height={76}>
                        <BarChart data={expenseData} margin={{ top: 2, right: 4, left: 0, bottom: 0 }}>
                          <XAxis dataKey="period" {...AXIS_PROPS} interval="preserveStartEnd" />
                          <YAxis hide domain={['auto', 'auto']} />
                          <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
                          <Bar dataKey="expenses" name="Expenses" fill={SEGMENT_COLORS[seg.id] ?? CHART_COLORS.grey} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Panel>

      <ChartCard
        title="Segment net revenue by period"
        description="Grouped bars compare managed-basis net revenue of the four segments across every resolved period."
        footer="MANAGED basis — segment figures are not combined with consolidated GAAP totals. Forecast periods are model-allocated."
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={groupedData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
            <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
            <Legend {...LEGEND_PROPS} />
            <Bar dataKey="CCB" name="Consumer & Community Banking" fill={SEGMENT_COLORS.CCB} />
            <Bar dataKey="CIB" name="Commercial & Investment Bank" fill={SEGMENT_COLORS.CIB} />
            <Bar dataKey="AWM" name="Asset & Wealth Management" fill={SEGMENT_COLORS.AWM} />
            <Bar dataKey="CORP" name="Corporate" fill={SEGMENT_COLORS.CORP} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </>
  );
}

function SegmentLine({ label, value, prev, unit }: { label: string; value: string; prev: string; unit: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1 border-b border-terminal-border/60 last:border-0">
      <dt className="text-terminal-muted text-[11px]">{label}</dt>
      <dd className="num text-[12px] text-terminal-text shrink-0">
        {value}
        {unit && <span className="text-terminal-dim text-[9px] ml-1">{unit}</span>}
        <span className="text-terminal-dim text-[10px] ml-2">{prev}</span>
      </dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page shell                                                          */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: 'nii', label: 'NII', title: 'Net interest income' },
  { id: 'nim', label: 'Net yield', title: 'Net yield / net interest margin' },
  { id: 'loans', label: 'Loans', title: 'Loan portfolio' },
  { id: 'deposits', label: 'Deposits', title: 'Deposits & funding cost' },
  { id: 'segments', label: 'Segments', title: 'Segments (managed basis)' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

function isSectionId(v: string | null): v is SectionId {
  return v != null && (SECTIONS as readonly { id: string }[]).some((s) => s.id === v);
}

export default function BankingAnalysisPage() {
  const model = useModel();
  const periods = model.order;
  const dataSource = useStore((s) => s.dataSource);
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSection = searchParams.get('section');
  const section: SectionId = isSectionId(rawSection) ? rawSection : 'nii';
  const active = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];

  const setSection = (id: SectionId) => {
    const next = new URLSearchParams(searchParams);
    next.set('section', id);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="pb-6">
      <PageHeader
        index="03"
        title="Banking Analysis"
        subtitle="Net interest income, net yield, loans, deposits and managed-basis segment analysis across FY2021–FY2031E."
        actions={
          <span className="num text-[10px] text-terminal-dim uppercase tracking-wider">
            {active.title} · USD millions
          </span>
        }
      />

      <div className="px-4 pt-3 flex items-center gap-1.5 flex-wrap no-print">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`btn ${section === s.id ? 'btn-active' : ''}`}
            onClick={() => setSection(s.id)}
            aria-current={section === s.id ? 'page' : undefined}
          >
            {s.label}
          </button>
        ))}
        <span className="ml-auto text-[10px] text-terminal-dim num">
          {model.warnings.length > 0 ? `${model.warnings.length} model warning(s)` : 'model clean'}
        </span>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {section === 'nii' && <NiiSection model={model} periods={periods} />}
        {section === 'nim' && <NimSection model={model} periods={periods} />}
        {section === 'loans' && <LoansSection model={model} periods={periods} />}
        {section === 'deposits' && <DepositsSection model={model} periods={periods} />}
        {section === 'segments' && <SegmentsSection model={model} periods={periods} />}
      </div>

      <footer className="px-4 pb-2 text-[10px] text-terminal-dim leading-relaxed">
        {DISCLAIMER} Figures are USD millions unless stated;{' '}
        {dataSource === 'SEC'
          ? 'annual figures come from SEC EDGAR XBRL filings, rows the source does not expose render as an em dash (NO DATA), and forecast years are model output.'
          : 'demonstration values are synthetic and not reported JPMorgan Chase & Co. results.'}
      </footer>
    </div>
  );
}
