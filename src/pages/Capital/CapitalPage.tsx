import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import ChartCard from '../../components/charts/ChartCard';
import EmptyState from '../../components/ui/EmptyState';
import AssumptionInput from '../../components/ui/AssumptionInput';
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
import { DISCLAIMER, periodType, type DataClassification, type FiscalPeriod } from '../../types';
import type { Model, ResolvedPeriod } from '../../engine/dataset';
import { inputOrNull } from '../../engine/dataset';
import {
  computeCet1Ratio,
  computeLeverageRatio,
  computePayoutRatio,
  computeTangibleCommonEquity,
  computeTbvps,
  computeTier1Ratio,
  computeTotalCapitalRatio,
  regulatoryHeadroom,
} from '../../engine/capital';
import PeriodGrid, { GridLegend, type GridRow } from './PeriodGrid';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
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

function periodClassification(rp: ResolvedPeriod): DataClassification {
  // Order matters: reported SEC facts outrank user overrides for the badge,
  // and demonstration data must never be labelled as reported.
  const hasReported = Object.values(rp.classifications ?? {}).some((c) => c === 'REPORTED_ACTUAL');
  if (hasReported) return 'REPORTED_ACTUAL';
  if (rp.isDemo) return 'DEMONSTRATION';
  if (periodType(rp.period) === 'FORECAST') return 'FORECAST';
  if (rp.overrides.length > 0) return 'USER_ENTERED';
  return 'MODEL_CALCULATED';
}

