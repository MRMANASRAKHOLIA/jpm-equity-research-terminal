import type { ReactNode } from 'react';
import type { FiscalPeriod } from '../../types';
import { useFormat } from '../../store/useModel';
import { InfoDot } from '../../components/ui/Tooltip';

export type GridFormat = 'num' | 'pct' | 'x' | 'usd';

export interface GridRow {
  id: string;
  label: string;
  /** ƒ = calculated by the engine, • = raw input value. */
  kind: 'input' | 'formula';
  /** Plain-language definition surfaced on the row-label tooltip. */
  definition: string;
  format?: GridFormat;
  /** Formula text appended to the definition tooltip for calculated rows. */
  formula?: string;
  /** Classification tag rendered next to the label (BALANCE / INCOME / RATIO…). */
  basis?: string;
  /** Percentage-point decimals for pct rows (default 1). */
  pctDecimals?: number;
  values: Partial<Record<FiscalPeriod, number | null>>;
  /** Optional secondary line beneath each value (e.g. mix share). */
  sub?: Partial<Record<FiscalPeriod, ReactNode>>;
  emphasis?: 'normal' | 'subtotal' | 'total';
}

interface PeriodGridProps {
  periods: FiscalPeriod[];
  rows: GridRow[];
  minWidth?: number;
}

function fmtValue(
  v: number | null | undefined,
  format: GridFormat,
  f: ReturnType<typeof useFormat>,
  pctDecimals?: number,
): string {
  if (v == null || !Number.isFinite(v)) return '—';
  if (format === 'pct') return f.pct(v, pctDecimals != null ? { pctDecimals } : undefined);
  if (format === 'x') return f.mult(v);
  if (format === 'usd') return f.usd(v);
  return f.num(v);
}

/**
 * Dense period-by-period metric grid used by the banking / credit / capital
 * pages. Every row carries a ƒ/• marker, a definition tooltip and (for
 * calculated rows) its formula.
 */
export default function PeriodGrid({ periods, rows, minWidth = 760 }: PeriodGridProps) {
  const f = useFormat();

  return (
    <div className="overflow-auto max-h-[560px] border border-terminal-border">
      <table className="w-full border-collapse" style={{ minWidth }}>
        <thead>
          <tr>
            <th className="th text-left sticky left-0 top-0 z-20 bg-terminal-bg2" style={{ minWidth: 260 }}>
              <span className="inline-flex items-center gap-2">
                <span title="ƒ calculated by the engine · • input value">ƒ / •</span>
                <span>Metric</span>
              </span>
            </th>
            {periods.map((p) => (
              <th key={p} className="th">
                {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const def = r.formula ? `${r.definition} Formula: ${r.formula}` : r.definition;
            return (
              <tr key={r.id}>
                <td
                  className={`td td-left sticky left-0 z-10 bg-terminal-panel ${
                    r.emphasis === 'total' ? 'text-terminal-orange' : 'text-terminal-muted'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="num text-terminal-dim w-3 shrink-0"
                      title={r.kind === 'formula' ? 'Calculated by the engine' : 'Input value — sourced exactly as the classification badge states'}
                    >
                      {r.kind === 'formula' ? 'ƒ' : '•'}
                    </span>
                    <span className="font-sans text-[11px] whitespace-normal">{r.label}</span>
                    <InfoDot content={def} />
                    {r.basis && (
                      <span className="num text-[9px] text-terminal-dim border border-terminal-border px-1 shrink-0">
                        {r.basis}
                      </span>
                    )}
                  </span>
                </td>
                {periods.map((p) => {
                  const v = r.values[p];
                  const text = fmtValue(v, r.format ?? 'num', f, r.pctDecimals);
                  const cls = v == null || !Number.isFinite(v) ? 'text-terminal-dim' : '';
                  const sub = r.sub?.[p];
                  return (
                    <td key={p} className={`td ${r.emphasis === 'total' ? 'font-semibold' : ''}`}>
                      <span className={cls}>{text}</span>
                      {sub != null && sub !== '' && (
                        <span className="block text-[10px] text-terminal-dim num">{sub}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Legend rendered above each grid. */
export function GridLegend({ extra }: { extra?: string }) {
  return (
    <div className="text-[10px] text-terminal-dim mb-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
      <span>
        <span className="num">ƒ</span> calculated by the engine
      </span>
      <span>
        <span className="num">•</span> input value
      </span>
      <span>USD millions unless stated · negatives in (parentheses)</span>
      {extra && <span>{extra}</span>}
    </div>
  );
}
