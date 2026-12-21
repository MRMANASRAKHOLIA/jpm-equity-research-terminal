import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_PROPS } from './chartTheme';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface BridgeInput {
  pvExplicit: number | null;
  pvTerminal: number | null;
  enterpriseValue: number | null;
  equityValue: number | null;
  impliedSharePrice: number | null;
  tvContributionPct: number | null;
  dilutedShares: number;
  wacc: number;
}

type Kind = 'flow' | 'total' | 'adjust';

interface BridgeStep {
  id: string;
  label: string;
  short: string;
  kind: Kind;
  /** Floating bar: [base, top]. */
  range: [number, number];
  /** Absolute signed magnitude for the tooltip. */
  value: number;
  note: string;
  color: string;
}

const KIND_COLOR: Record<Kind, string> = {
  flow: CHART_COLORS.blue,
  total: CHART_COLORS.orange,
  adjust: CHART_COLORS.green,
};

/**
 * Build the waterfall steps from the model result. Every bar is a real model
 * figure — nothing is padded or forced to close.
 */
export function buildBridge(i: BridgeInput): BridgeStep[] {
  const ev = i.enterpriseValue;
  const eq = i.equityValue;
  const pe = i.pvExplicit;
  const pt = i.pvTerminal;
  if (pe == null || pt == null || ev == null || eq == null) return [];

  const steps: BridgeStep[] = [
    {
      id: 'pvExplicit',
      label: 'PV of projected FCFF',
      short: 'PV FCFF',
      kind: 'flow',
      range: [0, pe],
      value: pe,
      note: 'Σ Y1–Y5 FCFF discounted at WACC',
      color: KIND_COLOR.flow,
    },
    {
      id: 'pvTerminal',
      label: 'PV of terminal value',
      short: 'PV TV',
      kind: 'flow',
      range: [pe, ev],
      value: pt,
      note: 'Terminal value discounted back five years',
      color: CHART_COLORS.violet,
    },
    {
      id: 'ev',
      label: 'Enterprise value',
      short: 'Enterprise',
      kind: 'total',
      range: [0, ev],
      value: ev,
      note: 'PV of explicit FCFF + PV of terminal value',
      color: KIND_COLOR.total,
    },
    {
      id: 'bridge',
      label: 'Net bridge adjustments',
      short: 'Bridge',
      kind: 'adjust',
      range: [ev, eq],
      value: eq - ev,
      note: '− debt − preferred − NCI + cash & non-operating',
      color: eq - ev >= 0 ? CHART_COLORS.green : CHART_COLORS.red,
    },
    {
      id: 'equity',
      label: 'Equity value',
      short: 'Equity',
      kind: 'total',
      range: [0, eq],
      value: eq,
      note: 'Enterprise value after the capital bridge',
      color: CHART_COLORS.amber,
    },
  ];
  return steps;
}

/* ------------------------------------------------------------------ */
/* Tooltip                                                             */
/* ------------------------------------------------------------------ */

interface TipProps {
  active?: boolean;
  payload?: Array<{ payload: BridgeStep }>;
  formatNum: (v: number) => string;
  formatPct: (v: number) => string;
  tvPct: number | null;
  sharePrice: number | null;
  formatUsd: (v: number) => string;
}

