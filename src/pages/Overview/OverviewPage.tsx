/**
 * Overview (route "/") — company profile, KPI cards, five-year trend charts
 * and a data-status strip. Every figure comes from useModel() / DEMO_DATASET;
 * nothing on this page is hand-entered.
 */
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import PageHeader from '../../components/ui/PageHeader';
import HeroSection from '../../components/hero/HeroSection';
import Panel from '../../components/ui/Panel';
import KpiCard, { type KpiFormat } from '../../components/ui/KpiCard';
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
import { DEMO_DATASET } from '../../data/demo/demoData';
import { METRIC_BY_ID } from '../../data/metricCatalog';
import { DISCLAIMER, periodType, type DataClassification, type FiscalPeriod } from '../../types';
import type { Model, ResolvedPeriod } from '../../engine/dataset';

/* ------------------------------------------------------------------ */
/* Static company profile                                              */
/* ------------------------------------------------------------------ */

const COMPANY_DESCRIPTION_BASE =
  'JPMorgan Chase & Co. is a diversified bank holding company whose businesses include consumer and community banking, investment banking and markets, and asset and wealth management, alongside a corporate segment. It serves consumers, small businesses, corporations, financial institutions and institutional investors across geographies.';

const COMPANY_FIELDS: [string, string][] = [
  ['Company', 'JPMorgan Chase & Co.'],
  ['Ticker', 'JPM'],
  ['Exchange', 'NYSE'],
  ['Sector', 'Financial Services'],
  ['Industry', 'Diversified Banking'],
  ['Reporting currency', 'USD'],
  ['Unit', 'USD millions'],
  ['Fiscal year end', 'December 31'],
];

const KPI_DEFS = {
  revenue: 'Net interest income plus total noninterest revenue — GAAP total net revenue for the period.',
  netIncome: 'Total net revenue less noninterest expense, provision for credit losses and income tax expense.',
  eps: 'Net income applicable to common shareholders ÷ diluted weighted-average shares outstanding.',
  nii: 'Interest income less interest expense (GAAP basis).',
  assets: 'Sum of all balance-sheet assets net of the allowance for credit losses.',
} as const;

const DEMO_CHART_FOOTER = 'Demo dataset (synthetic) — not reported results · see Data Sources.';
const SEC_CHART_FOOTER = 'SEC EDGAR XBRL (CIK 0000019617) · see Data Sources.';

/* ------------------------------------------------------------------ */
/* Series helpers                                                      */
/* ------------------------------------------------------------------ */

type Range = '5Y' | 'ALL';

interface SplitPoint {
  period: FiscalPeriod;
  actual: number | null;
  estimate: number | null;
}

/** Periods shown on the trend charts: 5 actual years, or all reported/estimate periods. */
function rangePeriods(model: Model, range: Range): FiscalPeriod[] {
  const reported = model.order.filter((p) => periodType(p) !== 'FORECAST');
  if (range === 'ALL') return reported;
  return reported.filter((p) => periodType(p) === 'ACTUAL').slice(-5);
}

/** Split a metric into an actual series (blue) and an estimate series (orange). */
function splitSeries(
  periods: FiscalPeriod[],
  valueOf: (p: FiscalPeriod) => number | null,
): SplitPoint[] {
  return periods.map((p) => {
    const v = valueOf(p);
    return periodType(p) === 'ACTUAL'
      ? { period: p, actual: v, estimate: null }
      : { period: p, actual: null, estimate: v };
  });
}

/** ROTCE = net income to common ÷ average tangible common equity. */
function rotceOf(model: Model, period: FiscalPeriod): number | null {
  const r = model.resolved[period];
  if (!r) return null;
  const idx = model.order.indexOf(period);
  const prevTce =
    idx > 0 ? model.resolved[model.order[idx - 1]]?.derived.balance.tangibleCommonEquity : undefined;
  const tce = r.derived.balance.tangibleCommonEquity;
  if (tce == null) return null; // intangibles not tagged → no ROTCE rather than a wrong one
  const avg = prevTce != null ? (tce + prevTce) / 2 : tce;
  return avg !== 0 ? r.derived.income.netIncomeToCommon / avg : null;
}

