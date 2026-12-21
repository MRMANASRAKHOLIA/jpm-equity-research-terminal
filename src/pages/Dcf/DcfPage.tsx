/**
 * DCF Valuation — supplementary conventional FCFF/WACC module.
 *
 * Fully linked model: every displayed figure is derived from the editable
 * assumptions via engine/dcf.ts. Clearly labelled as an educational module
 * for non-financial companies; JPMorgan (a bank) is valued with DDM,
 * residual income and relative methods on the Valuation page.
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Download, RotateCcw, AlertTriangle, FlaskConical } from 'lucide-react';

import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import EmptyState from '../../components/ui/EmptyState';
import ClassificationBadge from '../../components/ui/ClassificationBadge';
import AssumptionInput from '../../components/ui/AssumptionInput';
import ChartCard from '../../components/charts/ChartCard';
import ValuationBridge from '../../components/charts/ValuationBridge';
import {
  CHART_COLORS,
  AXIS_PROPS,
  GRID_PROPS,
  TOOLTIP_PROPS,
  LEGEND_PROPS,
} from '../../components/charts/chartTheme';

import { useDcfStore } from '../../store/useDcfStore';
import { useStore } from '../../store/useStore';
import { useModel, useFormat } from '../../store/useModel';
import {
  computeDcfValuation,
  evCurveAtWacc,
  evCurveAtGrowth,
  dcfEnterpriseValueSensitivity,
  dcfSharePriceSensitivity,
  dcfExitMultipleSensitivity,
  DCF_YEAR_LABELS,
  type FcffYear,
  type DcfYearAssumptions,
  type TerminalMethod,
} from '../../engine/dcf';
import { range, type SensitivityMatrix } from '../../engine/sensitivity';
import { exportGridCsv } from '../../data/exports/exporters';
import { DISCLAIMER } from '../../types';
import { CellInput, StatTile, SensitivityGrid, ContributionBar } from './DcfComponents';

/* ------------------------------------------------------------------ */
/* Static row definitions (labels, formulas, formatters)               */
/* ------------------------------------------------------------------ */

interface ComponentRow {
  label: string;
  get: (y: FcffYear) => number;
  fmt: 'num' | 'pct';
  formula: string;
  total?: boolean;
}

const COMPONENT_ROWS: ComponentRow[] = [
  { label: 'Revenue', get: (y) => y.revenue, fmt: 'num', formula: 'Prior-year revenue × (1 + revenue growth)' },
  { label: 'Revenue growth %', get: (y) => y.revenueGrowth, fmt: 'pct', formula: 'Editable assumption' },
  { label: 'EBIT', get: (y) => y.ebit, fmt: 'num', formula: 'Revenue × EBIT margin' },
  { label: 'EBIT margin %', get: (y) => y.ebitMargin, fmt: 'pct', formula: 'Editable assumption' },
  { label: 'Tax rate %', get: (y) => y.taxRate, fmt: 'pct', formula: 'Editable assumption (effective)' },
  { label: 'NOPAT', get: (y) => y.nopat, fmt: 'num', formula: 'EBIT × (1 − tax rate)' },
  { label: 'Depreciation & amortisation', get: (y) => y.da, fmt: 'num', formula: 'Revenue × D&A % of revenue (non-cash add-back)' },
  { label: 'Capital expenditure', get: (y) => y.capex, fmt: 'num', formula: 'Revenue × capex % of revenue (outflow)' },
  { label: 'Change in net working capital', get: (y) => y.changeInNwc, fmt: 'num', formula: 'NWC(t) − NWC(t−1); an increase is a cash outflow' },
  { label: 'EBITDA', get: (y) => y.ebitda, fmt: 'num', formula: 'EBIT + D&A (exit-multiple denominator)' },
  { label: 'Projected FCFF', get: (y) => y.fcff, fmt: 'num', formula: 'NOPAT + D&A − capex − ΔNWC', total: true },
];

interface AssumptionRow {
  key: keyof DcfYearAssumptions;
  label: string;
  definition: string;
  min: number;
  max: number;
}

