import { useState } from 'react';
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
import { DISCLAIMER, type FiscalPeriod } from '../../types';
import type { Model, ResolvedPeriod } from '../../engine/dataset';
import { inputOrNull } from '../../engine/dataset';
import {
  computeAllowanceCoverage,
  computeAllowanceToNpl,
  computeNetChargeOffs,
  computeNcoRate,
  computeNpaRatio,
  computeNplRatio,
  computeProvisionRate,
  delinquencyShare,
} from '../../engine/creditRisk';
import PeriodGrid, { GridLegend, type GridRow } from './PeriodGrid';
import EmptyState from '../../components/ui/EmptyState';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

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

function usdTick(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}T`;
  if (abs >= 1000) return `${Math.round(v / 1000)}B`;
  return String(Math.round(v));
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function CreditRiskPage() {
  const model = useModel();
  const periods = model.order;
  const f = useFormat();
  const commentary = useStore((s) => s.creditCommentary);
  const setCreditCommentary = useStore((s) => s.setCreditCommentary);
  const dataSource = useStore((s) => s.dataSource);
  const demoSeries = dataSource === 'DEMO';
  const [snapshotPeriod, setSnapshotPeriod] = useState<FiscalPeriod>('FY2026E');

  /* ---- 1. Metrics table ---- */

  /** Net charge-offs, or null when either component is NOT_TAGGED (em dash). */
  const nco = (rp: ResolvedPeriod): number | null => {
    const gc = inputOrNull(rp, 'grossChargeOffs');
    const rec = inputOrNull(rp, 'recoveries');
    return gc != null && rec != null ? computeNetChargeOffs(gc, rec) : null;
  };

  const rows: GridRow[] = [
    {
      id: 'total-loans',
      label: 'Total loans',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Total loans at period end, net of unearned income and before allowance for credit losses (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'loans')),
    },
    {
      id: 'npls',
      label: 'Nonperforming loans (NPLs)',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Loans on nonaccrual status or 90+ days past due still accruing (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'nonperformingLoans')),
    },
    {
      id: 'npas',
      label: 'Nonperforming assets (NPAs)',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Nonperforming loans plus other real estate owned (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'nonperformingAssets')),
    },
    {
      id: 'gross-co',
      label: 'Gross charge-offs',
      kind: 'input',
      basis: 'INCOME',
      definition: 'Loans written off as uncollectible during the period (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'grossChargeOffs')),
    },
    {
      id: 'recoveries',
      label: 'Recoveries',
      kind: 'input',
      basis: 'INCOME',
      definition: 'Cash recovered on previously charged-off loans during the period (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'recoveries')),
    },
    {
      id: 'nco',
      label: 'Net charge-offs (NCOs)',
      kind: 'formula',
      basis: 'INCOME',
      emphasis: 'subtotal',
      formula: 'NCOs = gross charge-offs − recoveries',
      definition: 'Credit losses actually recognised on the portfolio after recoveries.',
      values: buildComputed(periods, model, (rp) => nco(rp)),
    },
    {
      id: 'nco-rate',
      label: 'Net charge-off rate (annualised)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'NCO rate = NCOs ÷ average loans × (basis days ÷ period days)',
      definition:
        'Annualised net charge-offs as a percentage of average loans — the standard denominator for credit-loss rates.',
      values: buildComputed(periods, model, (rp) => {
        const v = nco(rp);
        const avg = inputOrNull(rp, 'averageLoans');
        return v != null && avg != null ? computeNcoRate(v, avg) : null;
      }),
    },
    {
      id: 'allowance',
      label: 'Allowance for credit losses',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Contra-asset reserve held against expected credit losses at period end (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'allowanceForCreditLosses')),
    },
    {
      id: 'provision',
      label: 'Provision for credit losses',
      kind: 'input',
      basis: 'INCOME',
      definition:
        'Income-statement charge for expected credit losses (a negative value is a reserve release). Supplied by the dataset for FY2021–FY2026E and produced by the forecast engine (provision mode) for FY2027E–FY2031E.',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'provisionForCreditLosses')),
    },
    {
      id: 'provision-rate',
      label: 'Provision rate (annualised)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'provision rate = provision ÷ average loans × (basis days ÷ period days)',
      definition: 'Provision for credit losses as an annualised percentage of average loans.',
      values: buildComputed(periods, model, (rp) => {
        const prov = inputOrNull(rp, 'provisionForCreditLosses');
        const avg = inputOrNull(rp, 'averageLoans');
        return prov != null && avg != null ? computeProvisionRate(prov, avg) : null;
      }),
    },
    {
      id: 'npl-ratio',
      label: 'NPL ratio',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'NPL ratio = nonperforming loans ÷ total loans',
      definition: 'Nonperforming loans as a percentage of period-end total loans.',
      values: buildComputed(periods, model, (rp) => {
        const npl = inputOrNull(rp, 'nonperformingLoans');
        const loans = inputOrNull(rp, 'loans');
        return npl != null && loans != null ? computeNplRatio(npl, loans) : null;
      }),
    },
    {
      id: 'npa-ratio',
      label: 'NPA ratio',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'NPA ratio = nonperforming assets ÷ total assets',
      definition: 'Nonperforming assets (including OREO) as a percentage of total assets.',
      values: buildComputed(periods, model, (rp) => {
        const npa = inputOrNull(rp, 'nonperformingAssets');
        return npa != null ? computeNpaRatio(npa, rp.derived.balance.totalAssets) : null;
      }),
    },
    {
      id: 'coverage',
      label: 'Allowance coverage (allowance ÷ loans)',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 2,
      formula: 'coverage = allowance for credit losses ÷ total loans',
      definition: 'Allowance held per dollar of total loans — the reserve buffer against the loan book.',
      values: buildComputed(periods, model, (rp) => {
        const allowance = inputOrNull(rp, 'allowanceForCreditLosses');
        const loans = inputOrNull(rp, 'loans');
        return allowance != null && loans != null ? computeAllowanceCoverage(allowance, loans) : null;
      }),
    },
    {
      id: 'allowance-npl',
      label: 'Allowance / NPL',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 1,
      formula: 'allowance / NPL = allowance for credit losses ÷ nonperforming loans',
      definition: 'Allowance held per dollar of nonperforming loans — coverage of already-impaired exposures.',
      values: buildComputed(periods, model, (rp) => {
        const allowance = inputOrNull(rp, 'allowanceForCreditLosses');
        const npl = inputOrNull(rp, 'nonperformingLoans');
        return allowance != null && npl != null ? computeAllowanceToNpl(allowance, npl) : null;
      }),
    },
  ];

  /* ---- 2. Charts ---- */

  const lossData = periods.map((p) => {
    const rp = model.resolved[p];
    return {
      period: p,
      provision: inputOrNull(rp, 'provisionForCreditLosses'),
      netChargeOffs: nco(rp),
    };
  });

  const nplData = periods.map((p) => {
    const rp = model.resolved[p];
    const npl = inputOrNull(rp, 'nonperformingLoans');
    const loans = inputOrNull(rp, 'loans');
    const ratio = npl != null && loans != null ? computeNplRatio(npl, loans) : null;
    return {
      period: p,
      npls: npl,
      ratio: ratio == null ? null : ratio * 100,
    };
  });

  const [rateView, setRateView] = useState<'ANNUAL' | 'QUARTERLY'>('ANNUAL');
  const annualRate = periods.map((p) => {
    const rp = model.resolved[p];
    const v = nco(rp);
    const avg = inputOrNull(rp, 'averageLoans');
    const rate = v != null && avg != null ? computeNcoRate(v, avg) : null;
    return { period: p, rate: rate == null ? null : rate * 100 };
  });
  const quarterlyRate = demoSeries
    ? DEMO_DATASET.quarterly.map((q) => ({
        period: q.period,
        rate: q.netChargeOffRate * 100,
      }))
    : [];
  const rateData = rateView === 'ANNUAL' || !demoSeries ? annualRate : quarterlyRate;

  const coverageData = periods.map((p) => {
    const rp = model.resolved[p];
    const allowance = inputOrNull(rp, 'allowanceForCreditLosses');
    const loans = inputOrNull(rp, 'loans');
    const c = allowance != null && loans != null ? computeAllowanceCoverage(allowance, loans) : null;
    return { period: p, coverage: c == null ? null : c * 100 };
  });

  const segmentSplitData = demoSeries
    ? DEMO_DATASET.creditDetail.map((d) => ({
        period: d.period,
        consumer: d.consumerChargeOffs,
        wholesale: d.wholesaleChargeOffs,
      }))
    : [];

  /* ---- 3. Delinquency ---- */

  const [delinqView, setDelinqView] = useState<'BALANCE' | 'SHARE'>('BALANCE');
  const delinqData = demoSeries
    ? DEMO_DATASET.creditDetail.map((d) => {
        const loans = DEMO_DATASET.byPeriod.get(d.period)?.inputs.loans ?? 0;
        const share30 = delinquencyShare(d.delinquency30Plus, loans);
        const share90 = delinquencyShare(d.delinquency90Plus, loans);
        return {
          period: d.period,
          d30: delinqView === 'BALANCE' ? d.delinquency30Plus : share30 == null ? null : share30 * 100,
          d90: delinqView === 'BALANCE' ? d.delinquency90Plus : share90 == null ? null : share90 * 100,
        };
      })
    : [];

  /* ---- 4. Commentary ---- */

  const rp = model.resolved[snapshotPeriod] ?? model.resolved[periods[periods.length - 1]];
  const snapP = rp.period;
  const snapLoans = inputOrNull(rp, 'loans');
  const snapNpl = inputOrNull(rp, 'nonperformingLoans');
  const snapNpa = inputOrNull(rp, 'nonperformingAssets');
  const snapGc = inputOrNull(rp, 'grossChargeOffs');
  const snapRec = inputOrNull(rp, 'recoveries');
  const snapAllowance = inputOrNull(rp, 'allowanceForCreditLosses');
  const snapProvision = inputOrNull(rp, 'provisionForCreditLosses');
  const snapAvgLoans = inputOrNull(rp, 'averageLoans');
  const snapNco = snapGc != null && snapRec != null ? computeNetChargeOffs(snapGc, snapRec) : null;
  const snapNcoRate = snapNco != null && snapAvgLoans != null ? computeNcoRate(snapNco, snapAvgLoans) : null;
  const snapNplRatio = snapNpl != null && snapLoans != null ? computeNplRatio(snapNpl, snapLoans) : null;
  const snapNpaRatio = snapNpa != null ? computeNpaRatio(snapNpa, rp.derived.balance.totalAssets) : null;
  const snapCoverage = snapAllowance != null && snapLoans != null ? computeAllowanceCoverage(snapAllowance, snapLoans) : null;
  const snapAllowanceNpl = snapAllowance != null && snapNpl != null ? computeAllowanceToNpl(snapAllowance, snapNpl) : null;
  const snapProvisionRate = snapProvision != null && snapAvgLoans != null ? computeProvisionRate(snapProvision, snapAvgLoans) : null;

  const insertSnapshot = () => {
    const lines = [
      `— Credit metrics snapshot — ${snapP} —`,
      `Total loans: ${f.num(snapLoans)} USD m`,
      `Nonperforming loans: ${f.num(snapNpl)} USD m (NPL ratio ${f.pct(snapNplRatio, { pctDecimals: 2 })})`,
      `Nonperforming assets: ${f.num(snapNpa)} USD m (NPA ratio ${f.pct(snapNpaRatio, { pctDecimals: 2 })})`,
      `Gross charge-offs: ${f.num(snapGc)} · Recoveries: ${f.num(snapRec)} · Net charge-offs: ${f.num(snapNco)} USD m`,
      `NCO rate (annualised): ${f.pct(snapNcoRate, { pctDecimals: 2 })} (denominator: average loans ${f.num(snapAvgLoans)} USD m)`,
      `Allowance: ${f.num(snapAllowance)} USD m · coverage ${f.pct(snapCoverage, { pctDecimals: 2 })} · allowance/NPL ${f.pct(snapAllowanceNpl, { pctDecimals: 1 })}`,
      `Provision: ${f.num(snapProvision)} USD m · provision rate ${f.pct(snapProvisionRate, { pctDecimals: 2 })}`,
      '',
    ];
    const block = lines.join('\n');
    setCreditCommentary(commentary.trim() ? `${commentary.replace(/\s+$/, '')}\n\n${block}` : block);
  };

  return (
    <div className="pb-6">
      <PageHeader
        index="04"
        title="Credit Risk"
        subtitle="Charge-offs, nonperforming loans, allowance coverage and delinquency trends with analyst commentary."
        actions={<span className="num text-[10px] text-terminal-dim uppercase tracking-wider">USD millions · FY2021–FY2031E</span>}
      />

      <div className="p-4 flex flex-col gap-3">
        <Panel
          title="Credit metrics"
          description="Charge-off, nonperforming, allowance and provision metrics for every resolved period. Calculated rows (ƒ) use the credit-risk engine functions; input rows (•) come from the dataset or imports."
          meta="USD millions unless stated"
        >
          <GridLegend />
          <PeriodGrid periods={periods} rows={rows} />
        </Panel>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <ChartCard
            title="Credit-loss trend"
            description="Provision for credit losses vs net charge-offs by period."
            footer="Bars in USD millions. Provision is the income-statement charge; net charge-offs are gross charge-offs less recoveries."
          >
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={lossData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="period" {...AXIS_PROPS} />
                <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
                <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
                <Legend {...LEGEND_PROPS} />
                <Bar dataKey="provision" name="Provision" fill={CHART_COLORS.orange} />
                <Bar dataKey="netChargeOffs" name="Net charge-offs" fill={CHART_COLORS.red} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Nonperforming loans"
            description="NPL balances (line, left axis) and NPL ratio (line, right axis)."
            footer="Left axis: USD millions. Right axis: NPLs ÷ total loans."
          >
            <ResponsiveContainer width="100%" height={230}>
              <ComposedChart data={nplData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="period" {...AXIS_PROPS} />
                <YAxis yAxisId="left" {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
                <YAxis yAxisId="right" orientation="right" {...AXIS_PROPS} width={44} tickFormatter={(v) => `${Number(v).toFixed(2)}%`} />
                <RTooltip
                  {...TOOLTIP_PROPS}
                  formatter={(value, name) => (name === 'NPL ratio' ? `${Number(value).toFixed(2)}%` : f.num(Number(value)))}
                />
                <Legend {...LEGEND_PROPS} />
                <Line yAxisId="left" dataKey="npls" name="NPLs" stroke={CHART_COLORS.orange} strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
                <Line yAxisId="right" dataKey="ratio" name="NPL ratio" stroke={CHART_COLORS.blue} strokeWidth={1.5} dot={{ r: 2 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Net charge-off rate"
            description="Annualised NCO rate by fiscal period, or the quarterly demonstration series."
            actions={
              <span className="flex gap-1.5">
                <button
                  type="button"
                  className={`btn ${rateView === 'ANNUAL' ? 'btn-active' : ''}`}
                  onClick={() => setRateView('ANNUAL')}
                >
                  Annual
                </button>
                <button
                  type="button"
                  className={`btn ${rateView === 'QUARTERLY' ? 'btn-active' : ''}`}
                  onClick={() => setRateView('QUARTERLY')}
                  disabled={!demoSeries}
                  title={demoSeries ? undefined : 'Quarterly series exists only in demonstration mode'}
                >
                  Quarterly
                </button>
              </span>
            }
            meta={rateView === 'ANNUAL' && demoSeries ? 'FY periods' : demoSeries ? '2024Q1–2025Q4' : 'FY periods'}
            footer={
              !demoSeries
                ? 'NCOs ÷ average loans, annualised (365/365). Quarterly charge-off data is not exposed by the SEC source — demonstration only.'
                : rateView === 'ANNUAL'
                  ? 'NCOs ÷ average loans, annualised (365/365).'
                  : 'Quarterly points come from the demonstration quarterly series (netChargeOffRate) — synthetic data.'
            }
          >
            <ResponsiveContainer width="100%" height={230}>
              <ComposedChart data={rateData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="period" {...AXIS_PROPS} />
                <YAxis {...AXIS_PROPS} width={48} tickFormatter={(v) => `${Number(v).toFixed(2)}%`} />
                <RTooltip {...TOOLTIP_PROPS} formatter={(value) => `${Number(value).toFixed(2)}%`} />
                <Legend {...LEGEND_PROPS} />
                <Line
                  dataKey="rate"
                  name={rateView === 'ANNUAL' ? 'NCO rate (annual)' : 'NCO rate (quarterly)'}
                  stroke={CHART_COLORS.red}
                  strokeWidth={1.8}
                  dot={{ r: 2 }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Allowance coverage"
            description="Allowance for credit losses as a percentage of total loans, by period."
            footer="Coverage = allowance ÷ total loans. Higher values indicate a larger reserve buffer."
          >
            <ResponsiveContainer width="100%" height={230}>
              <ComposedChart data={coverageData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="period" {...AXIS_PROPS} />
                <YAxis {...AXIS_PROPS} width={48} tickFormatter={(v) => `${Number(v).toFixed(2)}%`} />
                <RTooltip {...TOOLTIP_PROPS} formatter={(value) => `${Number(value).toFixed(2)}%`} />
                <Legend {...LEGEND_PROPS} />
                <Line dataKey="coverage" name="Allowance coverage" stroke={CHART_COLORS.green} strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {demoSeries ? (
          <ChartCard
            title="Consumer vs wholesale credit performance"
            description="Gross charge-offs split between consumer and wholesale portfolios."
            meta="DEMONSTRATION SPLIT"
            footer="Demonstration split only: the loaded dataset contains total gross charge-offs; the consumer/wholesale allocation shown here is a synthetic demonstration split (62/38), not reported segment credit data. Import real sub-portfolio charge-offs via Settings → Data to replace it."
          >
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={segmentSplitData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="period" {...AXIS_PROPS} />
                <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
                <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
                <Legend {...LEGEND_PROPS} />
                <Bar dataKey="consumer" name="Consumer charge-offs" fill={CHART_COLORS.orange} />
                <Bar dataKey="wholesale" name="Wholesale charge-offs" fill={CHART_COLORS.blue} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        ) : (
          <div>
            <div className="label-xs mb-2">Consumer vs wholesale credit performance</div>
            <EmptyState
              title="Not available from the SEC source"
              message="Sub-portfolio (consumer / wholesale) charge-off splits are reported in narrative filings, not in the XBRL companyfacts API. This view is available in demonstration mode only; total gross charge-offs above remain real reported figures."
            />
          </div>
        )}

        {demoSeries ? (
          <ChartCard
            title="Delinquency — 30+ and 90+ days past due"
            description="Balances 30+ and 90+ days past due, or each bucket as a share of total loans."
            actions={
              <span className="flex gap-1.5">
                <button
                  type="button"
                  className={`btn ${delinqView === 'BALANCE' ? 'btn-active' : ''}`}
                  onClick={() => setDelinqView('BALANCE')}
                >
                  Balances
                </button>
                <button
                  type="button"
                  className={`btn ${delinqView === 'SHARE' ? 'btn-active' : ''}`}
                  onClick={() => setDelinqView('SHARE')}
                >
                  % of loans
                </button>
              </span>
            }
            meta="FY2021–FY2025"
            footer="Source: demonstration credit-detail series (FY2021–FY2025). Share = bucket balance ÷ total loans for the same period."
          >
            <ResponsiveContainer width="100%" height={230}>
              <ComposedChart data={delinqData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="period" {...AXIS_PROPS} />
                <YAxis
                  {...AXIS_PROPS}
                  width={56}
                  tickFormatter={(v) => (delinqView === 'SHARE' ? `${Number(v).toFixed(2)}%` : usdTick(Number(v)))}
                />
                <RTooltip
                  {...TOOLTIP_PROPS}
                  formatter={(value) => (delinqView === 'SHARE' ? `${Number(value).toFixed(2)}%` : f.num(Number(value)))}
                />
                <Legend {...LEGEND_PROPS} />
                <Bar dataKey="d30" name="30+ days past due" fill={CHART_COLORS.orange} />
                <Bar dataKey="d90" name="90+ days past due" fill={CHART_COLORS.red} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        ) : (
          <div>
            <div className="label-xs mb-2">Delinquency — 30+ and 90+ days past due</div>
            <EmptyState
              title="Not available from the SEC source"
              message="Delinquency bucket balances are not exposed by the XBRL companyfacts API. This view is available in demonstration mode only; no substitute value is shown."
            />
          </div>
        )}

        <Panel
          title="Risk commentary"
          description="Free-form analytical notes. The commentary is persisted to local storage automatically — no save action is required."
          meta={
            <span className="flex items-center gap-2">
              <span className="text-terminal-pos">Stored locally</span>
              <span className="text-terminal-dim num">{commentary.length} chars</span>
            </span>
          }
          actions={
            <span className="flex items-center gap-2">
              <select
                className="select"
                value={snapP}
                onChange={(e) => setSnapshotPeriod(e.target.value as FiscalPeriod)}
                aria-label="Snapshot period"
              >
                {periods.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <button type="button" className="btn" onClick={insertSnapshot}>
                Insert current metrics snapshot
              </button>
            </span>
          }
        >
          <textarea
            className="w-full min-h-[160px] bg-terminal-bg border border-terminal-border px-3 py-2 text-[12px] leading-relaxed text-terminal-text num outline-none focus:border-terminal-orange resize-y"
            value={commentary}
            onChange={(e) => setCreditCommentary(e.target.value)}
            placeholder="Enter credit-risk observations here, e.g.:\n• NCO trend versus provision — is the allowance building or releasing?\n• NPL ratio direction and mix (consumer vs wholesale).\n• Coverage level versus historical range and versus NPL coverage.\n• Delinquency 30+/90+ leading indicators vs charged-off volumes.\n• Management commentary on reserve methodology or charge-off normalisation."
            aria-label="Credit risk commentary"
          />
          <p className="text-[10px] text-terminal-dim mt-1.5">
            Saved automatically to local storage as you type. “Insert current metrics snapshot” appends a formatted
            block of the {snapP} credit metrics above — it reads live model values, not cached text.
          </p>
        </Panel>

        <Panel title="Definitions & denominators" description="How each credit ratio is calculated in this application.">
          <ul className="text-[11px] text-terminal-muted leading-relaxed grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-2">
            <li>
              <span className="text-terminal-orange">NCO rate (annualised)</span> = (gross charge-offs − recoveries) ÷{' '}
              <strong className="text-terminal-text">average loans</strong> × (basis days ÷ period days). Annual periods
              use a 365/365 basis; average loans are the period-average loan balance supplied by the dataset.
            </li>
            <li>
              <span className="text-terminal-orange">NPL ratio</span> = nonperforming loans ÷{' '}
              <strong className="text-terminal-text">period-end total loans</strong>. Nonperforming loans are loans on
              nonaccrual status or 90+ days past due still accruing.
            </li>
            <li>
              <span className="text-terminal-orange">NPA ratio</span> = nonperforming assets (NPLs + OREO) ÷{' '}
              <strong className="text-terminal-text">total assets</strong>.
            </li>
            <li>
              <span className="text-terminal-orange">Allowance coverage</span> = allowance for credit losses ÷{' '}
              <strong className="text-terminal-text">period-end total loans</strong>.
            </li>
            <li>
              <span className="text-terminal-orange">Allowance / NPL</span> = allowance for credit losses ÷{' '}
              <strong className="text-terminal-text">nonperforming loans</strong> — coverage of already-impaired
              exposures.
            </li>
            <li>
              <span className="text-terminal-orange">Provision rate (annualised)</span> = provision for credit losses ÷{' '}
              <strong className="text-terminal-text">average loans</strong> × (basis days ÷ period days).
            </li>
          </ul>
          <p className="text-[10px] text-terminal-dim mt-3 border-t border-terminal-border pt-2">
            {DISCLAIMER}{' '}
            {dataSource === 'SEC'
              ? 'In SEC mode every figure is sourced from filed XBRL facts with per-value provenance; metrics the source does not expose (e.g. nonperforming loans, average balances) render as an em dash with a NO DATA badge rather than a substitute value.'
              : 'All credit figures are demonstration values unless replaced by user-imported observations;'}{' '}
            ratios are model calculations and are not credit ratings or investment advice.
          </p>
        </Panel>
      </div>
    </div>
  );
}