interface Focus {
  current: ResolvedPeriod | null;
  previous: ResolvedPeriod | null;
  currentPeriod: FiscalPeriod | null;
  previousPeriod: FiscalPeriod | null;
}

/**
 * Current period = store.selectedPeriod when it is an actual/estimate period,
 * otherwise FY2025. Previous = the period before it in model.order.
 */
function resolveFocus(model: Model, selected: FiscalPeriod): Focus {
  const order = model.order;
  const usable = (p: FiscalPeriod): boolean => periodType(p) !== 'FORECAST' && model.resolved[p] != null;
  let currentPeriod: FiscalPeriod | null = usable(selected) ? selected : null;
  if (!currentPeriod) {
    const candidates: FiscalPeriod[] = ['FY2025', ...order.filter((p) => periodType(p) === 'ACTUAL')];
    currentPeriod = candidates.find((p) => usable(p)) ?? null;
  }
  if (!currentPeriod) {
    return { current: null, previous: null, currentPeriod: null, previousPeriod: null };
  }
  const idx = order.indexOf(currentPeriod);
  const previousPeriod = idx > 0 ? order[idx - 1] : null;
  return {
    current: model.resolved[currentPeriod],
    previous: previousPeriod ? (model.resolved[previousPeriod] ?? null) : null,
    currentPeriod,
    previousPeriod,
  };
}

/** Provenance for a KPI value: explicit input classification when available. */
function provenanceOf(
  r: ResolvedPeriod,
  inputId: string | undefined,
  dataSource: 'DEMO' | 'SEC',
): { classification: DataClassification; source: string } {
  const explicit = inputId ? r.classifications[inputId] : undefined;
  const classification: DataClassification =
    explicit ??
    (periodType(r.period) === 'FORECAST' ? 'FORECAST' : r.isDemo ? 'DEMONSTRATION' : 'MODEL_CALCULATED');
  const source = r.isDemo ? 'Demo dataset' : dataSource === 'SEC' ? 'SEC EDGAR' : 'Imported';
  return { classification, source };
}

/* ------------------------------------------------------------------ */
/* Chart formatting helpers                                            */
/* ------------------------------------------------------------------ */

