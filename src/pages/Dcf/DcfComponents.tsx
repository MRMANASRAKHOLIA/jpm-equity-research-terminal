/**
 * Shared building blocks for the DCF page: compact editable grid cells,
 * heat-tinted sensitivity matrices with CSV export, stat tiles and the
 * terminal-value contribution bar.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { InfoDot } from '../../components/ui/Tooltip';
import { exportGridCsv } from '../../data/exports/exporters';
import type { SensitivityMatrix } from '../../engine/sensitivity';

/* ------------------------------------------------------------------ */
/* Editable grid cell                                                  */
/* ------------------------------------------------------------------ */

interface CellInputProps {
  value: number;
  onCommit: (v: number) => void;
  /** Store/display as a percentage (0.045 ↔ 4.5). */
  percent?: boolean;
  min?: number;
  max?: number;
  ariaLabel: string;
}

/** Compact input used inside dense assumption grids. Commits on blur/Enter. */
export function CellInput({ value, onCommit, percent = false, min = -1000, max = 1000000, ariaLabel }: CellInputProps) {
  const render = (v: number): string => String(percent ? +(v * 100).toFixed(4) : v);
  const [text, setText] = useState(render(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(render(value));
    setInvalid(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, percent]);

  const revert = () => {
    setInvalid(true);
    setText(render(value));
    window.setTimeout(() => setInvalid(false), 1400);
  };

  const commit = () => {
    const n = Number(text.replace(/[%,$\s]/g, ''));
    if (!Number.isFinite(n) || n < min || n > max) {
      revert();
      return;
    }
    setInvalid(false);
    const next = percent ? n / 100 : n;
    if (next !== value) onCommit(next);
    else setText(render(value));
  };

  return (
    <input
      className={`input w-full text-right num text-[11px] h-6 px-1 ${
        invalid ? 'border-terminal-neg text-terminal-neg' : ''
      }`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          setText(render(value));
          (e.target as HTMLInputElement).blur();
        }
      }}
      inputMode="decimal"
      aria-label={ariaLabel}
      title={invalid ? 'Invalid value — reverted' : ariaLabel}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Stat tile (dashboard)                                               */
/* ------------------------------------------------------------------ */

interface StatTileProps {
  label: string;
  value: string;
  definition: string;
  note?: ReactNode;
  tone?: 'default' | 'pos' | 'neg' | 'warn';
}

export function StatTile({ label, value, definition, note, tone = 'default' }: StatTileProps) {
  const toneClass =
    tone === 'pos' ? 'text-terminal-pos' : tone === 'neg' ? 'text-terminal-neg' : tone === 'warn' ? 'text-terminal-orange' : 'text-terminal-text';
  return (
    <div className="panel p-2.5 flex flex-col gap-1 min-w-0 hover:bg-terminal-hover transition-colors">
      <div className="flex items-start justify-between gap-1">
        <span className="text-[10px] uppercase tracking-wider text-terminal-muted leading-tight">{label}</span>
        <InfoDot content={definition} />
      </div>
      <div className={`num text-[18px] leading-none truncate ${toneClass}`} title={value}>
        {value}
      </div>
      <div className="text-[9px] num text-terminal-dim pt-1 border-t border-terminal-border/70 truncate">{note ?? '—'}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heat-tinted sensitivity grid                                         */
/* ------------------------------------------------------------------ */

interface SensitivityGridProps {
  title: string;
  description: string;
  matrix: SensitivityMatrix;
  formatCell: (v: number) => string;
  formatY?: (v: number) => string;
  formatX?: (v: number) => string;
  exportName: string;
  /** Tooltip for null cells (e.g. "WACC ≤ g"). */
  nullReason?: string;
}

export function SensitivityGrid({
  title,
  description,
  matrix,
  formatCell,
  formatY,
  formatX,
  exportName,
  nullReason = 'Not computable for this combination of inputs.',
}: SensitivityGridProps) {
  const flat = matrix.cells.flat().filter((v): v is number => v != null && Number.isFinite(v));
  const min = flat.length ? Math.min(...flat) : 0;
  const max = flat.length ? Math.max(...flat) : 1;
  const span = max - min || 1;

  const tint = (v: number): string => {
    const norm = (v - min) / span; // 0..1
    return `rgba(255, 153, 0, ${(0.04 + norm * 0.3).toFixed(3)})`;
  };

  const fy = formatY ?? ((v: number) => String(v));
  const fx = formatX ?? ((v: number) => String(v));

  const onExport = () => {
    const columns = [{ key: 'axis', label: `${matrix.yLabel} \\ ${matrix.xLabel}` }, ...matrix.xValues.map((x, i) => ({ key: `x${i}`, label: fx(x) }))];
    const rows = matrix.yValues.map((y, yi) => {
      const row: Record<string, unknown> = { axis: fy(y) };
      matrix.xValues.forEach((_, xi) => {
        const cell = matrix.cells[yi]?.[xi];
        row[`x${xi}`] = cell == null ? 'n/a' : formatCell(cell);
      });
      return row;
    });
    exportGridCsv(`${exportName}.csv`, columns, rows, [
      'JR TERMINAL — DCF sensitivity (all cells recalculated from model formulas)',
      `${matrix.yLabel} (rows) vs ${matrix.xLabel} (columns)`,
    ]);
  };

  return (
    <div className="panel flex flex-col min-w-0">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-terminal-border">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-terminal-orange">{title}</h3>
        <span className="tt" tabIndex={0} aria-label={description}>
          <span className="text-[10px] text-terminal-dim border border-terminal-border w-3.5 h-3.5 inline-flex items-center justify-center cursor-help">?</span>
          <span className="tt-body">{description}</span>
        </span>
        <button className="btn ml-auto" onClick={onExport} title="Export this grid as CSV">
          <Download size={11} /> CSV
        </button>
      </div>
      <div className="p-2 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="th text-left whitespace-nowrap text-[9px]">{matrix.yLabel} ↓ / {matrix.xLabel} →</th>
              {matrix.xValues.map((x) => (
                <th key={x} className="th text-right num whitespace-nowrap">{fx(x)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.yValues.map((y, yi) => (
              <tr key={y}>
                <td className="td num text-left whitespace-nowrap text-terminal-muted">{fy(y)}</td>
                {matrix.xValues.map((x, xi) => {
                  const cell = matrix.cells[yi]?.[xi];
                  return (
                    <td
                      key={x}
                      className="td num text-right whitespace-nowrap"
                      style={cell != null ? { backgroundColor: tint(cell) } : undefined}
                      title={cell == null ? undefined : `${matrix.yLabel} ${fy(y)} · ${matrix.xLabel} ${fx(x)} → ${formatCell(cell)}`}
                    >
                      {cell == null ? (
                        <span className="text-terminal-dim" title={nullReason}>
                          n/a
                        </span>
                      ) : (
                        formatCell(cell)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center gap-2 mt-2 text-[9px] text-terminal-dim num">
          <span>scale</span>
          <span className="h-2 w-16 border border-terminal-border" style={{ background: 'linear-gradient(90deg, rgba(255,153,0,0.04), rgba(255,153,0,0.34))' }} />
          <span>{formatCell(min)} → {formatCell(max)}</span>
          <span className="ml-auto">· n/a = invalid combination (e.g. WACC ≤ g)</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Terminal value contribution bar                                     */
/* ------------------------------------------------------------------ */

export function ContributionBar({ explicit, terminal }: { explicit: number; terminal: number }) {
  const total = explicit + terminal;
  const ePct = total > 0 ? (explicit / total) * 100 : 0;
  const tPct = total > 0 ? (terminal / total) * 100 : 0;
  return (
    <div className="w-full">
      <div className="flex h-7 w-full border border-terminal-border overflow-hidden">
        <div
          className="h-full flex items-center justify-center"
          style={{ width: `${ePct}%`, background: 'rgba(66,165,245,0.35)' }}
          title={`Explicit forecast: ${ePct.toFixed(1)}%`}
        >
          <span className="num text-[9px] text-terminal-blue whitespace-nowrap">{ePct >= 12 ? `${ePct.toFixed(1)}%` : ''}</span>
        </div>
        <div
          className="h-full flex items-center justify-center"
          style={{ width: `${tPct}%`, background: 'rgba(255,153,0,0.35)' }}
          title={`Terminal value: ${tPct.toFixed(1)}%`}
        >
          <span className="num text-[9px] text-terminal-orange whitespace-nowrap">{tPct >= 12 ? `${tPct.toFixed(1)}%` : ''}</span>
        </div>
      </div>
      <div className="flex justify-between mt-1 text-[9px] num">
        <span className="text-terminal-blue">■ Explicit forecast FCFF {ePct.toFixed(1)}%</span>
        <span className="text-terminal-orange">■ Terminal value {tPct.toFixed(1)}%</span>
      </div>
    </div>
  );
}
