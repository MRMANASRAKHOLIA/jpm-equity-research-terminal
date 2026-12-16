import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, Download } from 'lucide-react';
import type { DataClassification, FiscalPeriod, StatementRow, StatementType } from '../../types';
import { periodType } from '../../types';
import { useFormat } from '../../store/useModel';
import { exportStatementCsv, exportStatementXlsx } from '../../data/exports/exporters';
import ClassificationBadge from '../ui/ClassificationBadge';

interface StatementTableProps {
  rows: StatementRow[];
  periods: FiscalPeriod[];
  type: StatementType;
  exportName: string;
  classificationOf?: (rowId: string) => DataClassification | undefined;
  sourceNote?: string;
}

const PERIOD_COLOR: Record<string, string> = {
  ACTUAL: 'text-terminal-muted',
  ESTIMATE: 'text-terminal-orange',
  FORECAST: 'text-terminal-blue',
};

export default function StatementTable({
  rows,
  periods,
  type,
  exportName,
  classificationOf,
  sourceNote,
}: StatementTableProps) {
  const f = useFormat();
  const [expanded, setExpanded] = useState<string | null>(null);

  const formatCell = (row: StatementRow, value: number | undefined): string => {
    if (value == null || !Number.isFinite(value)) return '—';
    if (row.unit === 'EPS') return f.usd(value);
    if (row.unit === 'SHARES_M') return f.num(value, { decimals: 1 });
    if (row.unit === 'RATIO_PCT') return `${value.toFixed(2)}%`;
    return f.num(value, { decimals: row.id.includes('Eps') ? 2 : undefined });
  };

  const meta = [
    'JR TERMINAL — JPMorgan Chase & Co. (independent educational build)',
    sourceNote ?? 'Demonstration dataset unless noted — see Data Sources page.',
    `Exported ${new Date().toISOString().slice(0, 10)}`,
  ];

  const isCheckRow = rows.some((r) => r.id === 'balanceCheck');

  return (
    <div className="flex flex-col min-w-0">
      <div className="flex items-center gap-2 px-1 pb-2 flex-wrap">
        <span className="text-[10px] text-terminal-dim uppercase tracking-wider">Legend</span>
        <span className="text-[10px] text-terminal-muted">
          <span className="text-terminal-orange">ƒ</span> formula
        </span>
        <span className="text-[10px] text-terminal-muted">
          <span className="text-terminal-dim">•</span> input
        </span>
        <span className="text-[10px] text-terminal-muted">negatives in (parentheses)</span>
        <div className="ml-auto flex items-center gap-1.5">
          <button className="btn" onClick={() => exportStatementCsv(rows, periods, exportName, meta)}>
            <Download size={11} /> CSV
          </button>
          <button className="btn" onClick={() => exportStatementXlsx(rows, periods, exportName, meta)}>
            <Download size={11} /> XLSX
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border border-terminal-border">
        <table className="w-full border-collapse min-w-max">
          <thead>
            <tr>
              <th className="th text-left sticky left-0 z-20 bg-terminal-bg2 min-w-[260px]">
                {type === 'income' ? 'Income statement' : type === 'balance' ? 'Balance sheet' : 'Cash flow statement'} (USD m)
              </th>
              {periods.map((p) => (
                <th key={p} className="th min-w-[110px]">
                  <div className="num text-terminal-text">{p}</div>
                  <div className={`text-[9px] ${PERIOD_COLOR[periodType(p)]}`}>{periodType(p)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isOpen = expanded === row.id;
              const cls = classificationOf?.(row.id);
              const checkBad =
                row.id === 'balanceCheck' &&
                periods.some((p) => {
                  const v = row.values[p];
                  return v != null && Math.abs(v) > 1;
                });
              return (
                <Fragment key={row.id}>
                  <tr
                    className={`hover:bg-terminal-hover cursor-pointer ${
                      row.emphasis === 'total' ? 'bg-terminal-bg2' : ''
                    } ${checkBad ? 'bg-[#2a0d0d]' : ''}`}
                    onClick={() => setExpanded(isOpen ? null : row.id)}
                  >
                    <td
                      className={`td td-left sticky left-0 z-10 ${
                        row.emphasis === 'total'
                          ? 'font-semibold text-terminal-text bg-terminal-bg2'
                          : row.emphasis === 'subtotal'
                            ? 'text-terminal-text bg-terminal-panel'
                            : 'text-terminal-muted bg-terminal-panel'
                      }`}
                      title={row.formula}
                    >
                      <span className="flex items-center gap-1.5">
                        {isOpen ? (
                          <ChevronDown size={11} className="text-terminal-dim shrink-0" />
                        ) : (
                          <ChevronRight size={11} className="text-terminal-dim shrink-0" />
                        )}
                        {row.kind === 'formula' ? (
                          <span className="text-terminal-orange text-[10px] w-2.5 shrink-0">ƒ</span>
                        ) : (
                          <span className="text-terminal-dim text-[10px] w-2.5 shrink-0">•</span>
                        )}
                        <span className={row.emphasis === 'total' ? 'font-semibold' : ''}>{row.label}</span>
                        {row.group && row.emphasis === 'total' && (
                          <span className="text-[9px] text-terminal-dim ml-1">{row.group}</span>
                        )}
                      </span>
                    </td>
                    {periods.map((p) => (
                      <td
                        key={p}
                        className={`td ${
                          row.emphasis === 'total' ? 'font-semibold text-terminal-text' : 'text-terminal-text'
                        } ${row.kind === 'formula' ? 'bg-terminal-bg2/40' : ''}`}
                        title={`${row.label} · ${p} · ${row.kind === 'formula' ? 'calculated: ' + (row.formula ?? 'formula') : 'input value'}`}
                      >
                        {formatCell(row, row.values[p])}
                      </td>
                    ))}
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={periods.length + 1} className="px-3 py-2 bg-terminal-bg2 border-b border-terminal-border">
                        <div className="flex flex-wrap items-start gap-x-6 gap-y-1 text-[11px]">
                          <span>
                            <span className="label-xs mr-1">Type</span>
                            <span className={row.kind === 'formula' ? 'text-terminal-orange' : 'text-terminal-muted'}>
                              {row.kind === 'formula' ? 'MODEL_CALCULATED' : 'INPUT'}
                            </span>
                          </span>
                          {row.formula && (
                            <span>
                              <span className="label-xs mr-1">Formula</span>
                              <span className="num text-terminal-text">{row.formula}</span>
                            </span>
                          )}
                          {row.unit && (
                            <span>
                              <span className="label-xs mr-1">Unit</span>
                              <span className="num text-terminal-text">{row.unit}</span>
                            </span>
                          )}
                          {cls && (
                            <span>
                              <span className="label-xs mr-1">Classification</span>
                              <ClassificationBadge classification={cls} small />
                            </span>
                          )}
                          {row.note && (
                            <span className="text-terminal-muted basis-full">
                              <span className="label-xs mr-1">Note</span>
                              {row.note}
                            </span>
                          )}
                          <span className="text-terminal-dim basis-full">
                            Values in USD millions unless stated. Click the row again to collapse.
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {isCheckRow && (
        <p className="text-[10px] text-terminal-dim mt-1.5">
          Balance check row: a value greater than ±1 USD m indicates the sheet does not balance.
        </p>
      )}
      {sourceNote && (
        <p className="text-[10px] text-terminal-dim mt-1.5">{sourceNote}</p>
      )}
    </div>
  );
}