const ASSUMPTION_ROWS: AssumptionRow[] = [
  {
    key: 'revenueGrowth',
    label: 'Revenue growth',
    definition: 'Year-on-year growth applied to the prior year’s revenue. Revenue(t) = Revenue(t−1) × (1 + g).',
    min: -99,
    max: 100,
  },
  {
    key: 'ebitMargin',
    label: 'EBIT margin',
    definition: 'EBIT as a percentage of revenue: EBIT = Revenue × margin.',
    min: -100,
    max: 100,
  },
  {
    key: 'taxRate',
    label: 'Tax rate',
    definition: 'Effective tax rate applied to EBIT to derive NOPAT: NOPAT = EBIT × (1 − tax rate).',
    min: 0,
    max: 100,
  },
  {
    key: 'daPctOfRevenue',
    label: 'D&A % of revenue',
    definition: 'Depreciation & amortisation as a percentage of revenue — a non-cash charge added back in FCFF.',
    min: 0,
    max: 100,
  },
  {
    key: 'capexPctOfRevenue',
    label: 'Capex % of revenue',
    definition: 'Capital expenditure as a percentage of revenue — a cash outflow deducted in FCFF.',
    min: 0,
    max: 100,
  },
  {
    key: 'nwcPctOfRevenue',
    label: 'NWC % of revenue',
    definition: 'Target net working capital balance at year end as a percentage of revenue. Year-on-year changes in the balance drive the ΔNWC cash flow.',
    min: -100,
    max: 100,
  },
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DcfPage() {
  const f = useFormat();
  const model = useModel();
  const dataSource = useStore((s) => s.dataSource);
  const dcf = useDcfStore();
  const [method, setMethod] = useState<TerminalMethod>(dcf.terminalMethod);

  const projectionInput = useMemo(
    () => ({ baseRevenue: dcf.baseRevenue, baseNwcPct: dcf.baseNwcPct, years: dcf.years }),
    [dcf.baseRevenue, dcf.baseNwcPct, dcf.years],
  );

  const result = useMemo(
    () =>
      computeDcfValuation({
        projection: projectionInput,
        waccInput: dcf.wacc,
        terminalMethod: method,
        perpetualGrowth: dcf.perpetualGrowth,
        exitMultiple: dcf.exitMultiple,
        bridge: dcf.bridge,
        tvDependenceThreshold: dcf.tvDependenceThreshold,
      }),
    [projectionInput, dcf.wacc, method, dcf.perpetualGrowth, dcf.exitMultiple, dcf.bridge, dcf.tvDependenceThreshold],
  );

  /* Sensitivity axes — all cells recalculate from the model formulas. */
  const waccAxis = useMemo(() => range(0.06, 0.12, 7), []);
  const growthAxis = useMemo(() => range(0.01, 0.04, 4), []);
  const multipleAxis = useMemo(() => range(6, 16, 6), []);

  const gridA: SensitivityMatrix = useMemo(
    () =>
      dcfEnterpriseValueSensitivity({
        projection: projectionInput,
        waccValues: waccAxis,
        growthValues: growthAxis,
        exitMultiple: dcf.exitMultiple,
      }),
    [projectionInput, waccAxis, growthAxis, dcf.exitMultiple],
  );
  const gridB: SensitivityMatrix = useMemo(
    () =>
      dcfSharePriceSensitivity({
        projection: projectionInput,
        waccValues: waccAxis,
        growthValues: growthAxis,
        exitMultiple: dcf.exitMultiple,
        bridge: dcf.bridge,
      }),
    [projectionInput, waccAxis, growthAxis, dcf.exitMultiple, dcf.bridge],
  );
  const gridC: SensitivityMatrix = useMemo(
    () =>
      dcfExitMultipleSensitivity({
        projection: projectionInput,
        waccValues: waccAxis,
        multiples: multipleAxis,
      }),
    [projectionInput, waccAxis, multipleAxis],
  );

  /* Chart data */
  const fcffData = result.projectionYears.map((y) => ({ name: y.label, fcff: y.fcff }));
  const pvData = result.discountRows.map((r) => ({ name: r.label, pv: r.presentValue }));
  const contributionData =
    result.enterpriseValue != null && result.enterpriseValue > 0
      ? [
          { name: 'Explicit forecast FCFF', value: result.pvExplicit },
          { name: 'Terminal value', value: result.pvTerminal },
        ]
      : [];

  const waccCurve = useMemo(() => {
    const xs = range(0.05, 0.14, 19);
    const ys = evCurveAtWacc(projectionInput, xs, dcf.perpetualGrowth, dcf.exitMultiple);
    return xs.map((w, i) => ({ wacc: +(w * 100).toFixed(1), ev: ys[i] }));
  }, [projectionInput, dcf.perpetualGrowth, dcf.exitMultiple]);

  const growthCurve = useMemo(() => {
    const xs = range(0, 0.06, 13);
    const ys = evCurveAtGrowth(projectionInput, result.wacc.wacc, xs, dcf.exitMultiple);
    return xs.map((g, i) => ({ growth: +(g * 100).toFixed(1), ev: ys[i] }));
  }, [projectionInput, result.wacc.wacc, dcf.exitMultiple]);

  /* Derived display values */
  const totalFcff = result.projectionYears.reduce((s, y) => s + y.fcff, 0);
  const tvContribPct = result.tvContribution != null ? result.tvContribution * 100 : null;
  const overThreshold = tvContribPct != null && tvContribPct > dcf.tvDependenceThreshold * 100;

  /* Actions */
  const loadDemoBase = () => {
    const fy25 = model.resolved['FY2025'];
    if (!fy25) return;
    const rev = fy25.derived.income.totalNetRevenue;
    dcf.setBaseRevenue(rev);
    dcf.setBaseRevenueSource(
      fy25.isDemo
        ? 'DEMO_DATASET — total net revenue FY2025 (DEMONSTRATION, synthetic; not a reported result)'
        : dataSource === 'SEC'
          ? 'SEC EDGAR XBRL — JPMorgan Chase FY2025 total net revenue (10-K, GAAP: reported net interest income + reported noninterest income)'
          : 'Imported observation — FY2025 total net revenue',
    );
    dcf.setSubjectName(
      fy25.isDemo
        ? 'JPMorgan Chase & Co. — illustrative FCFF base (educational only)'
        : 'JPMorgan Chase & Co. — FCFF base from sourced FY2025 revenue',
    );
  };

  const exportProjection = () => {
    const columns = [
      { key: 'line', label: 'Line' },
      { key: 'formula', label: 'Formula' },
      ...result.projectionYears.map((y, i) => ({ key: `y${i}`, label: y.label })),
    ];
    const rows = COMPONENT_ROWS.map((r) => {
      const row: Record<string, unknown> = { line: r.label, formula: r.formula };
      result.projectionYears.forEach((y, i) => {
        row[`y${i}`] = r.get(y);
      });
      return row;
    });
    exportGridCsv('dcf-projection.csv', columns, rows, [
      'JR TERMINAL — DCF FCFF projection (USD millions unless noted)',
      `Subject: ${dcf.subjectName} · base revenue ${dcf.baseRevenue} · all values derived from editable assumptions`,
      DISCLAIMER,
    ]);
  };

  const exportDiscount = () => {
    const columns = [
      { key: 'year', label: 'Financial year' },
      { key: 'fcff', label: 'Projected FCFF (USD m)' },
      { key: 't', label: 'Discount period (t)' },
      { key: 'wacc', label: 'WACC' },
      { key: 'df', label: 'Discount factor 1/(1+WACC)^t' },
      { key: 'pv', label: 'PV of FCFF (USD m)' },
    ];
    const rows = result.discountRows.map((r) => ({
      year: r.label,
      fcff: r.fcff,
      t: r.discountPeriod,
      wacc: r.wacc,
      df: r.discountFactor,
      pv: r.presentValue,
    }));
    exportGridCsv('dcf-discounting.csv', columns, rows, [
      'JR TERMINAL — DCF explicit-period discounting (USD millions)',
      `PV of explicit FCFF = ${result.pvExplicit}`,
      DISCLAIMER,
    ]);
  };

  const exportSummary = () => {
    const rows: Record<string, unknown>[] = [
      { line: 'Subject company', value: dcf.subjectName },
      { line: 'Base revenue (USD m)', value: dcf.baseRevenue },
      { line: 'Risk-free rate', value: dcf.wacc.riskFreeRate },
      { line: 'Levered beta', value: dcf.wacc.beta },
      { line: 'Equity risk premium', value: dcf.wacc.equityRiskPremium },
      { line: 'Cost of equity (CAPM)', value: result.wacc.costOfEquity },
      { line: 'Pre-tax cost of debt', value: dcf.wacc.preTaxCostOfDebt },
      { line: 'Tax rate', value: dcf.wacc.taxRate },
      { line: 'After-tax cost of debt', value: result.wacc.afterTaxCostOfDebt },
      { line: 'Market value of equity (USD m)', value: dcf.wacc.marketValueOfEquity },
      { line: 'Market value of debt (USD m)', value: dcf.wacc.marketValueOfDebt },
      { line: 'Equity weight', value: result.wacc.equityWeight },
      { line: 'Debt weight', value: result.wacc.debtWeight },
      { line: 'WACC', value: result.wacc.wacc },
      { line: 'Terminal method', value: method === 'GORDON' ? 'Gordon growth perpetuity' : 'Exit EBITDA multiple' },
      { line: 'Perpetual growth rate', value: dcf.perpetualGrowth },
      { line: 'Exit EBITDA multiple', value: dcf.exitMultiple },
      { line: 'Total projected FCFF Y1–Y5 (USD m)', value: totalFcff },
      { line: 'PV of explicit FCFF (USD m)', value: result.pvExplicit },
      { line: 'Terminal value (USD m)', value: result.terminal.value },
      { line: 'Terminal discount factor', value: result.terminalDiscountFactor },
      { line: 'PV of terminal value (USD m)', value: result.pvTerminal },
      { line: 'Enterprise value (USD m)', value: result.enterpriseValue },
      { line: 'Equity value (USD m)', value: result.equityValue },
      { line: 'Diluted shares (m)', value: dcf.bridge.dilutedShares },
      { line: 'Implied share price (USD)', value: result.impliedSharePrice },
      { line: 'Terminal value contribution', value: result.tvContribution },
      { line: 'Explicit forecast contribution', value: result.explicitContribution },
    ];
    exportGridCsv('dcf-valuation-summary.csv', [{ key: 'line', label: 'Line' }, { key: 'value', label: 'Value' }], rows, [
      'JR TERMINAL — DCF valuation summary (decimals = ratios; USD m for money lines)',
      `Generated ${new Date().toISOString()} · subject: ${dcf.subjectName}`,
      DISCLAIMER,
    ]);
  };

  const resetAll = () => {
    if (window.confirm('Reset all DCF assumptions, WACC inputs, bridge and sources to defaults?')) {
      dcf.resetDcf();
      setMethod('GORDON');
    }
  };

  const setYear = (index: number, key: keyof DcfYearAssumptions, v: number) => dcf.setYearAssumption(index, key, v);

  /* ---------------------------------------------------------------- */

  return (
    <div className="flex flex-col gap-3 p-4 pb-10">
      <PageHeader
        index="07B"
        title="DCF Valuation — Supplementary"
        subtitle="Conventional FCFF / WACC discounted cash flow for non-financial companies. Educational module — JPMorgan is a bank and is valued with DDM / residual income / relative methods on the Valuation page."
        actions={
          <>
            <button className="btn" onClick={exportSummary} title="Export the full valuation summary as CSV">
              <Download size={11} /> Summary CSV
            </button>
            <button className="btn" onClick={resetAll}>
              <RotateCcw size={11} /> Reset DCF
            </button>
          </>
        }
      />

      {/* Bank treatment banner */}
      <div className="border border-terminal-orange/60 bg-terminal-orange/[0.04] p-3 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="label-xs text-terminal-orange mb-1">Supplementary module — conventional DCF does not value banks</div>
          <p className="text-[11.5px] text-terminal-muted leading-relaxed">
            JPMorgan Chase &amp; Co. is a bank: <strong className="text-terminal-text">deposits are operating funding, not financing debt</strong>,
            working capital and net debt are not economically meaningful, and regulatory capital (CET1/RWA), allowance for credit losses and
            NII reporting bases (GAAP vs FTE) have no place in an industrial FCFF model. Nothing from the bank modules is pushed into this
            engine. Outputs below are estimates for a <em>generic non-financial subject company</em> and{' '}
            <strong className="text-terminal-orange">must not be read as JPMorgan&apos;s intrinsic value</strong>.
          </p>
        </div>
        <Link to="/valuation" className="btn shrink-0 no-print">
          Bank valuation (DDM / RI / relative) →
        </Link>
      </div>

      {/* Validation messages */}
      {result.errors.length > 0 && (
        <div className="border border-terminal-neg/70 bg-terminal-neg/[0.06] p-3">
          <div className="flex items-center gap-2 text-terminal-neg text-[11px] uppercase tracking-wider mb-1">
            <AlertTriangle size={12} /> Model validation — fix to compute the valuation
          </div>
          <ul className="text-[11px] text-terminal-neg space-y-0.5">
            {result.errors.map((e, i) => (
              <li key={i}>· {e}</li>
            ))}
          </ul>
        </div>
      )}
      {result.warnings.length > 0 && (
        <div className="border border-terminal-orange/70 bg-terminal-orange/[0.05] p-3">
          <div className="flex items-center gap-2 text-terminal-orange text-[11px] uppercase tracking-wider mb-1">
            <AlertTriangle size={12} /> Valuation warnings
          </div>
          <ul className="text-[11px] text-terminal-muted space-y-0.5">
            {result.warnings.map((w, i) => (
              <li key={i}>· {w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ---------------- DCF dashboard ---------------- */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        <StatTile
          label="WACC"
          value={f.pct(result.wacc.wacc, { pctDecimals: 2 })}
          definition="Weighted average cost of capital = E/(D+E) × cost of equity + D/(D+E) × after-tax cost of debt. Used to discount FCFF and the terminal value."
          note={`Ke ${f.pct(result.wacc.costOfEquity)} · wd ${f.pct(result.wacc.debtWeight)}`}
          tone={result.wacc.errors.length ? 'neg' : 'default'}
        />
        <StatTile
          label="Perpetual growth"
          value={method === 'GORDON' ? f.pct(dcf.perpetualGrowth, { pctDecimals: 2 }) : f.mult(dcf.exitMultiple)}
          definition={
            method === 'GORDON'
              ? 'Long-run growth rate of FCFF beyond the explicit forecast. WACC must exceed this rate.'
              : 'Exit EBITDA multiple applied to final-year EBITDA to estimate terminal value.'
          }
          note={method === 'GORDON' ? 'Gordon growth method' : 'Exit multiple method'}
        />
        <StatTile
          label="Total projected FCFF"
          value={f.num(totalFcff)}
          definition="Sum of free cash flow to the firm across the five-year explicit forecast, undiscounted."
          note="Σ Y1–Y5 · USD m"
        />
        <StatTile
          label="PV of projected FCFF"
          value={f.num(result.pvExplicit)}
          definition="Present value of the explicit-period cash flows: Σ FCFF(t) / (1 + WACC)^t."
          note={`@ WACC ${f.pct(result.wacc.wacc, { pctDecimals: 2 })}`}
        />
        <StatTile
          label="Terminal value"
          value={result.terminal.valid ? f.num(result.terminal.value) : '—'}
          definition="Value at the end of Y5: Gordon = FCFF₅ × (1+g)/(WACC−g); exit multiple = EBITDA₅ × multiple."
          note={method === 'GORDON' ? 'End of Y5 · Gordon' : 'End of Y5 · Exit multiple'}
          tone={result.terminal.valid ? 'default' : 'neg'}
        />
        <StatTile
          label="PV of terminal value"
          value={result.terminal.valid ? f.num(result.pvTerminal) : '—'}
          definition="Terminal value discounted back to today: TV × 1/(1+WACC)^5."
          note={`DF ${result.terminalDiscountFactor.toFixed(3)}`}
        />
        <StatTile
          label="Enterprise value"
          value={result.enterpriseValue != null ? f.num(result.enterpriseValue) : '—'}
          definition="Enterprise value = PV of explicit forecast FCFF + PV of terminal value."
          note="USD m · intrinsic estimate"
          tone={result.enterpriseValue != null ? 'default' : 'neg'}
        />
        <StatTile
          label="Equity value"
          value={result.equityValue != null ? f.num(result.equityValue) : '—'}
          definition="Equity value = enterprise value − market value of debt − preferred − non-controlling interests + cash & non-operating investments."
          note="USD m · after bridge"
        />
        <StatTile
          label="Implied share price"
          value={result.impliedSharePrice != null ? f.usd(result.impliedSharePrice) : '—'}
          definition="Equity value divided by diluted shares outstanding. An intrinsic estimate, not a price target or market quote."
          note={`${f.num(dcf.bridge.dilutedShares)} m diluted shares`}
          tone={result.impliedSharePrice != null ? 'pos' : 'neg'}
        />
        <StatTile
          label="TV contribution"
          value={tvContribPct != null ? `${tvContribPct.toFixed(1)}%` : '—'}
          definition="Share of enterprise value coming from the terminal value: PV of TV ÷ enterprise value. Computed from the underlying assumptions — never forced."
          note={`threshold ${(dcf.tvDependenceThreshold * 100).toFixed(0)}%`}
          tone={overThreshold ? 'warn' : 'default'}
        />
      </div>

      {/* ---------------- Valuation bridge ---------------- */}
      <Panel
        title="Valuation bridge · explicit forecast vs terminal value"
        description="Every step is a live model figure: discounted forecast cash flows, the discounted terminal value, the enterprise-to-equity capital bridge, and the resulting implied share price."
        meta={`WACC ${f.pct(result.wacc.wacc)}`}
        accent
      >
        <ValuationBridge
          input={{
            pvExplicit: result.pvExplicit,
            pvTerminal: result.pvTerminal,
            enterpriseValue: result.enterpriseValue,
            equityValue: result.equityValue,
            impliedSharePrice: result.impliedSharePrice,
            tvContributionPct: tvContribPct,
            dilutedShares: dcf.bridge.dilutedShares,
            wacc: result.wacc.wacc,
          }}
          formatNum={f.num}
          formatPct={f.pct}
          formatUsd={f.usd}
        />
      </Panel>

      {/* ---------------- Charts ---------------- */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <ChartCard
          title="1 · Projected FCFF over the forecast period"
          description="Free cash flow to the firm per forecast year, derived from the projection assumptions: NOPAT + D&A − capex − ΔNWC."
          footer="Formula-driven — edit the projection assumptions below to move these bars."
        >
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={fcffData}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="name" {...AXIS_PROPS} />
              <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v: number) => f.num(v)} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(v: number) => [f.num(v), 'FCFF (USD m)']} />
              <Bar dataKey="fcff" name="FCFF" fill={CHART_COLORS.orange} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="2 · Present value of FCFF by year"
          description="Each year’s FCFF discounted at the WACC: PV = FCFF × 1/(1+WACC)^t. Later years shrink faster as t grows."
          footer={`Total PV of explicit FCFF: ${f.num(result.pvExplicit)} USD m`}
        >
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={pvData}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="name" {...AXIS_PROPS} />
              <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v: number) => f.num(v)} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(v: number) => [f.num(v), 'PV (USD m)']} />
              <Bar dataKey="pv" name="PV of FCFF" fill={CHART_COLORS.blue} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="3 · Enterprise value contribution"
          description="How much of enterprise value comes from the explicit forecast versus the terminal value — calculated from the model, never forced."
          footer={
            tvContribPct != null
              ? `Terminal value ${tvContribPct.toFixed(1)}% · explicit forecast ${(100 - tvContribPct).toFixed(1)}%`
              : 'Not computable while the valuation is invalid.'
          }
        >
          {contributionData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={contributionData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  <Cell fill={CHART_COLORS.blue} />
                  <Cell fill={CHART_COLORS.orange} />
                </Pie>
                <RTooltip {...TOOLTIP_PROPS} formatter={(v: number) => [f.num(v), 'USD m']} />
                <Legend {...LEGEND_PROPS} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center">
              <EmptyState title="No contribution split" message="Fix the model validation errors to compute enterprise value." />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="4 · WACC vs implied enterprise value"
          description="Enterprise value recalculated across a WACC range at the current perpetual growth rate — the discount-rate half of the sensitivity story."
          footer={`Current WACC ${f.pct(result.wacc.wacc, { pctDecimals: 2 })} · growth ${f.pct(dcf.perpetualGrowth, { pctDecimals: 2 })}`}
        >
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={waccCurve}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="wacc" type="number" domain={['dataMin', 'dataMax']} {...AXIS_PROPS} tickFormatter={(v: number) => `${v}%`} />
              <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v: number) => f.num(v)} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(v: number) => [f.num(v), 'Enterprise value (USD m)']} labelFormatter={(l) => `WACC ${l}%`} />
              <Line type="monotone" dataKey="ev" name="Enterprise value" stroke={CHART_COLORS.orange} strokeWidth={1.5} dot={false} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="5 · Perpetual growth vs implied enterprise value"
          description="Enterprise value recalculated across a perpetual-growth range at the current WACC. Cells (and points) where WACC ≤ g are undefined."
          footer="Gordon growth method — the curve stops where growth reaches the WACC."
          className="xl:col-span-2"
        >
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={growthCurve}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="growth" type="number" domain={['dataMin', 'dataMax']} {...AXIS_PROPS} tickFormatter={(v: number) => `${v}%`} />
              <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v: number) => f.num(v)} />
              <RTooltip {...TOOLTIP_PROPS} formatter={(v: number) => [f.num(v), 'Enterprise value (USD m)']} labelFormatter={(l) => `Growth ${l}%`} />
              <Line type="monotone" dataKey="ev" name="Enterprise value" stroke={CHART_COLORS.green} strokeWidth={1.5} dot={false} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* ---------------- 01 Subject & base inputs ---------------- */}
      <Panel
        title="01 · Subject & base inputs"
        description="The base-year revenue and NWC ratio anchor the projection. Every forecast year is derived from these figures — nothing downstream is entered manually."
        actions={<ClassificationBadge classification={dcf.baseRevenueSource.startsWith('DEMO') ? 'DEMONSTRATION' : 'USER_ENTERED'} small />}
        meta="USD millions"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="label-xs">Subject company</label>
            <input
              className="input w-full"
              value={dcf.subjectName}
              onChange={(e) => dcf.setSubjectName(e.target.value)}
              aria-label="Subject company name"
            />
            <label className="label-xs mt-2">Base-year revenue (USD m)</label>
            <CellInput value={dcf.baseRevenue} onCommit={dcf.setBaseRevenue} min={0.0001} max={1e9} ariaLabel="Base-year revenue in USD millions" />
            <label className="label-xs mt-2">Base-year NWC % of revenue</label>
            <CellInput value={dcf.baseNwcPct} onCommit={dcf.setBaseNwcPct} percent min={-100} max={100} ariaLabel="Base-year NWC as percent of revenue" />
            <label className="label-xs mt-2">Source / reference</label>
            <input
              className="input w-full"
              placeholder="e.g. 10-K FY20XX, consolidated statements, p. XX"
              value={dcf.baseRevenueSource}
              onChange={(e) => dcf.setBaseRevenueSource(e.target.value)}
              aria-label="Base revenue source reference"
            />
            <button
              className="btn mt-2 self-start"
              onClick={loadDemoBase}
              title={
                dataSource === 'SEC'
                  ? "Load JPMorgan's FY2025 total net revenue from SEC filing data as the DCF base"
                  : "Load the synthetic demonstration dataset's FY2025 total net revenue as an illustrative base"
              }
            >
              <FlaskConical size={11} />{' '}
              {dataSource === 'SEC' ? 'Load JPM FY2025 revenue (SEC filings)' : 'Load JPM demo FY2025 revenue'}
            </button>
            {dcf.baseRevenueSource.startsWith('DEMO') && (
              <p className="text-[10px] text-terminal-orange mt-1">
                Loaded base is synthetic DEMO data — replace with a sourced figure before relying on any output.
              </p>
            )}
          </div>

          <div className="text-[11.5px] text-terminal-muted leading-relaxed flex flex-col gap-2">
            <div className="label-xs">How the model links</div>
            <p>
              <span className="text-terminal-text">Revenue(t)</span> = Revenue(t−1) × (1 + growth) — compounding from the base figure above.
            </p>
            <p>
              <span className="text-terminal-text">FCFF</span> = EBIT × (1 − tax rate) + D&amp;A − capex − change in NWC. Every component is
              shown separately in section 03.
            </p>
            <p>
              <span className="text-terminal-text">WACC</span> (section 04) discounts the FCFF stream (section 05); the terminal value
              (section 06) is discounted at <span className="num">1/(1+WACC)^5</span>.
            </p>
            <p>
              <span className="text-terminal-text">Enterprise value</span> flows through the equity bridge (section 07) to an implied share
              price; section 08 reports how much of the answer sits beyond the forecast horizon.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <ClassificationBadge classification="USER_ENTERED" small />
              <span className="text-[10px] text-terminal-dim">base inputs &amp; assumptions</span>
              <ClassificationBadge classification="MODEL_CALCULATED" small />
              <span className="text-[10px] text-terminal-dim">every derived figure on this page</span>
            </div>
          </div>
        </div>
      </Panel>

      {/* ---------------- 02 Projection assumptions ---------------- */}
      <Panel
        title="02 · Projection assumptions — editable per year"
        description="Six drivers per forecast year. All downstream tables, charts, terminal value and sensitivity grids recalculate immediately on edit."
        actions={
          <button className="btn" onClick={() => { if (window.confirm('Reset the five projection years to defaults?')) dcf.resetYears(); }}>
            <RotateCcw size={11} /> Reset years
          </button>
        }
        meta="percent inputs — type 4.5 for 4.5%"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[560px]">
            <thead>
              <tr>
                <th className="th text-left">Assumption</th>
                {DCF_YEAR_LABELS.map((l) => (
                  <th key={l} className="th text-center num w-24">{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ASSUMPTION_ROWS.map((row) => (
                <tr key={row.key} className="hover:bg-terminal-hover">
                  <td className="td text-left">
                    <span className="flex items-center gap-1">
                      <span className="text-terminal-blue" title="Editable user assumption">•</span>
                      {row.label}
                      <span className="text-terminal-dim text-[9px]" title={row.definition}>?</span>
                    </span>
                  </td>
                  {dcf.years.map((y, i) => (
                    <td key={i} className="td p-0.5">
                      <CellInput
                        value={y[row.key]}
                        onCommit={(v) => setYear(i, row.key, v)}
                        percent
                        min={row.min}
                        max={row.max}
                        ariaLabel={`${row.label} — ${DCF_YEAR_LABELS[i]}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-terminal-dim mt-2">
          Classification: user-entered assumptions. The base-year NWC ratio (section 01) determines year-1 ΔNWC. Escape reverts a cell.
        </p>
      </Panel>

      {/* ---------------- 03 Projected FCFF components ---------------- */}
      <Panel
        title="03 · Projected FCFF — every component"
        description="FCFF = EBIT × (1 − tax rate) + D&A − capex − ΔNWC. Each line is computed from the assumptions above."
        actions={
          <button className="btn" onClick={exportProjection}>
            <Download size={11} /> CSV
          </button>
        }
        meta="USD millions"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[640px]">
            <thead>
              <tr>
                <th className="th text-left">Line</th>
                <th className="th text-left w-[38%]">Formula</th>
                {result.projectionYears.map((y) => (
                  <th key={y.label} className="th text-right num">{y.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPONENT_ROWS.map((r) => (
                <tr key={r.label} className={`hover:bg-terminal-hover ${r.total ? 'border-t border-terminal-border bg-terminal-bg2' : ''}`}>
                  <td className={`td text-left ${r.total ? 'text-terminal-orange font-semibold' : ''}`}>
                    <span className="flex items-center gap-1">
                      <span className="text-terminal-dim" title="Model-calculated">ƒ</span>
                      {r.label}
                    </span>
                  </td>
                  <td className="td text-left text-[10px] text-terminal-dim">{r.formula}</td>
                  {result.projectionYears.map((y) => (
                    <td key={y.label} className={`td text-right num ${r.total ? 'text-terminal-orange font-semibold' : ''}`}>
                      {r.fmt === 'pct' ? f.pct(r.get(y)) : f.num(r.get(y))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {result.projectionYears.length === 0 && (
          <EmptyState title="Projection unavailable" message="Fix the validation errors above (base revenue / year count) to project FCFF." />
        )}
        <p className="text-[10px] text-terminal-dim mt-2">
          Classification: MODEL_CALCULATED — derived from user-entered assumptions via engine/dcf.ts (projectFcff).
        </p>
      </Panel>

      {/* ---------------- 04 WACC ---------------- */}
      <Panel
        title="04 · WACC — CAPM cost of equity & capital structure"
        description="Cost of equity = risk-free rate + beta × equity risk premium. After-tax cost of debt = pre-tax cost × (1 − tax rate). WACC = equity weight × Ke + debt weight × after-tax Kd."
        meta={result.wacc.errors.length ? 'INVALID INPUTS' : `WACC ${f.pct(result.wacc.wacc, { pctDecimals: 2 })}`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <div className="label-xs mb-1">Editable inputs</div>
            <AssumptionInput label="Risk-free rate" value={dcf.wacc.riskFreeRate} onChange={(v) => dcf.setWaccParam('riskFreeRate', v)} percent definition="CAPM input: yield on a long-duration default-free benchmark (e.g. 10-year government bond). Source it and record the reference below." min={0} max={25} />
            <AssumptionInput label="Levered beta" value={dcf.wacc.beta} onChange={(v) => dcf.setWaccParam('beta', v)} definition="Equity volatility relative to the market (β of the levered equity). Higher beta raises the cost of equity linearly." min={0} max={10} step={0.01} />
            <AssumptionInput label="Equity risk premium" value={dcf.wacc.equityRiskPremium} onChange={(v) => dcf.setWaccParam('equityRiskPremium', v)} percent definition="Expected equity return above the risk-free rate. CAPM: Ke = rf + β × ERP." min={0} max={50} />
            <AssumptionInput label="Pre-tax cost of debt" value={dcf.wacc.preTaxCostOfDebt} onChange={(v) => dcf.setWaccParam('preTaxCostOfDebt', v)} percent definition="Yield the company pays on new debt, before the interest tax shield." min={0} max={50} />
            <AssumptionInput label="Tax rate (WACC)" value={dcf.wacc.taxRate} onChange={(v) => dcf.setWaccParam('taxRate', v)} percent definition="Marginal/effective tax rate used for the debt tax shield: after-tax Kd = kd × (1 − t)." min={0} max={100} />
            <AssumptionInput label="Market value of equity (USD m)" value={dcf.wacc.marketValueOfEquity} onChange={(v) => dcf.setWaccParam('marketValueOfEquity', v)} unit="m" definition="Equity market capitalisation used for the capital weights (price × shares). Editable user assumption." min={0} max={1e9} step={1000} />
            <AssumptionInput label="Market value of debt (USD m)" value={dcf.wacc.marketValueOfDebt} onChange={(v) => { dcf.setWaccParam('marketValueOfDebt', v); dcf.setBridgeParam('marketValueOfDebt', v); }} unit="m" definition="Market value of interest-bearing debt — used both in the WACC weights and in the equity bridge (kept identical to avoid double counting)." min={0} max={1e9} step={100} />
          </div>

          <div>
            <div className="label-xs mb-1">Calculated</div>
            <table className="w-full border-collapse">
              <tbody>
                {[
                  { l: 'Cost of equity (CAPM)', v: f.pct(result.wacc.costOfEquity, { pctDecimals: 2 }), fx: `rf ${f.pct(dcf.wacc.riskFreeRate)} + β ${dcf.wacc.beta.toFixed(2)} × ERP ${f.pct(dcf.wacc.equityRiskPremium)}` },
                  { l: 'After-tax cost of debt', v: f.pct(result.wacc.afterTaxCostOfDebt, { pctDecimals: 2 }), fx: `kd ${f.pct(dcf.wacc.preTaxCostOfDebt)} × (1 − t ${f.pct(dcf.wacc.taxRate)})` },
                  { l: 'Market value of equity', v: f.num(dcf.wacc.marketValueOfEquity), fx: 'USD m · user input' },
                  { l: 'Market value of debt', v: f.num(dcf.wacc.marketValueOfDebt), fx: 'USD m · user input' },
                  { l: 'Total capital', v: f.num(result.wacc.totalCapital), fx: 'E + D' },
                  { l: 'Equity weight', v: f.pct(result.wacc.equityWeight, { pctDecimals: 2 }), fx: 'E / (D + E)' },
                  { l: 'Debt weight', v: f.pct(result.wacc.debtWeight, { pctDecimals: 2 }), fx: 'D / (D + E)' },
                ].map((r) => (
                  <tr key={r.l} className="hover:bg-terminal-hover">
                    <td className="td text-left text-terminal-muted">{r.l}</td>
                    <td className="td text-right num">{r.v}</td>
                    <td className="td text-left text-[10px] text-terminal-dim pl-3">{r.fx}</td>
                  </tr>
                ))}
                <tr className="bg-terminal-bg2 border-t border-terminal-border">
                  <td className="td text-left text-terminal-orange font-semibold">WACC</td>
                  <td className={`td text-right num text-[14px] ${result.wacc.errors.length ? 'text-terminal-neg' : 'text-terminal-orange'}`}>
                    {result.wacc.errors.length ? '—' : f.pct(result.wacc.wacc, { pctDecimals: 2 })}
                  </td>
                  <td className="td text-left text-[10px] text-terminal-dim pl-3">we × Ke + wd × after-tax Kd</td>
                </tr>
              </tbody>
            </table>
            {result.wacc.errors.length > 0 && (
              <ul className="text-[11px] text-terminal-neg mt-2 space-y-0.5">
                {result.wacc.errors.map((e, i) => (
                  <li key={i}>· {e}</li>
                ))}
              </ul>
            )}
            <label className="label-xs mt-3 block">Source / reference (WACC inputs)</label>
            <input
              className="input w-full"
              placeholder="e.g. risk-free: 10Y UST yield on {date}; beta: 5Y weekly vs S&P 500"
              value={dcf.sources.wacc}
              onChange={(e) => dcf.setSource('wacc', e.target.value)}
              aria-label="WACC source reference"
            />
          </div>
        </div>
      </Panel>

      {/* ---------------- 05 Discounting ---------------- */}
      <Panel
        title="05 · Discounting the explicit forecast"
        description="Discount factor = 1/(1 + WACC)^t. Present value of FCFF = projected FCFF × discount factor. The total is the first half of enterprise value."
        actions={
          <button className="btn" onClick={exportDiscount}>
            <Download size={11} /> CSV
          </button>
        }
        meta={`Σ PV = ${f.num(result.pvExplicit)} USD m`}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[560px]">
            <thead>
              <tr>
                <th className="th text-left">Financial year</th>
                <th className="th text-right">Projected FCFF</th>
                <th className="th text-right">Discount period (t)</th>
                <th className="th text-right">WACC</th>
                <th className="th text-right">Discount factor</th>
                <th className="th text-right">PV of FCFF</th>
              </tr>
            </thead>
            <tbody>
              {result.discountRows.map((r) => (
                <tr key={r.label} className="hover:bg-terminal-hover">
                  <td className="td text-left num">{r.label}</td>
                  <td className="td text-right num">{f.num(r.fcff)}</td>
                  <td className="td text-right num text-terminal-muted">{r.discountPeriod}</td>
                  <td className="td text-right num text-terminal-muted">{f.pct(r.wacc, { pctDecimals: 2 })}</td>
                  <td className="td text-right num text-terminal-blue">{r.discountFactor.toFixed(4)}</td>
                  <td className="td text-right num">{f.num(r.presentValue)}</td>
                </tr>
              ))}
              <tr className="bg-terminal-bg2 border-t border-terminal-border">
                <td className="td text-left text-terminal-orange font-semibold" colSpan={5}>
                  Total present value of explicit-period FCFF
                </td>
                <td className="td text-right num text-terminal-orange font-semibold">{f.num(result.pvExplicit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[10px] text-terminal-dim mt-2">
          Mid-year convention not applied (year-end discounting, t = 1…5). Classification: MODEL_CALCULATED.
        </p>
      </Panel>

      {/* ---------------- 06 Terminal value ---------------- */}
      <Panel
        title="06 · Terminal value"
        description="Gordon growth: TV = FCFF₅ × (1 + g) / (WACC − g), requiring WACC > g. Exit multiple: TV = EBITDA₅ × multiple. The methods are alternatives — never combined."
        meta={method === 'GORDON' ? 'Gordon growth perpetuity' : 'Exit EBITDA multiple'}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <div className="label-xs mb-1">Method (selectable — not combined)</div>
            <div className="flex gap-2 mb-3">
              <button className={`btn ${method === 'GORDON' ? 'btn-active' : ''}`} onClick={() => { setMethod('GORDON'); dcf.setTerminalMethod('GORDON'); }}>
                Gordon growth
              </button>
              <button className={`btn ${method === 'EXIT_MULTIPLE' ? 'btn-active' : ''}`} onClick={() => { setMethod('EXIT_MULTIPLE'); dcf.setTerminalMethod('EXIT_MULTIPLE'); }}>
                Exit multiple
              </button>
            </div>

            {method === 'GORDON' ? (
              <AssumptionInput
                label="Perpetual growth rate (g)"
                value={dcf.perpetualGrowth}
                onChange={(v) => dcf.setTerminalParam('perpetualGrowth', v)}
                percent
                definition="Long-run nominal growth of FCFF forever. Conventionally at or below long-run GDP/inflation. WACC must be strictly greater than g."
                min={-5}
                max={20}
              />
            ) : (
              <AssumptionInput
                label="Exit EBITDA multiple"
                value={dcf.exitMultiple}
                onChange={(v) => dcf.setTerminalParam('exitMultiple', v)}
                unit="x"
                definition="Multiple of final-year EBITDA assumed on exit. Benchmark against trading/transaction comparables for the subject industry."
                min={0.1}
                max={100}
                step={0.5}
              />
            )}

            {method === 'GORDON' && result.wacc.wacc <= dcf.perpetualGrowth && (
              <div className="border border-terminal-neg/70 bg-terminal-neg/[0.06] p-2 mt-2 text-[11px] text-terminal-neg">
                <strong>Validation:</strong> WACC ({f.pct(result.wacc.wacc, { pctDecimals: 2 })}) must be greater than the perpetual growth rate (
                {f.pct(dcf.perpetualGrowth, { pctDecimals: 2 })}). The Gordon model is undefined when WACC ≤ g — lower g or revise the WACC inputs.
              </div>
            )}

            <label className="label-xs mt-3 block">Source / reference (terminal assumptions)</label>
            <input
              className="input w-full"
              placeholder="e.g. exit multiple: median of {peer set} trading comps, as of {date}"
              value={dcf.sources.terminal}
              onChange={(e) => dcf.setSource('terminal', e.target.value)}
              aria-label="Terminal value source reference"
            />
          </div>

          <table className="w-full border-collapse self-start">
            <tbody>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">Final forecast year ({DCF_YEAR_LABELS[result.projectionYears.length - 1] ?? 'Y5'})</td>
                <td className="td text-right num">
                  {method === 'GORDON' ? `FCFF ${f.num(result.projectionYears[result.projectionYears.length - 1]?.fcff)}` : `EBITDA ${f.num(result.projectionYears[result.projectionYears.length - 1]?.ebitda)}`}
                </td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">
                  {method === 'GORDON' ? 'Terminal value = FCFF₅ × (1 + g) / (WACC − g)' : 'Terminal value = EBITDA₅ × exit multiple'}
                </td>
                <td className="td text-right num">{result.terminal.valid ? f.num(result.terminal.value) : '—'}</td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">Discount factor = 1/(1 + WACC)^5</td>
                <td className="td text-right num text-terminal-blue">{result.terminal.valid ? result.terminalDiscountFactor.toFixed(4) : '—'}</td>
              </tr>
              <tr className="bg-terminal-bg2 border-t border-terminal-border">
                <td className="td text-left text-terminal-orange font-semibold">Present value of terminal value</td>
                <td className={`td text-right num text-[14px] ${result.terminal.valid ? 'text-terminal-orange' : 'text-terminal-neg'}`}>
                  {result.terminal.valid ? f.num(result.pvTerminal) : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        {result.terminal.errors.length > 0 && (
          <ul className="text-[11px] text-terminal-neg mt-2 space-y-0.5">
            {result.terminal.errors.map((e, i) => (
              <li key={i}>· {e}</li>
            ))}
          </ul>
        )}
      </Panel>

      {/* ---------------- 07 Valuation bridge ---------------- */}
      <Panel
        title="07 · Enterprise value → equity value → implied share price"
        description="Equity value = EV − market value of debt − preferred equity − non-controlling interests + cash & non-operating investments. Debt here is the same figure used in the WACC weights — no double counting."
        meta="USD millions except per-share"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <table className="w-full border-collapse self-start">
            <tbody>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left">Enterprise value</td>
                <td className="td text-right num text-terminal-orange">{result.enterpriseValue != null ? f.num(result.enterpriseValue) : '—'}</td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">PV explicit + PV terminal</td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">− Market value of debt</td>
                <td className="td p-1 w-32">
                  <CellInput value={dcf.bridge.marketValueOfDebt} onCommit={(v) => { dcf.setBridgeParam('marketValueOfDebt', v); dcf.setWaccParam('marketValueOfDebt', v); }} min={0} max={1e9} ariaLabel="Market value of debt" />
                </td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">same figure as WACC weights</td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">− Preferred equity</td>
                <td className="td p-1 w-32">
                  <CellInput value={dcf.bridge.preferredEquity} onCommit={(v) => dcf.setBridgeParam('preferredEquity', v)} min={0} max={1e9} ariaLabel="Preferred equity" />
                </td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">claims ranking above common</td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">− Non-controlling interests</td>
                <td className="td p-1 w-32">
                  <CellInput value={dcf.bridge.nonControllingInterests} onCommit={(v) => dcf.setBridgeParam('nonControllingInterests', v)} min={0} max={1e9} ariaLabel="Non-controlling interests" />
                </td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">third-party subsidiary claims</td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">+ Cash &amp; non-operating investments</td>
                <td className="td p-1 w-32">
                  <CellInput value={dcf.bridge.cashAndNonOperating} onCommit={(v) => dcf.setBridgeParam('cashAndNonOperating', v)} min={0} max={1e9} ariaLabel="Cash and non-operating investments" />
                </td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">excess cash added back once</td>
              </tr>
              <tr className="bg-terminal-bg2 border-t border-terminal-border">
                <td className="td text-left text-terminal-orange font-semibold">Equity value</td>
                <td className="td text-right num text-terminal-orange">{result.equityValue != null ? f.num(result.equityValue) : '—'}</td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">USD m</td>
              </tr>
              <tr className="hover:bg-terminal-hover">
                <td className="td text-left text-terminal-muted">÷ Diluted shares outstanding (m)</td>
                <td className="td p-1 w-32">
                  <CellInput value={dcf.bridge.dilutedShares} onCommit={(v) => dcf.setBridgeParam('dilutedShares', v)} min={0.0001} max={1e9} ariaLabel="Diluted shares outstanding in millions" />
                </td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">treasury-stock method basis</td>
              </tr>
              <tr className="bg-terminal-bg2 border-t border-terminal-border">
                <td className="td text-left text-terminal-pos font-semibold">Implied share price</td>
                <td className={`td text-right num text-[15px] ${result.impliedSharePrice != null ? 'text-terminal-pos' : 'text-terminal-neg'}`}>
                  {result.impliedSharePrice != null ? f.usd(result.impliedSharePrice) : '—'}
                </td>
                <td className="td text-left text-[10px] text-terminal-dim pl-3">intrinsic estimate, not a price target</td>
              </tr>
            </tbody>
          </table>

          <div className="flex flex-col gap-2">
            <div className="label-xs">Bridge integrity</div>
            <p className="text-[11.5px] text-terminal-muted leading-relaxed">
              Market value of debt appears exactly once in the chain: as a weight in the WACC (section 04) and as a deduction in the bridge —
              the two inputs are linked, so editing one edits both. Cash is added back only as the non-operating balance you enter; do not also
              treat it as a reduction of debt. Preferred equity and NCI are deducted because FCFF is a claim on <em>all</em> capital providers
              while the price belongs to common shareholders.
            </p>
            <label className="label-xs">Source / reference (bridge inputs)</label>
            <input
              className="input w-full"
              placeholder="e.g. balance sheet FY20XX: debt p. XX, cash p. XX; share count from cover page"
              value={dcf.sources.bridge}
              onChange={(e) => dcf.setSource('bridge', e.target.value)}
              aria-label="Bridge source reference"
            />
            {result.impliedSharePrice != null && (
              <div className="border border-terminal-border p-2 mt-1">
                <div className="label-xs mb-1">Quick read</div>
                <p className="text-[11px] text-terminal-muted num">
                  EV {f.num(result.enterpriseValue)} − net claims {f.num(dcf.bridge.marketValueOfDebt + dcf.bridge.preferredEquity + dcf.bridge.nonControllingInterests - dcf.bridge.cashAndNonOperating)} = equity{' '}
                  {f.num(result.equityValue)} ÷ {f.num(dcf.bridge.dilutedShares)} m shares = {f.usd(result.impliedSharePrice)} / share.
                </p>
              </div>
            )}
          </div>
        </div>
      </Panel>

      {/* ---------------- 08 TV contribution ---------------- */}
      <Panel
        title="08 · Terminal value contribution & dependence"
        description="TV contribution = PV of terminal value ÷ enterprise value. Explicit contribution = PV of explicit FCFF ÷ enterprise value. Both are computed from the model — the split is never forced."
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="flex flex-col gap-2">
            <div className={`border p-2 ${overThreshold ? 'border-terminal-neg/70' : 'border-terminal-border'}`}>
              <div className="label-xs">Terminal value contribution</div>
              <div className={`num text-[22px] ${overThreshold ? 'text-terminal-neg' : 'text-terminal-orange'}`}>
                {tvContribPct != null ? `${tvContribPct.toFixed(1)}%` : '—'}
              </div>
              <div className="text-[10px] text-terminal-dim num">PV TV {f.num(result.pvTerminal)} ÷ EV {f.num(result.enterpriseValue)}</div>
            </div>
            <div className="border border-terminal-border p-2">
              <div className="label-xs">Explicit forecast contribution</div>
              <div className="num text-[22px] text-terminal-blue">
                {result.explicitContribution != null ? `${(result.explicitContribution * 100).toFixed(1)}%` : '—'}
              </div>
              <div className="text-[10px] text-terminal-dim num">PV FCFF {f.num(result.pvExplicit)} ÷ EV {f.num(result.enterpriseValue)}</div>
            </div>
            <AssumptionInput
              label="Dependence warning threshold"
              value={dcf.tvDependenceThreshold}
              onChange={(v) => dcf.setTerminalParam('tvDependenceThreshold', v)}
              percent
              definition="Configurable threshold: when terminal value contribution exceeds this share of enterprise value, a dependence warning is raised (default 75%)."
              min={1}
              max={100}
            />
          </div>

          <div className="lg:col-span-2 flex flex-col gap-2">
            {result.enterpriseValue != null ? <ContributionBar explicit={result.pvExplicit} terminal={result.pvTerminal} /> : (
              <EmptyState title="No split available" message="Enterprise value cannot be computed until the validation errors are resolved." />
            )}
            <div className={`border p-2.5 text-[11.5px] leading-relaxed ${overThreshold ? 'border-terminal-neg/70 bg-terminal-neg/[0.05] text-terminal-neg' : 'border-terminal-border text-terminal-muted'}`}>
              {tvContribPct == null ? (
                <>Contribution cannot be computed while the model is invalid.</>
              ) : overThreshold ? (
                <>
                  <strong>Valuation-dependence warning:</strong> {tvContribPct.toFixed(1)}% of enterprise value sits in the terminal value
                  (threshold {(dcf.tvDependenceThreshold * 100).toFixed(0)}%). The result is therefore particularly sensitive to WACC and the
                  perpetual growth rate — small changes to either move the answer materially. Stress-test both in section 09 and treat the point
                  estimate with caution.
                </>
              ) : (
                <>
                  {tvContribPct.toFixed(1)}% of enterprise value comes from the terminal value and{' '}
                  {(100 - tvContribPct).toFixed(1)}% from the explicit five-year forecast. This is within the configured{' '}
                  {(dcf.tvDependenceThreshold * 100).toFixed(0)}% threshold: the answer still leans on the perpetuity (most DCFs do), but the
                  explicit forecast carries a meaningful share. Both figures move automatically with the assumptions — none is entered directly.
                </>
              )}
            </div>
            <p className="text-[10px] text-terminal-dim">
              Classification: MODEL_CALCULATED. The threshold is a user-configured display guard — it never alters the valuation itself.
            </p>
          </div>
        </div>
      </Panel>

      {/* ---------------- 09 Sensitivity ---------------- */}
      <div>
        <div className="flex items-baseline gap-2 mb-2">
          <span className="num text-[11px] text-terminal-orange">09</span>
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-terminal-text">DCF sensitivity analysis</h2>
          <span className="text-[10px] text-terminal-dim">every cell recalculated from the model formulas</span>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
          <SensitivityGrid
            title="A · WACC × growth → EV"
            description="Rows: WACC. Columns: perpetual growth. Output: enterprise value (USD m). Cells where WACC ≤ g are undefined and shown as n/a."
            matrix={gridA}
            formatCell={(v) => f.num(v)}
            formatY={(v) => f.pct(v, { pctDecimals: 1 })}
            formatX={(v) => f.pct(v, { pctDecimals: 1 })}
            exportName="dcf-sensitivity-wacc-growth-ev"
            nullReason="WACC ≤ perpetual growth — Gordon growth model undefined."
          />
          <SensitivityGrid
            title="B · WACC × growth → price"
            description="Rows: WACC. Columns: perpetual growth. Output: implied share price (USD), run through the full equity bridge at each cell."
            matrix={gridB}
            formatCell={(v) => f.usd(v)}
            formatY={(v) => f.pct(v, { pctDecimals: 1 })}
            formatX={(v) => f.pct(v, { pctDecimals: 1 })}
            exportName="dcf-sensitivity-wacc-growth-price"
            nullReason="WACC ≤ perpetual growth — valuation undefined."
          />
          <SensitivityGrid
            title="C · Exit multiple × WACC → EV"
            description="Rows: exit EBITDA multiple. Columns: WACC. Output: enterprise value (USD m) under the exit-multiple terminal method."
            matrix={gridC}
            formatCell={(v) => f.num(v)}
            formatY={(v) => f.mult(v)}
            formatX={(v) => f.pct(v, { pctDecimals: 1 })}
            exportName="dcf-sensitivity-exit-wacc-ev"
            nullReason="WACC must be positive to discount."
          />
        </div>
      </div>

      {/* ---------------- Sources & footer ---------------- */}
      <Panel title="10 · Assumption sources & references" description="Record where each block of assumptions came from — this text travels with your exports.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {([
            ['projections', 'Projection assumptions & base revenue'],
            ['wacc', 'WACC inputs (rf, beta, ERP, cost of debt, market values)'],
            ['terminal', 'Terminal value assumptions (growth or exit multiple)'],
            ['bridge', 'Equity bridge (debt, preferred, NCI, cash, share count)'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className="label-xs">{label}</label>
              <input
                className="input w-full"
                placeholder="source name / URL / page — e.g. 10-K FY20XX p. 87, company IR deck {date}"
                value={dcf.sources[key]}
                onChange={(e) => dcf.setSource(key, e.target.value)}
                aria-label={`${label} source`}
              />
            </div>
          ))}
        </div>
      </Panel>

      <div className="border-t border-terminal-border pt-3 text-[10.5px] text-terminal-dim leading-relaxed max-w-4xl">
        <p className="mb-1">
          <span className="text-terminal-orange">Educational DCF module.</span> All figures on this page are computed from user-entered
          assumptions via <span className="num">engine/dcf.ts</span> — no valuation output is hardcoded. Base inputs default to illustrative
          values until you replace them with sourced figures.
        </p>
        <p>{DISCLAIMER}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
