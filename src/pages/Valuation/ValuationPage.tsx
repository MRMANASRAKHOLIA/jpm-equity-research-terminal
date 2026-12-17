/**
 * Valuation module (route /valuation).
 *
 * Three methods over the same forecast (FY2027E–FY2031E):
 *  1. Dividend discount model — dividends derived from the payout-ratio
 *     assumption, discounted at the scenario cost of equity.
 *  2. Residual income — book value rolls forward with NI − dividends.
 *  3. Relative valuation — peer multiples computed only from user-imported
 *     peer data (this build ships no fabricated peer figures).
 *
 * A dashboard (always visible) carries the method cards, user-defined
 * weights, the weighted range and the market-price comparison. Cost of
 * equity and terminal growth are scenario parameters: shown read-only with
 * a pointer to Scenario Analysis, and editable here via the same store
 * setter so both pages stay in sync.
 */
import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import EmptyState from '../../components/ui/EmptyState';
import AssumptionInput from '../../components/ui/AssumptionInput';
import { InfoDot } from '../../components/ui/Tooltip';
import { useFormat, useModel } from '../../store/useModel';
import { useStore, selectMergedPeers, type PeerEntry, type ValuationWeights } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { computeDdm } from '../../engine/dividendDiscount';
import { computeResidualIncome } from '../../engine/residualIncome';
import {
  computeMultiple,
  mean,
  median,
  pbImplied,
  peImplied,
  ptbvImplied,
  weightedValuation,
} from '../../engine/relativeValuation';
import { DISCLAIMER, FORECAST_PERIODS, type FiscalPeriod } from '../../types';

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

const HORIZON_YEARS = 5;
const ZERO_WEIGHTS: ValuationWeights = { ddm: 0, residualIncome: 0, pe: 0, ptbv: 0 };

type MethodId = 'DDM' | 'RESIDUAL_INCOME' | 'RELATIVE';
type StatId = 'MEDIAN' | 'MEAN';

const METHODS: { id: MethodId; label: string; short: string }[] = [
  { id: 'DDM', label: 'Dividend discount', short: 'DDM' },
  { id: 'RESIDUAL_INCOME', label: 'Residual income', short: 'Residual income' },
  { id: 'RELATIVE', label: 'Relative', short: 'Relative' },
];

const WEIGHT_FIELDS: { key: keyof ValuationWeights; label: string }[] = [
  { key: 'ddm', label: 'DDM' },
  { key: 'residualIncome', label: 'RI' },
  { key: 'pe', label: 'P/E' },
  { key: 'ptbv', label: 'P/TBV' },
];

/** Positive finite peer metric, else null. */
function positiveMetric(p: PeerEntry, id: string): number | null {
  const v = p.metrics[id];
  return v != null && Number.isFinite(v) && v > 0 ? v : null;
}

/**
 * Peer P/E: imported P/E when present, otherwise market cap ÷ net income
 * (identical to price ÷ EPS when both are consistent). Never fabricated.
 */
function peerPeMultiple(p: PeerEntry): number | null {
  const direct = positiveMetric(p, 'pe');
  if (direct != null) return direct;
  return computeMultiple(p.metrics.marketCap, p.metrics.netIncome);
}

/** Small labelled statistic box with a definition tooltip. */
function Stat({ label, value, def, accent = false }: { label: string; value: string; def: string; accent?: boolean }) {
  return (
    <div className={`border px-2 py-1.5 min-w-0 ${accent ? 'border-terminal-orange/60 bg-terminal-hover' : 'border-terminal-border bg-terminal-bg2'}`}>
      <div className="label-xs flex items-center gap-1 leading-tight">
        <span className="truncate">{label}</span>
        <InfoDot content={def} />
      </div>
      <div className={`num text-[14px] truncate ${accent ? 'text-terminal-orange' : 'text-terminal-text'}`} title={value}>
        {value}
      </div>
    </div>
  );
}