const moneyTick = (v: number): string =>
  Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`;
const pctTick = (v: number): string => `${(v * 100).toFixed(0)}%`;
const usdTick = (v: number): string => v.toFixed(2);
const pctLabel = (v: number): string => `${(v * 100).toFixed(1)}%`;

function RangeToggle({ range, onChange }: { range: Range; onChange: (r: Range) => void }) {
  return (
    <div className="flex items-center gap-1">
      <button className={`btn ${range === '5Y' ? 'btn-active' : ''}`} onClick={() => onChange('5Y')}>
        5Y
      </button>
      <button className={`btn ${range === 'ALL' ? 'btn-active' : ''}`} onClick={() => onChange('ALL')}>
        All
      </button>
    </div>
  );
}

interface KpiSpec {
  label: string;
  definition: string;
  value: number | null;
  previous: number | null;
  format: KpiFormat;
  inputId?: string;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function OverviewPage() {
  const model = useModel();
  const f = useFormat();
  const selectedPeriod = useStore((s) => s.selectedPeriod);
  const observationCount = useStore((s) => s.observations.length);
  const dataSource = useStore((s) => s.dataSource);
  const [range, setRange] = useState<Range>('5Y');

  const focus = useMemo(() => resolveFocus(model, selectedPeriod), [model, selectedPeriod]);
  const cur = focus.current;
  const curPeriod = focus.currentPeriod;
  const prevPeriod = focus.previousPeriod;

  /* KPI cards ------------------------------------------------------- */
  const kpis: KpiSpec[] = useMemo(() => {
    if (!focus.current || !focus.currentPeriod) return [];
    const c = focus.current;
    const p = focus.previous;
    const rotce = rotceOf(model, focus.currentPeriod);
    const rotcePrev = focus.previousPeriod ? rotceOf(model, focus.previousPeriod) : null;
    return [
      {
        label: 'Total net revenue',
        definition: KPI_DEFS.revenue,
        value: c.derived.income.totalNetRevenue,
        previous: p?.derived.income.totalNetRevenue ?? null,
        format: 'num',
      },
      {
        label: 'Net income',
        definition: KPI_DEFS.netIncome,
        value: c.derived.income.netIncome,
        previous: p?.derived.income.netIncome ?? null,
        format: 'num',
      },
      {
        label: 'Diluted EPS',
        definition: KPI_DEFS.eps,
        value: c.derived.income.dilutedEps,
        previous: p?.derived.income.dilutedEps ?? null,
        format: 'usd',
      },
      {
        label: 'ROE',
        definition: METRIC_BY_ID['roe'].definition,
        value: c.derived.returnOnCommonEquity,
        previous: p?.derived.returnOnCommonEquity ?? null,
        format: 'pct',
      },
      {
        label: 'ROTCE',
        definition: `${METRIC_BY_ID['rotce'].definition} Average tangible common equity = (current + prior-period TCE) ÷ 2; the first period uses period-end TCE.`,
        value: rotce,
        previous: rotcePrev,
        format: 'pct',
      },
      {
        label: 'Net interest income',
        definition: KPI_DEFS.nii,
        value: c.derived.netInterestIncome,
        previous: p?.derived.netInterestIncome ?? null,
        format: 'num',
      },
      {
        label: 'Net interest margin',
        definition: `Net yield: net interest income ÷ average interest-earning assets. FTE basis not loaded — import required. ${METRIC_BY_ID['netInterestMargin'].definition}`,
        value: c.derived.netYield,
        previous: p?.derived.netYield ?? null,
        format: 'pct',
      },
      {
        label: 'CET1 ratio',
        definition: METRIC_BY_ID['cet1Ratio'].definition,
        value: c.derived.cet1Ratio,
        previous: p?.derived.cet1Ratio ?? null,
        format: 'pct',
      },
      {
        label: 'Total assets',
        definition: KPI_DEFS.assets,
        value: c.derived.balance.totalAssets,
        previous: p?.derived.balance.totalAssets ?? null,
        format: 'num',
      },
      {
        label: 'Total deposits',
        definition: METRIC_BY_ID['deposits'].definition,
        value: c.inputs.deposits,
        previous: p?.inputs.deposits ?? null,
        format: 'num',
        inputId: 'deposits',
      },
    ];
  }, [focus, model]);

  /* Chart series ---------------------------------------------------- */
  const chartData = useMemo(() => {
    const ps = rangePeriods(model, range);
    const r = (p: FiscalPeriod) => model.resolved[p];
    const rev = splitSeries(ps, (p) => r(p)?.derived.income.totalNetRevenue ?? null);
    const ni = splitSeries(ps, (p) => r(p)?.derived.income.netIncome ?? null);
    const eps = splitSeries(ps, (p) => r(p)?.derived.income.dilutedEps ?? null);
    const roe = ps.map((p) => ({
      period: p,
      roe: r(p)?.derived.returnOnCommonEquity ?? null,
      rotce: rotceOf(model, p),
    }));
    const nii = splitSeries(ps, (p) => r(p)?.derived.netInterestIncome ?? null);
    const ld = ps.map((p) => ({
      period: p,
      loans: r(p)?.inputs.loans ?? null,
      deposits: r(p)?.inputs.deposits ?? null,
    }));
    const cet1 = splitSeries(ps, (p) => r(p)?.derived.cet1Ratio ?? null);
    const hasEstimate = rev.some((d) => d.estimate != null);
    return { rev, ni, eps, roe, nii, ld, cet1, hasEstimate };
  }, [model, range]);

  /* Segments (MANAGED basis, demo dataset only) --------------------- */
  // Segment revenue components are narrative-filing disclosures the SEC
  // companyfacts API does not expose — never shown from demonstration data
  // while real filings are loaded.
  const segPeriod: FiscalPeriod =
    curPeriod && DEMO_DATASET.byPeriod.has(curPeriod) ? curPeriod : 'FY2025';
  const segments = dataSource === 'SEC' ? [] : DEMO_DATASET.byPeriod.get(segPeriod)?.segments ?? [];
  const segTotal = segments.reduce((s, x) => s + x.netRevenue, 0);

  /* Data status ------------------------------------------------------ */
  const demoCount = model.order.filter((p) => model.resolved[p]?.isDemo).length;
  const importedCount = model.order.length - demoCount;

  /* Tooltip formatters ------------------------------------------------ */
  const tipMoney = (v: unknown): string => (typeof v === 'number' ? f.num(v) : '—');
  const tipPct = (v: unknown): string => (typeof v === 'number' ? f.pct(v) : '—');
  const tipUsd = (v: unknown): string => (typeof v === 'number' ? f.usd(v) : '—');

  const companySection = (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      <Panel
        title="Company information"
        description="Static profile of the covered issuer. Financial figures are model output, not this profile."
        className="lg:col-span-2"
      >
        <p className="text-[12px] leading-relaxed text-terminal-muted">
          {COMPANY_DESCRIPTION_BASE}{' '}
          {dataSource === 'SEC'
            ? 'Historical figures are sourced from SEC EDGAR XBRL filings (CIK 0000019617).'
            : 'All figures in this terminal are demonstration values unless explicitly marked as imported.'}
        </p>
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 mt-3">
          {COMPANY_FIELDS.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="label-xs">{k}</dt>
              <dd className="num text-[12px] text-terminal-text truncate" title={v}>
                {v}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-[10px] text-terminal-dim mt-3 pt-2 border-t border-terminal-border">
          {DISCLAIMER}
        </p>
      </Panel>

      <Panel
        title="Business segments"
        description={
          dataSource === 'SEC'
            ? 'Managed-basis revenue split of the four reporting segments. Segment revenue components live in narrative filings, not in the SEC XBRL companyfacts API.'
            : 'Managed-basis revenue split of the four reporting segments. Managed figures are non-GAAP and never combined with GAAP consolidated totals.'
        }
        meta={dataSource === 'SEC' ? 'NOT AVAILABLE' : `${segPeriod} · MANAGED`}
      >
        {segments.length === 0 ? (
          <p className="text-[11px] text-terminal-muted">
            {dataSource === 'SEC'
              ? 'Segment revenue is not available from the SEC companyfacts source — em dash, never an estimate.'
              : 'No segment data for this period.'}
          </p>
        ) : (
          <table className="w-full">
            <thead>
              <tr>
                <th className="label-xs text-left pb-1">Segment</th>
                <th className="label-xs text-right pb-1">Revenue (USD m)</th>
                <th className="label-xs text-right pb-1">Share</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((s) => (
                <tr key={s.id} className="border-t border-terminal-border/60">
                  <td className="py-1.5 text-[11px] text-terminal-muted" title={s.label}>
                    {s.label}
                  </td>
                  <td className="py-1.5 num text-[11px] text-terminal-text text-right">
                    {f.num(s.netRevenue)}
                  </td>
                  <td className="py-1.5 num text-[11px] text-terminal-orange text-right">
                    {segTotal !== 0 ? f.pct(s.netRevenue / segTotal) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="text-[10px] text-terminal-dim mt-2 pt-2 border-t border-terminal-border">
          {dataSource === 'SEC'
            ? 'Segment splits are reported in narrative filings (business-segment note) and are not exposed by the SEC XBRL companyfacts API, so nothing is shown here rather than an estimated figure.'
            : `MANAGED basis — segment revenue shares are computed from the ${segPeriod} demonstration segments; managed figures do not sum to GAAP consolidated totals.`}
        </p>
      </Panel>
    </div>
  );

  const dataStatus = (
    <Panel
      title="Data status"
      description="Provenance of the resolved model and any engine warnings."
      meta={`${model.order.length} periods`}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px]">
        <span>
          <span className="label-xs mr-1.5">Demo periods</span>
          <span className="num text-terminal-orange">{demoCount}</span>
        </span>
        <span>
          <span className="label-xs mr-1.5">Imported periods</span>
          <span className="num text-terminal-blue">{importedCount}</span>
        </span>
        <span>
          <span className="label-xs mr-1.5">Imported observations</span>
          <span className="num text-terminal-blue">{observationCount}</span>
        </span>
        <span>
          <span className="label-xs mr-1.5">Model warnings</span>
          <span className={`num ${model.warnings.length > 0 ? 'text-terminal-orange' : 'text-terminal-pos'}`}>
            {model.warnings.length}
          </span>
        </span>
      </div>
      {model.warnings.length > 0 ? (
        <ul className="mt-2 max-h-28 overflow-y-auto space-y-0.5 text-[10px] text-terminal-orange num">
          {model.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[10px] text-terminal-pos">No model warnings.</p>
      )}
    </Panel>
  );

  return (
    <div>
      <HeroSection />
      <PageHeader
        index="01"
        title="Overview"
        subtitle="Company profile, KPI cards and five-year trend charts."
        actions={
          <span className="num text-[11px] text-terminal-dim">
            current: <span className="text-terminal-orange">{curPeriod ?? '—'}</span>
            {prevPeriod ? ` · prev: ${prevPeriod}` : ''}
          </span>
        }
      />

      <div className="p-4 space-y-3">
        {companySection}

        {!cur || !curPeriod ? (
          <EmptyState
            title="No resolved periods"
            message="The model has no resolved fiscal periods to chart. Import observations or reset the model on the Settings page."
          />
        ) : (
          <>
            <Panel
              title="Key performance indicators"
              description="Current period with change versus the prior period in model order. The '?' on each card explains the metric definition."
              meta={`${curPeriod}${prevPeriod ? ` vs ${prevPeriod}` : ''}`}
            >
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
                {kpis.map((k) => {
                  const prov = provenanceOf(cur, k.inputId, dataSource);
                  return (
                    <KpiCard
                      key={k.label}
                      label={k.label}
                      definition={k.definition}
                      value={k.value}
                      previous={k.previous}
                      period={curPeriod}
                      previousPeriod={prevPeriod ?? undefined}
                      format={k.format}
                      source={prov.source}
                      classification={prov.classification}
                    />
                  );
                })}
              </div>
            </Panel>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {/* (a) Total net revenue */}
              <ChartCard
                title="Total net revenue"
                description="GAAP total net revenue by fiscal year: net interest income plus total noninterest revenue. FY2026E is an estimate (9M actual + assumed Q4)."
                meta="USD m"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
              >
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={chartData.rev} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={moneyTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipMoney} />
                    {chartData.hasEstimate && <Legend {...LEGEND_PROPS} />}
                    <Bar dataKey="actual" name="Actual" fill={CHART_COLORS.blue} isAnimationActive={false} />
                    <Bar dataKey="estimate" name="Estimate" fill={CHART_COLORS.orange} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* (b) Net income */}
              <ChartCard
                title="Net income"
                description="Net income after tax and credit provisions, before preferred dividends."
                meta="USD m"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
              >
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={chartData.ni} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={moneyTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipMoney} />
                    {chartData.hasEstimate && <Legend {...LEGEND_PROPS} />}
                    <Bar dataKey="actual" name="Actual" fill={CHART_COLORS.blue} isAnimationActive={false} />
                    <Bar dataKey="estimate" name="Estimate" fill={CHART_COLORS.orange} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* (c) Diluted EPS */}
              <ChartCard
                title="Diluted EPS"
                description="Net income applicable to common shareholders ÷ diluted weighted-average shares."
                meta="USD / share"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
              >
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData.eps} margin={{ top: 18, right: 10, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={usdTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipUsd} />
                    {chartData.hasEstimate && <Legend {...LEGEND_PROPS} />}
                    <Line
                      type="monotone"
                      dataKey="actual"
                      name="Actual"
                      stroke={CHART_COLORS.blue}
                      strokeWidth={1.5}
                      dot={{ r: 2, fill: CHART_COLORS.blue }}
                      isAnimationActive={false}
                      label={{
                        position: 'top',
                        fontSize: 9,
                        fill: CHART_COLORS.grey,
                        formatter: (v: number) => f.usd(v),
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="estimate"
                      name="Estimate"
                      stroke={CHART_COLORS.orange}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      dot={{ r: 2, fill: CHART_COLORS.orange }}
                      isAnimationActive={false}
                      label={{
                        position: 'top',
                        fontSize: 9,
                        fill: CHART_COLORS.orange,
                        formatter: (v: number) => f.usd(v),
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* (d) ROE & ROTCE */}
              <ChartCard
                title="ROE & ROTCE"
                description="Return on equity = net income to common ÷ average common equity (engine). ROTCE = net income to common ÷ average tangible common equity; the first period uses period-end TCE."
                meta="%"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
              >
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData.roe} margin={{ top: 12, right: 10, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={pctTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipPct} />
                    <Legend {...LEGEND_PROPS} />
                    <Line
                      type="monotone"
                      dataKey="roe"
                      name="ROE"
                      stroke={CHART_COLORS.blue}
                      strokeWidth={1.5}
                      dot={{ r: 2 }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="rotce"
                      name="ROTCE"
                      stroke={CHART_COLORS.green}
                      strokeWidth={1.5}
                      dot={{ r: 2 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* (e) Net interest income */}
              <ChartCard
                title="Net interest income"
                description="Interest income less interest expense per fiscal year."
                meta="USD m"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
              >
                <ResponsiveContainer width="100%" height={210}>
                  <LineChart data={chartData.nii} margin={{ top: 12, right: 10, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={moneyTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipMoney} />
                    {chartData.hasEstimate && <Legend {...LEGEND_PROPS} />}
                    <Line
                      type="monotone"
                      dataKey="actual"
                      name="Actual"
                      stroke={CHART_COLORS.blue}
                      strokeWidth={1.5}
                      dot={{ r: 2, fill: CHART_COLORS.blue }}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="estimate"
                      name="Estimate"
                      stroke={CHART_COLORS.orange}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      dot={{ r: 2, fill: CHART_COLORS.orange }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* (f) Loans vs deposits */}
              <ChartCard
                title="Loans vs deposits"
                description="Period-end total loans and total customer deposits."
                meta="USD m"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
              >
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={chartData.ld} margin={{ top: 12, right: 8, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={moneyTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipMoney} />
                    <Legend {...LEGEND_PROPS} />
                    <Bar dataKey="loans" name="Loans" fill={CHART_COLORS.blue} isAnimationActive={false} />
                    <Bar dataKey="deposits" name="Deposits" fill={CHART_COLORS.green} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* (g) CET1 ratio */}
              <ChartCard
                title="CET1 ratio"
                description="Common Equity Tier 1 capital ÷ risk-weighted assets (regulatory basis)."
                meta="%"
                actions={<RangeToggle range={range} onChange={setRange} />}
                footer={dataSource === 'SEC' ? SEC_CHART_FOOTER : DEMO_CHART_FOOTER}
                className="xl:col-span-2"
              >
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData.cet1} margin={{ top: 18, right: 10, left: 4, bottom: 0 }}>
                    <CartesianGrid {...GRID_PROPS} />
                    <XAxis dataKey="period" {...AXIS_PROPS} interval={0} />
                    <YAxis {...AXIS_PROPS} width={54} tickFormatter={pctTick} />
                    <Tooltip {...TOOLTIP_PROPS} formatter={tipPct} />
                    {chartData.hasEstimate && <Legend {...LEGEND_PROPS} />}
                    <Line
                      type="monotone"
                      dataKey="actual"
                      name="Actual"
                      stroke={CHART_COLORS.blue}
                      strokeWidth={1.5}
                      dot={{ r: 2, fill: CHART_COLORS.blue }}
                      isAnimationActive={false}
                      label={{
                        position: 'top',
                        fontSize: 9,
                        fill: CHART_COLORS.grey,
                        formatter: (v: number) => pctLabel(v),
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="estimate"
                      name="Estimate"
                      stroke={CHART_COLORS.orange}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      dot={{ r: 2, fill: CHART_COLORS.orange }}
                      isAnimationActive={false}
                      label={{
                        position: 'top',
                        fontSize: 9,
                        fill: CHART_COLORS.orange,
                        formatter: (v: number) => pctLabel(v),
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </>
        )}

        {dataStatus}

        <p className="text-[10px] text-terminal-dim pt-1">{DISCLAIMER}</p>
      </div>
    </div>
  );
}
