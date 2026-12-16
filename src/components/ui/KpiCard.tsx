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

  const dir = abs == null ? '' : abs > 0 ? 'pos' : abs < 0 ? 'neg' : 'text-terminal-muted';

  return (
    <div className="panel p-2.5 flex flex-col gap-1 min-w-0 hover:bg-terminal-hover transition-colors">
      <div className="flex items-start justify-between gap-1">
        <span className="text-[10px] uppercase tracking-wider text-terminal-muted leading-tight">
          {label}
        </span>
        <InfoDot content={definition} />
      </div>

      <div className="num text-[19px] leading-none text-terminal-text truncate" title={render(value)}>
        {render(value)}
      </div>

      <div className="flex items-center gap-2 text-[10px] num">
        <span className="text-terminal-dim">
          {previousPeriod ?? 'prev'}: {render(previous)}
        </span>
        {abs != null && (
          <span className={`ml-auto ${dir}`}>
            {abs > 0 ? '+' : ''}
            {render(abs)}
          </span>
        )}
        {pct != null && (
          <span className={dir}>
            ({pct > 0 ? '+' : ''}
            {(pct * 100).toFixed(1)}%)
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-1 pt-1 border-t border-terminal-border/70">
        <span className="num text-[9px] text-terminal-dim">{period}</span>
        <div className="flex items-center gap-1 min-w-0">
          {source && (
            <span className="text-[9px] text-terminal-dim truncate max-w-[90px]" title={source}>
              {source}
            </span>
          )}
          {classification && <ClassificationBadge classification={classification} small />}
        </div>
      </div>
    </div>
  );
}