function ErrorList({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <div className="mt-2 border border-terminal-neg/50 bg-terminal-neg/5 px-2 py-1.5 space-y-0.5">
      {errors.map((e) => (
        <div key={e} className="text-[11px] text-terminal-neg">
          ⚠ {e}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ValuationPage() {
  const model = useModel();
  const f = useFormat();

  const assumptions = useStore((s) => s.assumptions);
  const scenarios = useStore((s) => s.scenarios);
  const activeScenario = useStore((s) => s.activeScenario);
  const setScenarioParam = useStore((s) => s.setScenarioParam);
  const valuationMethod = useStore((s) => s.valuationMethod);
  const setValuationMethod = useStore((s) => s.setValuationMethod);
  const peers = useStore(useShallow(selectMergedPeers));
  const includedPeers = useStore((s) => s.includedPeers);
  const marketPrice = useStore((s) => s.marketPrice);
  const dataSource = useStore((s) => s.dataSource);
  const setMarketPrice = useStore((s) => s.setMarketPrice);
  const weights = useStore((s) => s.valuationWeights);
  const setValuationWeights = useStore((s) => s.setValuationWeights);
  const selectedPeriod = useStore((s) => s.selectedPeriod);

  const scenario = scenarios[activeScenario];
  const ke = scenario.costOfEquity;
  const g = scenario.terminalGrowth;
  const payout = assumptions.dividendPayoutRatio;
  const shares = assumptions.dilutedShareCount;

  /* ---- Forecast series (FY2027E–FY2031E) ---- */
  const niToCommon = FORECAST_PERIODS.map(
    (p) => model.resolved[p]?.derived.income.netIncomeToCommon ?? Number.NaN,
  );
  const divsToCommon = niToCommon.map((ni) => ni * payout);
  const dps = divsToCommon.map((d) => (shares > 0 ? d / shares : Number.NaN));

  /* ---- DDM ---- */
  const ddm = computeDdm({
    dividendsPerShare: dps,
    costOfEquity: ke,
    terminalGrowth: g,
    horizonYears: HORIZON_YEARS,
  });

  /* ---- Residual income ---- */
  const bookPeriod: FiscalPeriod = model.resolved['FY2026E'] ? 'FY2026E' : 'FY2025';
  const bookValue = model.resolved[bookPeriod]?.derived.balance.commonEquity ?? Number.NaN;
  const ri = computeResidualIncome({
    currentCommonBookValue: bookValue,
    netIncomeToCommon: niToCommon,
    dividendsToCommon: divsToCommon,
    costOfEquity: ke,
    terminalGrowth: g,
    sharesOutstanding: shares,
    horizonYears: HORIZON_YEARS,
  });

  /* ---- Relative valuation ---- */
  const [stat, setStat] = useState<StatId>('MEDIAN');
  const relPeriod: FiscalPeriod = model.resolved[selectedPeriod] ? selectedPeriod : 'FY2025';
  const relR = model.resolved[relPeriod] ?? null;
  const eps = relR?.derived.income.dilutedEps ?? null;
  const bvps = relR?.derived.bookValuePerShare ?? null;
  const tbvps = relR?.derived.tbvps ?? null;

  const peerList = includedPeers.map((t) => peers[t]).filter((p): p is PeerEntry => p != null);
  const peerCount = Object.keys(peers).length;
  const agg = stat === 'MEDIAN' ? median : mean;
  const peerPe = agg(peerList.map((p) => peerPeMultiple(p)));
  const peerPb = agg(peerList.map((p) => positiveMetric(p, 'pb')));
  const peerPtbv = agg(peerList.map((p) => positiveMetric(p, 'ptbv')));
  const countPe = peerList.filter((p) => peerPeMultiple(p) != null).length;
  const countPb = peerList.filter((p) => positiveMetric(p, 'pb') != null).length;
  const countPtbv = peerList.filter((p) => positiveMetric(p, 'ptbv') != null).length;

  const peImp = peImplied(eps, peerPe);
  const pbImp = pbImplied(bvps, peerPb);
  const ptbvImp = ptbvImplied(tbvps, peerPtbv);

  /* ---- Dashboard ---- */
  const w = weights ?? ZERO_WEIGHTS;
  /* Local text state so partial entries like "0." survive re-render; the
     parsed value is written to the store on every keystroke. */
  const [weightText, setWeightText] = useState<Record<keyof ValuationWeights, string>>(() => ({
    ddm: String(w.ddm),
    residualIncome: String(w.residualIncome),
    pe: String(w.pe),
    ptbv: String(w.ptbv),
  }));
  const setWeight = (key: keyof ValuationWeights, raw: string) => {
    setWeightText((prev) => ({ ...prev, [key]: raw }));
    const n = Number(raw);
    const current = useStore.getState().valuationWeights ?? ZERO_WEIGHTS;
    setValuationWeights({ ...current, [key]: Number.isFinite(n) && n >= 0 ? n : 0 });
  };
  const allWeightsPositive = w.ddm > 0 && w.residualIncome > 0 && w.pe > 0 && w.ptbv > 0;
  const anyWeightGiven = w.ddm > 0 || w.residualIncome > 0 || w.pe > 0 || w.ptbv > 0;

  const points = [
    { label: 'DDM', value: ddm.valid ? ddm.valuePerShare : null, weight: w.ddm },
    { label: 'Residual income', value: ri.valid ? ri.valuePerShare : null, weight: w.residualIncome },
    { label: 'Comparable P/E', value: peImp.impliedPrice, weight: w.pe },
    { label: 'Comparable P/TBV', value: ptbvImp.impliedPrice, weight: w.ptbv },
  ];
  const weighted = allWeightsPositive ? weightedValuation(points) : null;
  const availableValues = points
    .map((p) => p.value)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const low = availableValues.length > 0 ? Math.min(...availableValues) : null;
  const high = availableValues.length > 0 ? Math.max(...availableValues) : null;

  const relativeValues = [peImp.impliedPrice, ptbvImp.impliedPrice].filter(
    (v): v is number => v != null && Number.isFinite(v),
  );
  const relativeValue = relativeValues.length > 0 ? mean(relativeValues) : null;
  const selectedValue =
    valuationMethod === 'DDM'
      ? ddm.valid
        ? ddm.valuePerShare
        : null
      : valuationMethod === 'RESIDUAL_INCOME'
        ? ri.valid
          ? ri.valuePerShare
          : null
        : relativeValue;
  const selectedLabel =
    METHODS.find((m) => m.id === valuationMethod)?.short ?? valuationMethod;
  const benchmark = weighted?.weighted ?? selectedValue;
  const benchmarkLabel = weighted?.weighted != null ? 'weighted value' : `${selectedLabel} value`;

  /* ---- Market price ---- */
  const hasPrice = marketPrice.value != null;
  const [mpEditing, setMpEditing] = useState(false);
  const [mpPrice, setMpPrice] = useState('');
  const [mpAsOf, setMpAsOf] = useState(new Date().toISOString().slice(0, 10));
  const [mpSource, setMpSource] = useState('');
  const [mpError, setMpError] = useState<string | null>(null);

  const upside =
    hasPrice && benchmark != null && (marketPrice.value as number) > 0
      ? (benchmark - (marketPrice.value as number)) / (marketPrice.value as number)
      : null;

  const saveMarketPrice = () => {
    const v = Number(mpPrice.replace(/[,$\s]/g, ''));
    if (!Number.isFinite(v) || v <= 0) {
      setMpError('Enter a positive price per share.');
      return;
    }
    if (!mpAsOf) {
      setMpError('Enter an as-of date for the price.');
      return;
    }
    setMarketPrice({
      value: v,
      asOf: mpAsOf,
      source: mpSource.trim() || 'unlabelled user entry',
    });
    setMpError(null);
    setMpEditing(false);
    setMpPrice('');
  };

  const priceForm = (
    <div className="flex flex-col gap-1.5 w-full max-w-xs">
      <label className="flex items-center gap-2">
        <span className="label-xs w-14 shrink-0">Price</span>
        <input
          className="input w-full text-right"
          value={mpPrice}
          onChange={(e) => setMpPrice(e.target.value)}
          placeholder="e.g. 245.00"
          inputMode="decimal"
          aria-label="Market price per share"
        />
      </label>
      <label className="flex items-center gap-2">
        <span className="label-xs w-14 shrink-0">As of</span>
        <input
          className="input w-full"
          type="date"
          value={mpAsOf}
          onChange={(e) => setMpAsOf(e.target.value)}
          aria-label="Price as-of date"
        />
      </label>
      <label className="flex items-center gap-2">
        <span className="label-xs w-14 shrink-0">Source</span>
        <input
          className="input w-full"
          value={mpSource}
          onChange={(e) => setMpSource(e.target.value)}
          placeholder="user-entered from broker screen"
          aria-label="Price source label"
        />
      </label>
      {mpError && <div className="text-[11px] text-terminal-neg">{mpError}</div>}
      <div className="flex gap-2">
        <button className="btn" onClick={saveMarketPrice}>
          Set price
        </button>
        {hasPrice && (
          <button
            className="btn"
            onClick={() => {
              setMpEditing(false);
              setMpError(null);
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );

  /* ---- Derived stats for the method cards ---- */
  const relState = (implied: number | null, multiple: number | null, metricLabel: string): string => {
    if (peerCount === 0) return 'No peer market data imported';
    if (peerList.length === 0) return 'No peers selected for inclusion';
    if (implied != null) return `${stat.toLowerCase()} multiple × ${metricLabel} (${relPeriod})`;
    if (multiple == null) return 'No included peer supplies this multiple';
    return `${metricLabel} unavailable for ${relPeriod}`;
  };

  const cards: { id: MethodId | 'PE' | 'PTBV'; label: string; value: number | null; state: string }[] = [
    {
      id: 'DDM',
      label: 'DDM value / share',
      value: ddm.valid ? ddm.valuePerShare : null,
      state: ddm.valid ? 'Model output — 5-year dividend stream' : ddm.errors[0] ?? 'Unavailable',
    },
    {
      id: 'RESIDUAL_INCOME',
      label: 'Residual income / share',
      value: ri.valid ? ri.valuePerShare : null,
      state: ri.valid ? `Model output — book value ${bookPeriod}` : ri.errors[0] ?? 'Unavailable',
    },
    { id: 'PE', label: 'Comparable P/E implied', value: peImp.impliedPrice, state: relState(peImp.impliedPrice, peerPe, 'EPS') },
    {
      id: 'PTBV',
      label: 'Comparable P/TBV implied',
      value: ptbvImp.impliedPrice,
      state: relState(ptbvImp.impliedPrice, peerPtbv, 'TBVPS'),
    },
  ];
  const cardSelected = (id: MethodId | 'PE' | 'PTBV'): boolean =>
    valuationMethod === 'DDM'
      ? id === 'DDM'
      : valuationMethod === 'RESIDUAL_INCOME'
        ? id === 'RESIDUAL_INCOME'
        : id === 'PE' || id === 'PTBV';

  const divTableRows = FORECAST_PERIODS.map((period, i) => {
    const t = i + 1;
    const df = 1 / (1 + ke) ** t;
    const d = dps[i];
    return { period, t, d, df, pv: Number.isFinite(d) ? d * df : Number.NaN };
  });

  return (
    <div>
      <PageHeader
        index="07"
        title="Valuation"
        subtitle="Dividend discount, residual income and relative valuation with a user-weighted range. Model estimates — not price targets."
        actions={METHODS.map((m) => (
          <button
            key={m.id}
            className={`btn ${valuationMethod === m.id ? 'btn-active' : ''}`}
            aria-pressed={valuationMethod === m.id}
            onClick={() => setValuationMethod(m.id)}
          >
            {m.label}
          </button>
        ))}
      />

      <div className="p-4 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-3 items-start">
        {/* ---------------- Method panels ---------------- */}
        <div className="flex flex-col gap-3 min-w-0">
          {/* ---- 1. DDM ---- */}
          <Panel
            title="1 · Dividend discount model"
            description="Gordon multi-stage DDM: forecast dividends per share discounted at the cost of equity plus a terminal value grown at g. Requires Ke > g."
            meta={`Horizon ${HORIZON_YEARS}y · ${activeScenario}`}
            className={valuationMethod === 'DDM' ? 'border-terminal-orange' : ''}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="min-w-0">
                <div className="text-[10px] text-terminal-dim mb-1">
                  Scenario {scenario.label}: Ke {f.pct(ke)} · g {f.pct(g)} —{' '}
                  <span className="text-terminal-muted">edit on Scenario Analysis</span> (or use the overrides below,
                  which write to the same scenario).
                </div>
                <AssumptionInput
                  label="Cost of equity (Ke)"
                  value={ke}
                  percent
                  unit="%"
                  min={0}
                  max={100}
                  step={0.1}
                  onChange={(v) => setScenarioParam(activeScenario, 'costOfEquity', v)}
                  definition="Required return on common equity used to discount dividends. Stored on the active scenario (BULL/BASE/BEAR) — the Scenario Analysis page edits the same parameter."
                />
                <AssumptionInput
                  label="Terminal growth (g)"
                  value={g}
                  percent
                  unit="%"
                  min={-10}
                  max={100}
                  step={0.1}
                  onChange={(v) => setScenarioParam(activeScenario, 'terminalGrowth', v)}
                  definition="Perpetual growth rate of dividends after year 5. Must stay below the cost of equity or the terminal value is undefined."
                />
                <div className="mt-2 space-y-1 text-[11px] text-terminal-muted">
                  <div>
                    <span className="text-terminal-dim">Horizon:</span>{' '}
                    <span className="num">{HORIZON_YEARS} years (FY2027E–FY2031E, fixed)</span>
                  </div>
                  <div>
                    <span className="text-terminal-dim">Payout ratio:</span>{' '}
                    <span className="num text-terminal-orange">{f.pct(payout)}</span>{' '}
                    <span className="text-terminal-dim">
                      — dividends are derived as net income × payout ratio (assumption, not imported data)
                    </span>
                  </div>
                  <div>
                    <span className="text-terminal-dim">Diluted shares:</span>{' '}
                    <span className="num">{f.num(shares)}m</span>
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                <div className="grid grid-cols-2 gap-2">
                  <Stat
                    label="PV of dividends"
                    value={ddm.valid ? f.usd(ddm.pvDividends) : '—'}
                    def="Sum of the five forecast dividends per share discounted at Ke."
                  />
                  <Stat
                    label="Terminal value"
                    value={ddm.valid ? f.usd(ddm.terminalValue) : '—'}
                    def="Value of all dividends after year 5: DPS₅ × (1 + g) ÷ (Ke − g)."
                  />
                  <Stat
                    label="PV of terminal value"
                    value={ddm.valid ? f.usd(ddm.pvTerminalValue) : '—'}
                    def="Terminal value discounted back five years at Ke."
                  />
                  <Stat
                    label="Value per share"
                    value={ddm.valid ? f.usd(ddm.valuePerShare) : '—'}
                    accent
                    def="INTRINSIC ESTIMATE: PV of dividends + PV of terminal value, per share (USD)."
                  />
                  <Stat
                    label="TV % of value"
                    value={ddm.valid && ddm.valuePerShare !== 0 ? f.pct(ddm.pvTerminalValue / ddm.valuePerShare) : '—'}
                    def="Share of the intrinsic value coming from the terminal value — a high share means the estimate depends heavily on the perpetuity assumption."
                  />
                  <Stat
                    label="Implied dividend yield"
                    value={ddm.dividendYieldOnPrice != null ? f.pct(ddm.dividendYieldOnPrice) : '—'}
                    def="Final forecast DPS ÷ intrinsic value per share — the yield the model's own value implies."
                  />
                </div>
                <ErrorList errors={ddm.errors} />
              </div>
            </div>

            <div className="mt-3 overflow-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="th text-left" title="Fiscal year of the forecast dividend.">Year</th>
                    <th className="th" title="Dividend per share = net income to common × payout ratio ÷ diluted shares.">
                      DPS (USD)
                    </th>
                    <th className="th" title="Discount factor 1 ÷ (1 + Ke)^t applied to that year's dividend.">
                      Discount factor
                    </th>
                    <th className="th" title="Present value of that year's dividend at the cost of equity.">PV (USD)</th>
                  </tr>
                </thead>
                <tbody>
                  {divTableRows.map((r) => (
                    <tr key={r.period} className="hover:bg-terminal-hover">
                      <td className="td td-left">{r.period}</td>
                      <td className="td">{Number.isFinite(r.d) ? f.usd(r.d) : '—'}</td>
                      <td className="td">{r.df.toFixed(4)}</td>
                      <td className="td">{Number.isFinite(r.pv) ? f.usd(r.pv) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* ---- 2. Residual income ---- */}
          <Panel
            title="2 · Residual income"
            description="RI_t = NI_t − Ke × beginning common book value. Intrinsic equity value = current book + Σ PV(RI) + PV of terminal RI; book rolls forward by NI − dividends."
            meta={`Book value ${bookPeriod} · ${activeScenario}`}
            className={valuationMethod === 'RESIDUAL_INCOME' ? 'border-terminal-orange' : ''}
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="min-w-0">
                <div className="text-[10px] text-terminal-dim mb-1">
                  Discounting inputs are shared with the DDM panel — edit Ke / g there or on Scenario Analysis.
                </div>
                <dl className="text-[11px] space-y-1">
                  <div className="flex justify-between gap-2 border-b border-terminal-border/60 pb-1">
                    <dt className="text-terminal-muted">
                      Current common book value
                      <InfoDot content={`Common equity (total equity less preferred) from the ${bookPeriod} balance sheet, USD millions.`} />
                    </dt>
                    <dd className="num">{Number.isFinite(bookValue) ? f.num(bookValue) : '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-terminal-border/60 pb-1">
                    <dt className="text-terminal-muted">
                      Forecast NI to common (5y)
                      <InfoDot content="Net income available to common shareholders for FY2027E–FY2031E from the forecast engine, USD millions." />
                    </dt>
                    <dd className="num">
                      {niToCommon.every(Number.isFinite)
                        ? `${f.num(niToCommon[0])} … ${f.num(niToCommon[niToCommon.length - 1])}`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-terminal-border/60 pb-1">
                    <dt className="text-terminal-muted">
                      Dividends to common (5y)
                      <InfoDot content="Derived as net income × dividend payout ratio; reduces book value in the roll-forward." />
                    </dt>
                    <dd className="num">
                      {divsToCommon.every(Number.isFinite)
                        ? `${f.num(divsToCommon[0])} … ${f.num(divsToCommon[divsToCommon.length - 1])}`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-terminal-border/60 pb-1">
                    <dt className="text-terminal-muted">Cost of equity (Ke)</dt>
                    <dd className="num text-terminal-orange">{f.pct(ke)}</dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-terminal-border/60 pb-1">
                    <dt className="text-terminal-muted">Terminal growth (g)</dt>
                    <dd className="num text-terminal-orange">{f.pct(g)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-terminal-muted">Shares outstanding</dt>
                    <dd className="num">{f.num(shares)}m</dd>
                  </div>
                </dl>
              </div>

              <div className="min-w-0">
                <div className="grid grid-cols-2 gap-2">
                  <Stat
                    label="PV of residual income"
                    value={ri.valid ? f.num(ri.pvResidualIncome) : '—'}
                    def="Sum of discounted residual income over the five-year horizon, USD millions."
                  />
                  <Stat
                    label="Terminal residual income"
                    value={ri.valid ? f.num(ri.terminalResidualIncome) : '—'}
                    def="Final-year residual income grown one year at g (USD millions)."
                  />
                  <Stat
                    label="PV of terminal RI"
                    value={ri.valid ? f.num(ri.pvTerminalValue) : '—'}
                    def="Terminal residual income capitalised at (Ke − g) and discounted five years, USD millions."
                  />
                  <Stat
                    label="Intrinsic equity value"
                    value={ri.valid ? f.num(ri.intrinsicEquityValue) : '—'}
                    accent
                    def="INTRINSIC ESTIMATE: current common book value + PV of residual income + PV of terminal RI (USD millions)."
                  />
                  <Stat
                    label="Value per share"
                    value={ri.valid ? f.usd(ri.valuePerShare) : '—'}
                    accent
                    def="Intrinsic equity value ÷ shares outstanding (USD per share)."
                  />
                  <Stat
                    label="Horizon"
                    value={`${HORIZON_YEARS}y fixed`}
                    def="Explicit forecast horizon FY2027E–FY2031E; residual income beyond it is capitalised in the terminal value."
                  />
                </div>
                <ErrorList errors={ri.errors} />
              </div>
            </div>

            <div className="mt-3 overflow-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="th text-left" title="Forecast year.">Year</th>
                    <th className="th" title="Net income to common for the year, USD millions.">NI to common</th>
                    <th className="th" title="Common book value at the start of the year, USD millions.">Beginning book</th>
                    <th className="th" title="Dividends to common (NI × payout ratio) — reduces ending book value, USD millions.">
                      Dividends
                    </th>
                    <th className="th" title="Residual income = NI − Ke × beginning book value, USD millions.">RI</th>
                    <th className="th" title="Discount factor 1 ÷ (1 + Ke)^t.">Discount factor</th>
                    <th className="th" title="Present value of the year's residual income, USD millions.">PV of RI</th>
                  </tr>
                </thead>
                <tbody>
                  {ri.years.map((y, i) => (
                    <tr key={y.year} className="hover:bg-terminal-hover">
                      <td className="td td-left">{FORECAST_PERIODS[i] ?? `Year ${y.year}`}</td>
                      <td className="td">{f.num(y.netIncome)}</td>
                      <td className="td">{f.num(y.beginningBookValue)}</td>
                      <td className="td">{Number.isFinite(divsToCommon[i]) ? f.num(divsToCommon[i]) : '—'}</td>
                      <td className={`td ${y.residualIncome < 0 ? 'neg' : ''}`}>{f.num(y.residualIncome)}</td>
                      <td className="td">{y.discountFactor.toFixed(4)}</td>
                      <td className={`td ${y.pvResidualIncome < 0 ? 'neg' : ''}`}>{f.num(y.pvResidualIncome)}</td>
                    </tr>
                  ))}
                  {ri.years.length === 0 && (
                    <tr>
                      <td colSpan={7} className="td text-center text-terminal-dim">
                        Residual income unavailable — see validation errors.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* ---- 3. Relative valuation ---- */}
          <Panel
            title="3 · Relative valuation"
            description="Peer multiples are computed only from peer data imported by the user on the Comparable Companies page. Median or mean of the included peers is applied to JPM's own per-share metrics."
            meta={`${peerList.length}/${peerCount} peers included · ${relPeriod}`}
            className={valuationMethod === 'RELATIVE' ? 'border-terminal-orange' : ''}
          >
            {peerCount === 0 ? (
              <EmptyState
                title="No peer market data connected"
                message="No peer market data connected — import peer fundamentals (CSV/XLSX) on the Comparable Companies page or enter manually; this build does not ship fabricated peer figures."
              />
            ) : peerList.length === 0 ? (
              <EmptyState
                title="No peers selected"
                message="Peer data has been imported, but no imported peer is currently ticked for inclusion. Select at least one peer on the Comparable Companies page to compute multiples."
              />
            ) : (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <span className="label-xs">Statistic</span>
                  <button className={`btn ${stat === 'MEDIAN' ? 'btn-active' : ''}`} onClick={() => setStat('MEDIAN')}>
                    Median
                  </button>
                  <button className={`btn ${stat === 'MEAN' ? 'btn-active' : ''}`} onClick={() => setStat('MEAN')}>
                    Mean
                  </button>
                </div>

                <div className="overflow-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="th text-left" title="Valuation multiple computed across included peers.">Multiple</th>
                        <th className="th" title={`${stat} of the included peers' imported multiples.`}>
                          {stat === 'MEDIAN' ? 'Median' : 'Mean'}
                        </th>
                        <th className="th" title="Number of included peers that supply this multiple.">Peers</th>
                        <th className="th" title={`JPM per-share metric for ${relPeriod}.`}>JPM metric</th>
                        <th className="th" title="Implied price per share = peer multiple × JPM per-share metric (USD).">
                          Implied price
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="hover:bg-terminal-hover">
                        <td className="td td-left">
                          P/E
                          <InfoDot content="Imported peer P/E, or market cap ÷ net income when P/E is not imported." />
                        </td>
                        <td className="td">{f.mult(peerPe)}</td>
                        <td className="td">{countPe}</td>
                        <td className="td">{f.usd(eps)}</td>
                        <td className="td text-terminal-orange">{peImp.impliedPrice != null ? f.usd(peImp.impliedPrice) : '—'}</td>
                      </tr>
                      <tr className="hover:bg-terminal-hover">
                        <td className="td td-left">
                          P/B
                          <InfoDot content="Price ÷ book value per share as imported from the peer set." />
                        </td>
                        <td className="td">{f.mult(peerPb)}</td>
                        <td className="td">{countPb}</td>
                        <td className="td">{f.usd(bvps)}</td>
                        <td className="td text-terminal-orange">{pbImp.impliedPrice != null ? f.usd(pbImp.impliedPrice) : '—'}</td>
                      </tr>
                      <tr className="hover:bg-terminal-hover">
                        <td className="td td-left">
                          P/TBV
                          <InfoDot content="Price ÷ tangible book value per share as imported from the peer set." />
                        </td>
                        <td className="td">{f.mult(peerPtbv)}</td>
                        <td className="td">{countPtbv}</td>
                        <td className="td">{f.usd(tbvps)}</td>
                        <td className="td text-terminal-orange">
                          {ptbvImp.impliedPrice != null ? f.usd(ptbvImp.impliedPrice) : '—'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {[peImp.errors, pbImp.errors, ptbvImp.errors].flat().length > 0 && (
                  <div className="mt-2 text-[11px] text-terminal-muted">
                    {[...peImp.errors, ...pbImp.errors, ...ptbvImp.errors].join(' ')}
                  </div>
                )}

                <div className="mt-3 border-t border-terminal-border pt-2">
                  <div className="label-xs mb-1">Peer freshness (included peers)</div>
                  <div className="space-y-0.5">
                    {peerList.map((p) => (
                      <div key={p.ticker} className="flex items-center justify-between gap-2 text-[10px] num">
                        <span className="text-terminal-text">
                          {p.ticker} <span className="text-terminal-dim">{p.name}</span>
                        </span>
                        <span className="text-terminal-dim truncate" title={p.sourceName ?? 'not imported'}>
                          {p.asOf ?? '—'} · {p.sourceName ?? 'not imported'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </Panel>
        </div>

        {/* ---------------- Dashboard column ---------------- */}
        <div className="flex flex-col gap-3 min-w-0">
          <Panel
            title="Valuation dashboard"
            description="Each method's output with its availability state. Enter weights for all four methods to compute a weighted value; with no weights nothing is invented."
            meta={selectedLabel}
          >
            {/* Method cards */}
            <div className="grid grid-cols-2 gap-2">
              {cards.map((c) => (
                <div
                  key={c.id}
                  className={`border px-2 py-1.5 min-w-0 ${
                    cardSelected(c.id) ? 'border-terminal-orange bg-terminal-hover' : 'border-terminal-border bg-terminal-bg2'
                  }`}
                >
                  <div className="label-xs truncate">{c.label}</div>
                  <div className="num text-[16px] text-terminal-text truncate" title={c.value != null ? f.usd(c.value) : '—'}>
                    {c.value != null ? f.usd(c.value) : '—'}
                  </div>
                  <div className="text-[9px] text-terminal-dim leading-tight mt-0.5" title={c.state}>
                    {c.state}
                  </div>
                </div>
              ))}
            </div>

            {/* Weights */}
            <div className="mt-3 border-t border-terminal-border pt-2">
              <div className="label-xs mb-1.5">
                User-defined weights <InfoDot content="Relative weights for the four methods. The weighted value is only computed when every weight is greater than zero — no weights are ever assumed." />
              </div>
              <div className="grid grid-cols-4 gap-2">
                {WEIGHT_FIELDS.map((wf) => (
                  <label key={wf.key} className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-terminal-muted">{wf.label}</span>
                    <input
                      className="input w-full text-right"
                      type="number"
                      min={0}
                      step={0.5}
                      value={weightText[wf.key]}
                      onChange={(e) => setWeight(wf.key, e.target.value)}
                      aria-label={`${wf.label} weight`}
                    />
                  </label>
                ))}
              </div>

              <div className="mt-2 text-[11px] space-y-1">
                {allWeightsPositive && weighted?.weighted != null ? (
                  <>
                    <div className="flex justify-between gap-2">
                      <span className="text-terminal-muted">Weighted value / share</span>
                      <span className="num text-terminal-orange">{f.usd(weighted.weighted)}</span>
                    </div>
                    {weighted.errors.length > 0 && (
                      <div className="text-terminal-neg text-[10px]">{weighted.errors.join(' ')}</div>
                    )}
                  </>
                ) : allWeightsPositive ? (
                  <div className="text-terminal-orange">Weighted range: not computed — no intrinsic value available to weight.</div>
                ) : !anyWeightGiven ? (
                  <div className="text-terminal-orange">Weighted range: not computed — enter weights</div>
                ) : (
                  <div className="text-terminal-orange">
                    Weighted range: not computed — all four weights must be greater than 0.
                  </div>
                )}
                <div className="flex justify-between gap-2 border-t border-terminal-border/60 pt-1">
                  <span className="text-terminal-muted">Range (available values)</span>
                  <span className="num">
                    {low != null && high != null ? `${f.usd(low)} – ${f.usd(high)}` : '—'}
                  </span>
                </div>
                <div className="text-[10px] text-terminal-dim">
                  {availableValues.length} of 4 methods produced a value.
                </div>
              </div>
            </div>

            {/* Intrinsic estimate vs market price */}
            <div className="mt-3 border-t border-terminal-border pt-2 space-y-2">
              <div className="border border-terminal-orange/60 bg-terminal-bg2 px-2.5 py-2">
                <div className="label-xs text-terminal-orange">Intrinsic estimate</div>
                <div className="num text-[20px] text-terminal-orange">
                  {selectedValue != null ? f.usd(selectedValue) : '—'}
                </div>
                <div className="text-[10px] text-terminal-dim">
                  {selectedLabel}
                  {weighted?.weighted != null && ` · weighted ${f.usd(weighted.weighted)}`}
                </div>
              </div>

              {hasPrice && !mpEditing ? (
                <div className="border border-terminal-blue/60 bg-terminal-bg2 px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="label-xs text-terminal-blue">Market price</div>
                    <button className="btn" onClick={() => setMpEditing(true)}>
                      Change
                    </button>
                  </div>
                  <div className="num text-[20px] text-terminal-blue">{f.usd(marketPrice.value)}</div>
                  <div className="text-[10px] text-terminal-dim num">
                    as of {marketPrice.asOf ?? '—'} · {marketPrice.source ?? 'unlabelled'}
                  </div>
                  {upside != null ? (
                    <div className="mt-1 text-[11px] flex justify-between gap-2">
                      <span className="text-terminal-muted">vs {benchmarkLabel}</span>
                      <span className={`num ${upside >= 0 ? 'pos' : 'neg'}`}>
                        {upside >= 0 ? '+' : ''}
                        {f.pct(upside)}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-terminal-dim">Upside: no intrinsic value available yet.</div>
                  )}
                </div>
              ) : mpEditing ? (
                <div className="border border-terminal-blue/60 bg-terminal-bg2 px-2.5 py-2">
                  <div className="label-xs text-terminal-blue mb-1.5">Update market price</div>
                  {priceForm}
                </div>
              ) : (
                <EmptyState
                  title="Market price not configured"
                  message="Market price not configured — no live data provider connected. Enter a price from your own source to compute upside/downside against the intrinsic estimates."
                  action={priceForm}
                />
              )}
            </div>
          </Panel>

          {/* Key assumptions */}
          <Panel
            title="Key assumptions"
            description="Live summary of everything driving the numbers on this page. Change them in the method panels, on Scenario Analysis, or in Forecast assumptions."
          >
            <dl className="text-[11px] space-y-1">
              {[
                { k: 'Cost of equity (Ke)', v: f.pct(ke) },
                { k: 'Terminal growth (g)', v: f.pct(g) },
                { k: 'Dividend payout ratio', v: f.pct(payout) },
                { k: 'Horizon', v: `${HORIZON_YEARS} years (FY2027E–FY2031E)` },
                { k: 'Selected method', v: METHODS.find((m) => m.id === valuationMethod)?.label ?? valuationMethod },
                { k: 'Active scenario', v: `${scenario.label} (${activeScenario})` },
                { k: 'Diluted shares', v: `${f.num(shares)}m` },
                { k: 'Relative statistic', v: stat === 'MEDIAN' ? 'Median of included peers' : 'Mean of included peers' },
              ].map((row) => (
                <div key={row.k} className="flex justify-between gap-2 border-b border-terminal-border/60 pb-1 last:border-0">
                  <dt className="text-terminal-muted">{row.k}</dt>
                  <dd className="num text-terminal-text text-right">{row.v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      </div>

      {/* Footnote */}
      <div className="px-4 py-3 border-t border-terminal-border text-[10px] text-terminal-dim leading-relaxed">
        <span className="text-terminal-orange">NOTICE — </span>
        Valuation outputs on this page are model estimates, not price targets. Dividend discount and residual-income
        results are produced from editable assumptions applied to{' '}
        {dataSource === 'SEC' ? 'SEC filing data' : 'demonstration data'}; relative valuation reflects{' '}
        {dataSource === 'SEC'
          ? "peer fundamentals drawn from each peer's own SEC EDGAR filings (overridden by any user-imported peer edits) and JPM's own filing-based per-share metrics"
          : 'user-imported peer figures and is unavailable until peers are imported'}
        . {DISCLAIMER}
      </div>
    </div>
  );
}