function BridgeTooltip({
  active,
  payload,
  formatNum,
  formatPct,
  tvPct,
  sharePrice,
  formatUsd,
}: TipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const s = payload[0].payload;
  const base = Math.min(s.range[0], s.range[1]);
  const top = Math.max(s.range[0], s.range[1]);
  const height = top - base;
  return (
    <div
      style={{
        background: 'linear-gradient(180deg, #1B2431 0%, #141B24 100%)',
        border: '1px solid #2E3A4A',
        borderRadius: 3,
        padding: '8px 10px',
        minWidth: 176,
        boxShadow: '0 24px 60px -18px rgba(0,0,0,0.95)',
        fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
        fontSize: 11,
        lineHeight: 1.55,
      }}
    >
      <div
        style={{
          color: '#FF9900',
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          marginBottom: 5,
        }}
      >
        {s.label}
      </div>
      <div style={{ color: '#E8EDF4', fontVariantNumeric: 'tabular-nums' }}>
        {formatNum(Math.abs(s.value))}
        <span style={{ color: '#8C99A9' }}> USD m</span>
      </div>
      {s.kind !== 'total' && (
        <div style={{ color: '#8C99A9', fontVariantNumeric: 'tabular-nums' }}>
          range {formatNum(base)} → {formatNum(top)} · step {formatNum(height)}
        </div>
      )}
      <div style={{ color: '#5E6B7C', fontSize: 10, marginTop: 4 }}>{s.note}</div>
      {s.id === 'pvTerminal' && tvPct != null && (
        <div style={{ color: '#38A5FF', fontSize: 10, marginTop: 3 }}>
          Terminal-value contribution {formatPct(tvPct / 100)}
        </div>
      )}
      {s.id === 'equity' && sharePrice != null && (
        <div style={{ color: '#20C997', fontSize: 10, marginTop: 3 }}>
          Implied share price {formatUsd(sharePrice)}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

interface Props {
  input: BridgeInput;
  formatNum: (v: number) => string;
  formatPct: (v: number) => string;
  formatUsd: (v: number) => string;
}

/**
 * Enterprise → equity → per-share valuation waterfall. Explicit forecast cash
 * flows, discounted terminal value, the capital bridge and the resulting equity
 * value are shown as distinct, separately coloured steps.
 */
export default function ValuationBridge({ input, formatNum, formatPct, formatUsd }: Props) {
  const steps = useMemo(() => buildBridge(input), [input]);

  if (steps.length === 0) {
    return (
      <div className="flex h-[240px] flex-col items-center justify-center gap-2 px-4 text-center">
        <div className="num text-[11px] uppercase tracking-[0.2em] text-terminal-dim">
          Bridge unavailable
        </div>
        <p className="max-w-md text-[11.5px] leading-relaxed text-terminal-muted">
          Enterprise or equity value is not computable while the model reports validation errors.
          Correct the projection, WACC or terminal assumptions to draw the bridge.
        </p>
      </div>
    );
  }

  const maxAbs = Math.max(...steps.map((s) => Math.max(Math.abs(s.range[0]), Math.abs(s.range[1]))));
  const pad = maxAbs * 0.12;

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={252}>
        <BarChart data={steps} margin={{ top: 10, right: 12, bottom: 4, left: 4 }} barCategoryGap="24%">
          <CartesianGrid {...GRID_PROPS} />
          <XAxis
            dataKey="short"
            {...AXIS_PROPS}
            interval={0}
            tickLine={false}
            angle={0}
            tick={{ fill: '#8C99A9', fontSize: 10, fontFamily: "'IBM Plex Mono', monospace" }}
          />
          <YAxis
            {...AXIS_PROPS}
            width={72}
            domain={[-pad, maxAbs + pad]}
            tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : Math.round(v).toString())}
          />
          <Tooltip
            {...TOOLTIP_PROPS}
            content={
              <BridgeTooltip
                formatNum={formatNum}
                formatPct={formatPct}
                formatUsd={formatUsd}
                tvPct={input.tvContributionPct}
                sharePrice={input.impliedSharePrice}
              />
            }
            cursor={{ fill: 'rgba(56,165,255,0.07)', stroke: 'rgba(56,165,255,0.35)' }}
          />
          <Bar dataKey="range" name="USD m" animationDuration={760} animationEasing="ease-out">
            {steps.map((s) => (
              <Cell key={s.id} fill={s.color} fillOpacity={s.kind === 'total' ? 0.92 : 0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Reading strip — the same figures, stated plainly. */}
      <div className="mt-1 grid grid-cols-2 gap-px border border-terminal-border bg-terminal-border/70 sm:grid-cols-4">
        <div className="bg-terminal-bg2 px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.16em] text-terminal-dim">Implied share price</div>
          <div className="num mt-1 text-[15px] font-semibold text-terminal-pos">
            {input.impliedSharePrice != null ? formatUsd(input.impliedSharePrice) : '—'}
          </div>
        </div>
        <div className="bg-terminal-bg2 px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.16em] text-terminal-dim">TV contribution</div>
          <div className="num mt-1 text-[15px] font-semibold text-terminal-orange">
            {input.tvContributionPct != null ? `${input.tvContributionPct.toFixed(1)}%` : '—'}
          </div>
        </div>
        <div className="bg-terminal-bg2 px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.16em] text-terminal-dim">Diluted shares</div>
          <div className="num mt-1 text-[15px] font-semibold text-terminal-text">
            {formatNum(input.dilutedShares)} m
          </div>
        </div>
        <div className="bg-terminal-bg2 px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.16em] text-terminal-dim">WACC</div>
          <div className="num mt-1 text-[15px] font-semibold text-terminal-blue">
            {formatPct(input.wacc)}
          </div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-terminal-dim">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2" style={{ background: KIND_COLOR.flow }} aria-hidden />
          Discounted cash flows
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2" style={{ background: CHART_COLORS.violet }} aria-hidden />
          Discounted terminal value
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2" style={{ background: KIND_COLOR.total }} aria-hidden />
          Valuation total
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2" style={{ background: KIND_COLOR.adjust }} aria-hidden />
          Capital bridge
        </span>
      </div>
    </div>
  );
}