function usdTick(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}T`;
  if (abs >= 1000) return `${Math.round(v / 1000)}B`;
  return String(Math.round(v));
}

/* ------------------------------------------------------------------ */
/* Capital section                                                     */
/* ------------------------------------------------------------------ */

function CapitalSection({ model, periods }: SectionProps) {
  const f = useFormat();
  const dataSource = useStore((s) => s.dataSource);

  /** Goodwill + other intangibles; null when either component is NOT_TAGGED. */
  const intangiblesOf = (rp: ResolvedPeriod): number | null => {
    const gw = inputOrNull(rp, 'goodwill');
    const ia = inputOrNull(rp, 'intangibleAssets');
    return gw != null && ia != null ? gw + ia : null;
  };

  /* ---- Regulatory capital table ---- */
  const regRows: GridRow[] = [
    {
      id: 'cet1',
      label: 'CET1 capital',
      kind: 'input',
      basis: 'REGULATORY',
      definition: 'Common Equity Tier 1 capital under the relevant regulatory framework (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'cet1Capital')),
    },
    {
      id: 'rwa',
      label: 'Risk-weighted assets (RWA)',
      kind: 'input',
      basis: 'REGULATORY',
      definition: 'Risk-weighted asset denominator used for CET1, tier 1 and total capital ratios (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'riskWeightedAssets')),
    },
    {
      id: 'cet1-ratio',
      label: 'CET1 ratio',
      kind: 'formula',
      basis: 'REGULATORY',
      emphasis: 'total',
      format: 'pct',
      pctDecimals: 2,
      formula: 'CET1 ratio = CET1 capital ÷ risk-weighted assets',
      definition:
        'Common Equity Tier 1 ratio calculated from period inputs (CET1 capital ÷ risk-weighted assets).',
      values: buildComputed(periods, model, (rp) => {
        const cet1 = inputOrNull(rp, 'cet1Capital');
        const rwa = inputOrNull(rp, 'riskWeightedAssets');
        return cet1 != null && rwa != null ? computeCet1Ratio(cet1, rwa) : null;
      }),
    },
    {
      id: 'tier1',
      label: 'Tier 1 capital',
      kind: 'input',
      basis: 'REGULATORY',
      definition: 'CET1 plus additional tier 1 instruments (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'tier1Capital')),
    },
    {
      id: 'tier1-ratio',
      label: 'Tier 1 ratio',
      kind: 'formula',
      basis: 'REGULATORY',
      format: 'pct',
      pctDecimals: 2,
      formula: 'tier 1 ratio = tier 1 capital ÷ risk-weighted assets',
      definition: 'Tier 1 capital as a percentage of risk-weighted assets.',
      values: buildComputed(periods, model, (rp) => {
        const t1 = inputOrNull(rp, 'tier1Capital');
        const rwa = inputOrNull(rp, 'riskWeightedAssets');
        return t1 != null && rwa != null ? computeTier1Ratio(t1, rwa) : null;
      }),
    },
    {
      id: 'total-capital',
      label: 'Total capital',
      kind: 'input',
      basis: 'REGULATORY',
      definition: 'Tier 1 plus tier 2 capital (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'totalCapital')),
    },
    {
      id: 'total-ratio',
      label: 'Total capital ratio',
      kind: 'formula',
      basis: 'REGULATORY',
      format: 'pct',
      pctDecimals: 2,
      formula: 'total capital ratio = total capital ÷ risk-weighted assets',
      definition: 'Total regulatory capital as a percentage of risk-weighted assets.',
      values: buildComputed(periods, model, (rp) => {
        const tc = inputOrNull(rp, 'totalCapital');
        const rwa = inputOrNull(rp, 'riskWeightedAssets');
        return tc != null && rwa != null ? computeTotalCapitalRatio(tc, rwa) : null;
      }),
    },
    {
      id: 'leverage-exposure',
      label: 'Total leverage exposure',
      kind: 'input',
      basis: 'REGULATORY',
      definition: 'Exposure measure for the supplementary leverage ratio (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'leverageExposure')),
    },
    {
      id: 'leverage-ratio',
      label: 'Supplementary leverage ratio',
      kind: 'formula',
      basis: 'REGULATORY',
      emphasis: 'total',
      format: 'pct',
      pctDecimals: 2,
      formula: 'leverage ratio = tier 1 capital ÷ total leverage exposure',
      definition: 'Tier 1 capital as a percentage of the total leverage exposure measure.',
      values: buildComputed(periods, model, (rp) => {
        const t1 = inputOrNull(rp, 'tier1Capital');
        const lev = inputOrNull(rp, 'leverageExposure');
        return t1 != null && lev != null ? computeLeverageRatio(t1, lev) : null;
      }),
    },
  ];

  /* ---- User-calculated CET1 (editable pair) ---- */
  const [userPeriod, setUserPeriod] = useState<FiscalPeriod>('FY2025');
  const up = periods.includes(userPeriod) ? userPeriod : periods[periods.length - 1];
  const upRp = model.resolved[up];
  const [userCet1, setUserCet1] = useState<number>(() => {
    const rp = model.resolved['FY2025'];
    return (rp ? inputOrNull(rp, 'cet1Capital') : null) ?? 0;
  });
  const [userRwa, setUserRwa] = useState<number>(() => {
    const rp = model.resolved['FY2025'];
    return (rp ? inputOrNull(rp, 'riskWeightedAssets') : null) ?? 0;
  });

  const seedFromReported = (p: FiscalPeriod) => {
    const rp = model.resolved[p];
    if (!rp) return;
    setUserCet1(inputOrNull(rp, 'cet1Capital') ?? 0);
    setUserRwa(inputOrNull(rp, 'riskWeightedAssets') ?? 0);
  };

  const reportedRatio = (() => {
    const cet1 = inputOrNull(upRp, 'cet1Capital');
    const rwa = inputOrNull(upRp, 'riskWeightedAssets');
    return cet1 != null && rwa != null ? computeCet1Ratio(cet1, rwa) : null;
  })();
  const userRatio = computeCet1Ratio(userCet1, userRwa);
  const ratioDelta = reportedRatio != null && userRatio != null ? userRatio - reportedRatio : null;

  /* ---- Regulatory headroom (user-supplied requirement) ---- */
  const [reqText, setReqText] = useState('');
  const reqNumber = reqText.trim() === '' ? NaN : Number(reqText.replace(/[%,$\s]/g, ''));
  const requirement = Number.isFinite(reqNumber) && reqText.trim() !== '' ? reqNumber / 100 : null;
  const requirementInvalid = reqText.trim() !== '' && !Number.isFinite(reqNumber);

  const headroomValues = (rp: ResolvedPeriod): number | null => {
    const cet1 = inputOrNull(rp, 'cet1Capital');
    const rwa = inputOrNull(rp, 'riskWeightedAssets');
    if (cet1 == null || rwa == null) return null;
    return regulatoryHeadroom(computeCet1Ratio(cet1, rwa), requirement);
  };

  const headroomRows: GridRow[] = [
    {
      id: 'reported-cet1',
      label: 'Reported CET1 ratio (from inputs)',
      kind: 'formula',
      basis: 'REGULATORY',
      format: 'pct',
      pctDecimals: 2,
      formula: 'CET1 ratio = CET1 capital ÷ risk-weighted assets',
      definition: 'CET1 ratio calculated from the dataset inputs for each period.',
      values: buildComputed(periods, model, (rp) => {
        const cet1 = inputOrNull(rp, 'cet1Capital');
        const rwa = inputOrNull(rp, 'riskWeightedAssets');
        return cet1 != null && rwa != null ? computeCet1Ratio(cet1, rwa) : null;
      }),
    },
    {
      id: 'requirement',
      label: 'CET1 requirement incl. buffers (user-supplied)',
      kind: 'input',
      basis: 'USER SUPPLIED',
      format: 'pct',
      pctDecimals: 2,
      definition:
        'Regulatory minimum plus capital buffers, entered by the user. Not verified against a regulatory source in this application.',
      values: buildComputed(periods, model, () => requirement),
    },
    {
      id: 'headroom',
      label: 'Headroom (reported − requirement)',
      kind: 'formula',
      basis: 'REGULATORY',
      emphasis: 'total',
      format: 'pct',
      pctDecimals: 2,
      formula: 'headroom = reported CET1 ratio − user-supplied requirement (percentage points)',
      definition:
        'Surplus of the reported CET1 ratio over the user-supplied requirement, in percentage points. Shown only when a requirement has been entered.',
      values: buildComputed(periods, model, (rp) => headroomValues(rp)),
    },
  ];

  /* ---- Tangible equity ---- */
  const tangibleRows: GridRow[] = [
    {
      id: 'common-equity',
      label: 'Common equity',
      kind: 'formula',
      basis: 'BALANCE',
      formula: 'common equity = total equity − preferred stock',
      definition: 'Total shareholders’ equity attributable to common shareholders (USD millions).',
      values: buildComputed(periods, model, (rp) => rp.derived.balance.commonEquity),
    },
    {
      id: 'intangibles',
      label: 'Goodwill & intangible assets',
      kind: 'input',
      basis: 'BALANCE',
      definition: 'Goodwill plus other intangible assets deducted to reach tangible common equity (USD millions).',
      values: buildComputed(periods, model, (rp) => intangiblesOf(rp)),
    },
    {
      id: 'tce',
      label: 'Tangible common equity (TCE)',
      kind: 'formula',
      basis: 'BALANCE',
      emphasis: 'subtotal',
      formula: 'TCE = common equity − goodwill & intangibles',
      definition: 'Common equity excluding goodwill and intangible assets — the tangible loss-absorbing buffer.',
      values: buildComputed(periods, model, (rp) => {
        const intangibles = intangiblesOf(rp);
        return intangibles != null
          ? computeTangibleCommonEquity(rp.derived.balance.commonEquity, intangibles)
          : null;
      }),
    },
    {
      id: 'shares',
      label: 'Common shares outstanding',
      kind: 'input',
      basis: 'SHARES (m)',
      definition: 'Period-end common shares outstanding (millions of shares).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'commonSharesOutstanding')),
    },
    {
      id: 'bvps',
      label: 'Book value per share',
      kind: 'formula',
      basis: 'USD / SHARE',
      format: 'usd',
      formula: 'BVPS = common equity ÷ common shares outstanding',
      definition: 'Common book value attributable to each outstanding share.',
      values: buildComputed(periods, model, (rp) => rp.derived.bookValuePerShare),
    },
    {
      id: 'tbvps',
      label: 'Tangible book value per share (TBVPS)',
      kind: 'formula',
      basis: 'USD / SHARE',
      format: 'usd',
      emphasis: 'total',
      formula: 'TBVPS = tangible common equity ÷ common shares outstanding',
      definition: 'Tangible common book value per share — the basis for price-to-tangible-book valuation.',
      values: buildComputed(periods, model, (rp) => {
        const shares = inputOrNull(rp, 'commonSharesOutstanding');
        const intangibles = intangiblesOf(rp);
        if (shares == null || shares <= 0 || intangibles == null) return null;
        const tce = computeTangibleCommonEquity(rp.derived.balance.commonEquity, intangibles);
        return computeTbvps(tce, shares);
      }),
    },
  ];

  const tbvpsData = periods.map((p) => {
    const rp = model.resolved[p];
    return { period: p, tbvps: rp.derived.tbvps };
  });

  /* ---- Capital return ---- */
  const returnRows: GridRow[] = [
    {
      id: 'dividends',
      label: 'Dividends paid (cash-flow line)',
      kind: 'input',
      basis: 'CASH FLOW',
      definition:
        'Cash dividends paid during the period as recorded in the financing section of the cash-flow statement (negative = cash outflow, USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'dividendsPaid')),
    },
    {
      id: 'repurchases',
      label: 'Share repurchases (cash-flow line)',
      kind: 'input',
      basis: 'CASH FLOW',
      definition:
        'Net cash used to repurchase common shares during the period (negative = cash outflow, USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'shareRepurchases')),
    },
    {
      id: 'ni-common',
      label: 'Net income to common',
      kind: 'formula',
      basis: 'INCOME',
      formula: 'net income to common = net income − preferred dividends',
      definition: 'Net income available to common shareholders after preferred dividends (USD millions).',
      values: buildComputed(periods, model, (rp) => rp.derived.income.netIncomeToCommon),
    },
    {
      id: 'payout',
      label: 'Dividend payout ratio',
      kind: 'formula',
      basis: 'RATIO',
      format: 'pct',
      pctDecimals: 1,
      formula: 'payout ratio = cash dividends paid (absolute) ÷ net income to common',
      definition:
        'Cash dividends paid as a proportion of net income available to common. The absolute value of the cash-flow line is used so outflows are not shown as a negative payout.',
      values: buildComputed(periods, model, (rp) => {
        const div = inputOrNull(rp, 'dividendsPaid');
        if (div == null) return null;
        return computePayoutRatio(Math.abs(div), rp.derived.income.netIncomeToCommon);
      }),
    },
  ];

  const returnData = periods.map((p) => {
    const rp = model.resolved[p];
    const div = inputOrNull(rp, 'dividendsPaid');
    const rep = inputOrNull(rp, 'shareRepurchases');
    return {
      period: p,
      dividends: div == null ? null : Math.abs(div),
      repurchases: rep == null ? null : Math.abs(rep),
    };
  });

  /* ---- Charts ---- */
  const cet1Data = periods.map((p) => {
    const rp = model.resolved[p];
    const cet1 = inputOrNull(rp, 'cet1Capital');
    const rwa = inputOrNull(rp, 'riskWeightedAssets');
    const r = cet1 != null && rwa != null ? computeCet1Ratio(cet1, rwa) : null;
    return { period: p, cet1: r == null ? null : r * 100 };
  });

  const rwaData = periods.map((p) => ({
    period: p,
    rwa: inputOrNull(model.resolved[p], 'riskWeightedAssets'),
  }));

  const requirementPct = requirement == null ? null : requirement * 100;

  return (
    <>
      <Panel
        title="Regulatory capital"
        description={
          dataSource === 'SEC'
            ? 'CET1, tier 1, total capital and leverage ratios calculated from period inputs. Banks file regulatory capital in custom XBRL tags that the SEC companyfacts API does not expose, so those rows render as an em dash with a NO DATA badge — no substitute figure is ever shown. Enter your own figures in the user-calculated panel below if you have them.'
            : 'CET1, tier 1, total capital and leverage ratios calculated from period inputs. The dataset is a synthetic demonstration set — these are not reported regulatory ratios.'
        }
        meta="USD millions / ratios"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={regRows} />
      </Panel>

      <Panel
        title="CET1 ratio — reported vs user-calculated"
        description="Left column: values derived from the model inputs (untouched). Right column: your own CET1 capital and RWA inputs with a live computed ratio — clearly labelled USER-CALCULATED and not verified."
        meta={<span className="num text-terminal-blue uppercase">User-calculated</span>}
        actions={
          <span className="flex items-center gap-2">
            <select
              className="select"
              value={up}
              onChange={(e) => {
                const p = e.target.value as FiscalPeriod;
                setUserPeriod(p);
                seedFromReported(p);
              }}
              aria-label="User-calculated period"
            >
              {periods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <button type="button" className="btn" onClick={() => seedFromReported(up)}>
              Reset to reported
            </button>
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <AssumptionInput
            label="CET1 capital (user)"
            value={userCet1}
            onChange={setUserCet1}
            definition="Your own CET1 capital input in USD millions, used only for the user-calculated ratio on this page."
            unit="m"
            min={0}
            max={10_000_000}
            step={1000}
          />
          <AssumptionInput
            label="Risk-weighted assets (user)"
            value={userRwa}
            onChange={setUserRwa}
            definition="Your own risk-weighted asset input in USD millions, used only for the user-calculated ratio on this page."
            unit="m"
            min={0}
            max={20_000_000}
            step={1000}
          />
        </div>

        <div className="overflow-auto border border-terminal-border">
          <table className="w-full border-collapse" style={{ minWidth: 560 }}>
            <thead>
              <tr>
                <th className="th text-left" style={{ minWidth: 200 }}>
                  Metric
                </th>
                <th className="th">Reported / derived from inputs</th>
                <th className="th text-terminal-blue">User-calculated</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="td td-left text-terminal-muted">CET1 capital (USD m)</td>
                <td className="td">
                  {f.num(inputOrNull(upRp, 'cet1Capital'))}{' '}
                  <ClassificationBadge classification={periodClassification(upRp)} small />
                </td>
                <td className="td text-terminal-blue">{f.num(userCet1)}</td>
              </tr>
              <tr>
                <td className="td td-left text-terminal-muted">Risk-weighted assets (USD m)</td>
                <td className="td">{f.num(inputOrNull(upRp, 'riskWeightedAssets'))}</td>
                <td className="td text-terminal-blue">{f.num(userRwa)}</td>
              </tr>
              <tr>
                <td className="td td-left text-terminal-orange">
                  <span className="flex items-center gap-1">
                    <span className="num text-terminal-dim" title="Calculated by the engine">
                      ƒ
                    </span>
                    CET1 ratio
                  </span>
                </td>
                <td className="td font-semibold">{f.pct(reportedRatio, { pctDecimals: 2 })}</td>
                <td className="td font-semibold text-terminal-blue">{f.pct(userRatio, { pctDecimals: 2 })}</td>
              </tr>
              <tr>
                <td className="td td-left text-terminal-muted">Difference (user − reported)</td>
                <td className="td text-terminal-dim">—</td>
                <td className="td text-terminal-blue">
                  {ratioDelta == null ? '—' : `${ratioDelta >= 0 ? '+' : ''}${(ratioDelta * 100).toFixed(2)} pp`}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-terminal-dim mt-1.5">
          USER-CALCULATED column — editable CET1 capital and RWA inputs, computed live with CET1 ÷ RWA. These values are
          not sourced, not verified and are never written back into the model or the reported column.
        </p>
      </Panel>

      <Panel
        title="Regulatory headroom"
        description="Headroom = reported CET1 ratio − CET1 requirement including buffers. The requirement must be supplied by the user; no minimum is embedded in this application."
        meta={requirement != null ? 'requirement entered' : 'requirement not supplied'}
      >
        {requirement == null ? (
          <EmptyState
            title="Regulatory minimum and buffers not sourced"
            message="Regulatory minimum and buffers not sourced — enter a verified requirement to display headroom (see Data Sources). Enter the CET1 requirement including buffers below; it is treated as user-supplied and is not verified by this application."
          />
        ) : (
          <>
            <GridLegend extra="requirement is user-supplied and unverified" />
            <PeriodGrid periods={periods} rows={headroomRows} />
          </>
        )}

        <div className="mt-3 border border-terminal-border bg-terminal-bg2 px-3 py-2">
          <label className="flex flex-wrap items-center gap-2" htmlFor="cet1-requirement">
            <span className="text-[11px] text-terminal-muted">CET1 requirement incl. buffers (%)</span>
            <input
              id="cet1-requirement"
              className={`input w-28 text-right ${requirementInvalid ? 'border-terminal-neg text-terminal-neg' : ''}`}
              value={reqText}
              onChange={(e) => setReqText(e.target.value)}
              inputMode="decimal"
              placeholder="e.g. 10.5"
              aria-label="CET1 requirement including buffers, in percent"
              title="Regulatory minimum CET1 plus capital buffers, in percent. User-supplied, not verified."
            />
            <span className="num text-[10px] text-terminal-dim">%</span>
            <span className="text-[10px] text-terminal-blue uppercase tracking-wider border border-terminal-blue/60 px-1">
              user-supplied, not verified
            </span>
            {reqText && (
              <button type="button" className="btn ml-auto" onClick={() => setReqText('')}>
                Clear
              </button>
            )}
          </label>
          <p className="text-[10px] text-terminal-dim mt-1.5">
            Empty by default: no regulatory requirement is bundled with this application. When a value is entered,
            headroom is shown for every period and a dashed reference line is added to the CET1 ratio chart.
          </p>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <ChartCard
          title="CET1 ratio trend"
          description="CET1 ratio by period, with the user-supplied requirement as a dashed reference line when entered."
          footer={
            requirementPct != null
              ? `Dashed line = user-supplied requirement (${requirementPct.toFixed(2)}%), not a verified regulatory minimum.`
              : 'No requirement entered — no reference line is drawn (no minimum is assumed by the application).'
          }
        >
          <ResponsiveContainer width="100%" height={230}>
            <ComposedChart data={cet1Data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="period" {...AXIS_PROPS} />
              <YAxis {...AXIS_PROPS} width={48} tickFormatter={(v) => `${Number(v).toFixed(1)}%`} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(value) => `${Number(value).toFixed(2)}%`} />
              <Legend {...LEGEND_PROPS} />
              {requirementPct != null && (
                <ReferenceLine
                  y={requirementPct}
                  stroke={CHART_COLORS.blue}
                  strokeDasharray="4 3"
                  label={{
                    value: `Requirement ${requirementPct.toFixed(2)}%`,
                    fill: CHART_COLORS.blue,
                    fontSize: 10,
                    position: 'insideTopRight',
                  }}
                />
              )}
              <Line dataKey="cet1" name="CET1 ratio" stroke={CHART_COLORS.orange} strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Risk-weighted assets trend"
          description="RWA balance by period — the denominator of the regulatory capital ratios."
          footer="USD millions. RWA is supplied as a period input for actual/estimate periods and grown by the RWA-growth assumption in forecast years."
        >
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={rwaData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="period" {...AXIS_PROPS} />
              <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
              <Legend {...LEGEND_PROPS} />
              <Bar dataKey="rwa" name="Risk-weighted assets" fill={CHART_COLORS.blue} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <Panel
        title="Tangible equity & book value"
        description="Common equity, tangible common equity and per-share book values."
        meta="USD millions / USD per share"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={tangibleRows} />
      </Panel>

      <ChartCard
        title="Tangible book value per share"
        description="TBVPS = tangible common equity ÷ common shares outstanding, by period."
        footer="USD per share, period-end basis. Demonstration values unless replaced by imported data."
      >
        <ResponsiveContainer width="100%" height={210}>
          <ComposedChart data={tbvpsData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v) => `$${Number(v).toFixed(0)}`} />
            <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.usd(Number(value))} />
            <Legend {...LEGEND_PROPS} />
            <Line dataKey="tbvps" name="TBVPS" stroke={CHART_COLORS.green} strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <Panel
          title="Capital return"
          description="Dividends and share repurchases recorded in the cash-flow statement, with the dividend payout ratio."
          meta="USD millions"
        >
          <GridLegend />
          <PeriodGrid periods={periods} rows={returnRows} />
        </Panel>

        <ChartCard
          title="Dividends & share repurchases"
          description="Cash returned to common shareholders by period (bars show outflows as positive magnitudes)."
          footer="Bars = absolute cash outflows from the financing section of the cash-flow statement. USD millions."
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={returnData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="period" {...AXIS_PROPS} />
              <YAxis {...AXIS_PROPS} width={48} tickFormatter={usdTick} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(value) => f.num(Number(value))} />
              <Legend {...LEGEND_PROPS} />
              <Bar dataKey="dividends" name="Dividends paid (outflow)" fill={CHART_COLORS.orange} />
              <Bar dataKey="repurchases" name="Share repurchases (outflow)" fill={CHART_COLORS.blue} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Liquidity section                                                   */
/* ------------------------------------------------------------------ */

function LiquiditySection({ model, periods }: SectionProps) {
  const dataSource = useStore((s) => s.dataSource);
  const lcrValues = buildComputed(periods, model, (rp) => {
    const lcr = inputOrNull(rp, 'liquidityCoverageRatio');
    return lcr == null ? null : lcr / 100;
  });

  const rows: GridRow[] = [
    {
      id: 'lcr',
      label: 'Liquidity coverage ratio (LCR)',
      kind: 'input',
      basis: 'REGULATORY',
      format: 'pct',
      pctDecimals: 1,
      definition:
        'High-quality liquid assets over 30-day net cash outflows, reported as a percentage. Null values render as “—”: no LCR was reported for that period. Only the headline ratio is available — HQLA composition and net cash-outflow detail are not in the dataset.',
      values: lcrValues,
    },
    {
      id: 'leverage-exposure',
      label: 'Total leverage exposure',
      kind: 'input',
      basis: 'REGULATORY',
      definition: 'Exposure measure used for the supplementary leverage ratio (USD millions).',
      values: buildComputed(periods, model, (rp) => inputOrNull(rp, 'leverageExposure')),
    },
    {
      id: 'supp-leverage',
      label: 'Supplementary leverage ratio (tier 1 ÷ exposure)',
      kind: 'formula',
      basis: 'REGULATORY',
      format: 'pct',
      pctDecimals: 2,
      formula: 'leverage ratio = tier 1 capital ÷ total leverage exposure',
      definition: 'Tier 1 capital as a percentage of the total leverage exposure measure.',
      values: buildComputed(periods, model, (rp) => {
        const t1 = inputOrNull(rp, 'tier1Capital');
        const lev = inputOrNull(rp, 'leverageExposure');
        return t1 != null && lev != null ? computeLeverageRatio(t1, lev) : null;
      }),
    },
  ];

  const lcrData = periods.map((p) => {
    const rp = model.resolved[p];
    return {
      period: p,
      lcr: inputOrNull(rp, 'liquidityCoverageRatio'),
    };
  });

  const anyNull = periods.some((p) => inputOrNull(model.resolved[p], 'liquidityCoverageRatio') == null);

  return (
    <>
      <Panel
        title="Liquidity"
        description="Headline liquidity coverage ratio and leverage exposure for each period. Values marked “—” were not reported for that period."
        meta="LCR in % · exposure USD millions"
      >
        <GridLegend />
        <PeriodGrid periods={periods} rows={rows} />
        {anyNull && (
          <p className="text-[10px] text-terminal-neg mt-1.5">
            At least one period has no LCR value in the dataset — it renders as “—” rather than being estimated.
          </p>
        )}
      </Panel>

      <ChartCard
        title="Liquidity coverage ratio"
        description="Reported LCR by period (headline ratio only)."
        footer="LCR = high-quality liquid assets ÷ 30-day net cash outflows, as a percentage. Periods without a reported value are skipped (line connects across gaps)."
      >
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={lcrData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="period" {...AXIS_PROPS} />
            <YAxis {...AXIS_PROPS} width={48} tickFormatter={(v) => `${Number(v).toFixed(0)}%`} />
            <RTooltip {...TOOLTIP_PROPS} formatter={(value) => `${Number(value).toFixed(1)}%`} />
            <Legend {...LEGEND_PROPS} />
            <Line dataKey="lcr" name="LCR" stroke={CHART_COLORS.blue} strokeWidth={1.8} dot={{ r: 2 }} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <Panel title="LCR / HQLA detail" description="Disclosure about the depth of available liquidity data.">
        <EmptyState
          title={dataSource === 'SEC' ? 'HQLA detail not available — not in the SEC source' : 'HQLA detail not available — import required'}
          message={
            dataSource === 'SEC'
              ? 'The liquidity coverage ratio, HQLA composition, 30-day net cash outflows, contingent funding and stressed outflow detail are custom regulatory tags that the SEC XBRL companyfacts API does not expose. Nothing is estimated — every one of these rows renders as an em dash with a NO DATA badge. Import your own figures via Settings → Data to display them.'
              : 'Only the headline liquidity coverage ratio is present in the loaded dataset. High-quality liquid asset (HQLA) composition, 30-day net cash outflows, contingent funding and stressed outflow detail require imported data — import via Settings → Data to display them. No HQLA breakdown is estimated or shown here.'
          }
        />
        <p className="text-[10px] text-terminal-dim mt-3 border-t border-terminal-border pt-2">
          {dataSource === 'SEC'
            ? 'LCR and leverage figures are not exposed by the SEC XBRL companyfacts API — they are shown as an em dash with a NO DATA badge, never as a modelled or demonstration value, and are not represented as reported regulatory disclosures for JPMorgan Chase & Co.'
            : 'LCR and leverage figures are demonstration values unless replaced by user-imported observations; they are not reported regulatory disclosures for JPMorgan Chase & Co.'}
        </p>
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Page shell                                                          */
/* ------------------------------------------------------------------ */

export default function CapitalPage() {
  const model = useModel();
  const periods = model.order;
  const dataSource = useStore((s) => s.dataSource);
  const [searchParams, setSearchParams] = useSearchParams();

  const section = searchParams.get('section') === 'liquidity' ? 'liquidity' : 'capital';

  const setSection = (id: 'capital' | 'liquidity') => {
    const next = new URLSearchParams(searchParams);
    next.set('section', id);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="pb-6">
      <PageHeader
        index="05"
        title="Capital & Liquidity"
        subtitle="CET1, tier 1, total capital, leverage, liquidity, tangible book value and capital return across FY2021–FY2031E."
        actions={
          <span className="num text-[10px] text-terminal-dim uppercase tracking-wider">
            {section === 'capital' ? 'Regulatory capital' : 'Liquidity'} · USD millions
          </span>
        }
      />

      <div className="px-4 pt-3 flex items-center gap-1.5 flex-wrap no-print">
        <button
          type="button"
          className={`btn ${section === 'capital' ? 'btn-active' : ''}`}
          onClick={() => setSection('capital')}
          aria-current={section === 'capital' ? 'page' : undefined}
        >
          Capital
        </button>
        <button
          type="button"
          className={`btn ${section === 'liquidity' ? 'btn-active' : ''}`}
          onClick={() => setSection('liquidity')}
          aria-current={section === 'liquidity' ? 'page' : undefined}
        >
          Liquidity
        </button>
        <span className="ml-auto text-[10px] text-terminal-dim num">
          Demonstration regulatory data — not reported ratios
        </span>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {section === 'capital' ? (
          <CapitalSection model={model} periods={periods} />
        ) : (
          <LiquiditySection model={model} periods={periods} />
        )}
      </div>

      <footer className="px-4 pb-2 text-[10px] text-terminal-dim leading-relaxed">
        {DISCLAIMER}{' '}
        {dataSource === 'SEC'
          ? 'Regulatory capital (CET1, tier 1, total capital, leverage) and liquidity (LCR) figures are not exposed by the SEC XBRL companyfacts API and render as an em dash with a NO DATA badge — they are never substituted with a modelled value; requirements and headroom inputs are user-supplied and unverified.'
          : 'Regulatory capital, liquidity and tangible-equity figures are demonstration values unless replaced by user-imported observations; requirements and headroom inputs are user-supplied and unverified.'}
      </footer>
    </div>
  );
}
