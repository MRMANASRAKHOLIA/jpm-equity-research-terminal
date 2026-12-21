import { useEffect, useRef, useState } from 'react';
import type { DataClassification, FiscalPeriod } from '../../types';
import { computeChange } from '../../utils/format';
import { useFormat } from '../../store/useModel';
import { InfoDot } from './Tooltip';
import ClassificationBadge from './ClassificationBadge';

export type KpiFormat = 'num' | 'pct' | 'usd' | 'mult';

interface KpiCardProps {
  label: string;
  definition: string;
  value: number | null;
  previous?: number | null;
  period: FiscalPeriod;
  previousPeriod?: FiscalPeriod;
  format?: KpiFormat;
  source?: string;
  classification?: DataClassification;
  /** For ratios where the raw value is already a percentage number (e.g. 13.2). */
  percentPoints?: boolean;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Animated numeric read-out. Counts toward the new value on change with an
 * ease-out curve, but snaps instantly for reduced-motion users or null values.
 */
function useAnimatedNumber(target: number | null, format: (v: number) => string) {
  const [shown, setShown] = useState<string>(() => (target == null ? '—' : format(target)));
  const fromRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    if (target == null) {
      setShown('—');
      return;
    }
    const final = format(target);
    if (prefersReducedMotion()) {
      setShown(final);
      fromRef.current = target;
      return;
    }
    const from = Number.isFinite(fromRef.current) ? fromRef.current : target;
    if (from === target) {
      setShown(final);
      return;
    }
    const start = performance.now();
    const dur = 560;
    cancelAnimationFrame(rafRef.current);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (target - from) * eased;
      setShown(t >= 1 ? final : format(v));
      if (t < 1) rafRef.current = requestAnimationFrame(step);
      else fromRef.current = target;
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return shown;
}

export default function KpiCard({
  label,
  definition,
  value,
  previous,
  period,
  previousPeriod,
  format = 'num',
  source,
  classification,
  percentPoints = false,
}: KpiCardProps) {
  const f = useFormat();
  const { abs, pct } = computeChange(value, previous);

  const render = (v: number | null | undefined): string => {
    if (v == null) return '—';
    if (format === 'pct') return percentPoints ? `${v.toFixed(f.options.pctDecimals ?? 1)}%` : f.pct(v);
    if (format === 'usd') return f.usd(v);
    if (format === 'mult') return f.mult(v);
    return f.num(v);
  };

  const shown = useAnimatedNumber(value, render);

  const dir =
    abs == null ? 'text-terminal-dim' : abs > 0 ? 'pos' : abs < 0 ? 'neg' : 'text-terminal-muted';

  return (
    <div className="group panel p-2.5 flex flex-col gap-1.5 min-w-0 transition-all duration-200 hover:-translate-y-px hover:border-terminal-edge hover:shadow-panel">
      <div className="flex items-start justify-between gap-1">
        <span className="text-[9.5px] font-medium uppercase tracking-[0.14em] text-terminal-muted leading-tight">
          {label}
        </span>
        <InfoDot content={definition} />
      </div>

      <div
        className="num text-[20px] leading-none text-terminal-text truncate tabular-nums"
        title={render(value)}
      >
        {shown}
      </div>

      <div className="flex items-center gap-1.5 text-[10px] num tabular-nums">
        <span className="text-terminal-dim truncate">
          {previousPeriod ?? 'prev'}: {render(previous)}
        </span>
        {abs != null && (
          <span className={`ml-auto shrink-0 ${dir}`}>
            {abs > 0 ? '▲' : abs < 0 ? '▼' : '▪'} {render(abs)}
          </span>
        )}
        {pct != null && (
          <span className={`shrink-0 ${dir}`}>
            {pct > 0 ? '+' : ''}
            {(pct * 100).toFixed(1)}%
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-terminal-border/70">
        <span className="num text-[9px] text-terminal-dim">{period}</span>
        <div className="flex items-center gap-1 min-w-0">
          {source && (
            <span className="text-[9px] text-terminal-dim truncate max-w-[86px]" title={source}>
              {source}
            </span>
          )}
          {classification && <ClassificationBadge classification={classification} small />}
        </div>
      </div>
    </div>
  );
}
