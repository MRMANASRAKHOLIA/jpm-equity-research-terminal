/**
 * Financial Statements (route "/statements") — income statement, balance sheet
 * and cash flow across multiple periods, built with buildStatementRows() and
 * rendered by the shared StatementTable (sticky column, ƒ/input markers,
 * expandable notes, CSV/XLSX export).
 */
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import EmptyState from '../../components/ui/EmptyState';
import StatementTable from '../../components/tables/StatementTable';
import { useFormat, useModel } from '../../store/useModel';
import { useStore } from '../../store/useStore';
import { buildStatementRows } from '../../data/statementRows';
import {
  ACTUAL_PERIODS,
  ALL_PERIODS,
  DISCLAIMER,
  ESTIMATE_PERIODS,
  periodType,
  type DataClassification,
  type FiscalPeriod,
  type StatementRow,
  type StatementType,
} from '../../types';

/* ------------------------------------------------------------------ */
/* Period presets & tab helpers                                        */
/* ------------------------------------------------------------------ */

type Preset = 'actual' | 'estimate' | 'all';

const PRESETS: { id: Preset; label: string; periods: FiscalPeriod[] }[] = [
  { id: 'actual', label: 'ACTUAL ONLY (FY2021–FY2025)', periods: ACTUAL_PERIODS },
  {
    id: 'estimate',
    label: 'ACTUAL + ESTIMATE (+FY2026E)',
    periods: [...ACTUAL_PERIODS, ...ESTIMATE_PERIODS],
  },
  { id: 'all', label: 'ALL (incl. forecast FY2027E–FY2031E)', periods: ALL_PERIODS },
];

const TABS: StatementType[] = ['income', 'balance', 'cashflow'];

const TAB_LABEL: Record<StatementType, string> = {
  income: 'Income statement',
  balance: 'Balance sheet',
  cashflow: 'Cash flow',
};

/** Statement row ids that do not match the PeriodInputs key they read. */
const ROW_INPUT_ALIAS: Record<string, string> = { cfProvision: 'provisionForCreditLosses' };

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function FinancialStatementsPage() {
  const model = useModel();
  const f = useFormat();
  const selectedPeriod = useStore((s) => s.selectedPeriod);
  const [params, setParams] = useSearchParams();

  /* --- Tab (?tab=income|balance|cashflow, default income) --- */
  const rawTab = params.get('tab');
  const tab: StatementType = rawTab === 'balance' || rawTab === 'cashflow' ? rawTab : 'income';

  const goTab = (t: StatementType): void => {
    const next = new URLSearchParams(params);
    next.set('tab', t);
    setParams(next);
  };

  /* --- Period selection (default honours store.selectedPeriod) --- */
  const [presetId, setPresetId] = useState<Preset>(() =>
    periodType(selectedPeriod) === 'FORECAST' ? 'all' : 'estimate',
  );
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[1];
  const periods = useMemo(
    () => preset.periods.filter((p) => model.resolved[p] != null),
    [preset, model],
  );

  /* --- Multi-period rows --- */
  const rows = useMemo(() => {
    const merged: StatementRow[] = [];
    const byId = new Map<string, StatementRow>();
    for (const p of periods) {
      const resolved = model.resolved[p];
      if (!resolved) continue;
      const built = buildStatementRows(tab, {
        period: p,
        inputs: resolved.inputs,
        derived: resolved.derived,
        classifications: resolved.classifications,
      });
      for (const row of built) {
        const existing = byId.get(row.id);
        if (existing) {
          existing.values = { ...existing.values, ...row.values };
        } else {
          const copy: StatementRow = { ...row, values: { ...row.values } };
          byId.set(row.id, copy);
          merged.push(copy);
        }
      }
    }
    return merged;
  }, [model, tab, periods]);

  /**
   * Formula rows are always MODEL_CALCULATED. Input rows show the
   * classification shared by every selected period; when the selected periods
   * disagree the value is reported as MODEL_CALCULATED rather than claiming a
   * single provenance. (Explained in the legend line under the table.)
   */
  const classificationOf = useCallback(
    (rowId: string): DataClassification | undefined => {
      const row = rows.find((r) => r.id === rowId);
      if (!row) return undefined;
      if (row.kind === 'formula') return 'MODEL_CALCULATED';
      const inputId = ROW_INPUT_ALIAS[rowId] ?? rowId;
      const classes = new Set<DataClassification>();
      for (const p of periods) {
        const c = model.resolved[p]?.classifications[inputId];
        if (c) classes.add(c);
      }
      if (classes.size === 1) return Array.from(classes)[0];
      if (classes.size > 1) return 'MODEL_CALCULATED';
      return undefined;
    },
    [rows, periods, model],
  );

  /* --- Derived extras --- */
  const balanceChecks = useMemo(
    () =>
      periods.map((p) => {
        const b = model.resolved[p]?.derived.balance;
        return { period: p, balanced: b?.isBalanced ?? true, imbalance: b?.imbalance ?? 0 };
      }),
    [periods, model],
  );
  const unbalanced = balanceChecks.filter((c) => !c.balanced);

  const latestPeriod = periods.length > 0 ? periods[periods.length - 1] : null;
  const latest = latestPeriod ? model.resolved[latestPeriod] : null;
  const ppnr = latest?.derived.income.preProvisionNetRevenue ?? null;

  const tieOut = useMemo(() => {
    if (!latestPeriod || !latest) return null;
    const netChange = latest.derived.cashflow.netChangeInCash;
    const idx = model.order.indexOf(latestPeriod);
    if (idx <= 0) return { period: latestPeriod, netChange, delta: null, diff: null };
    const prev = model.resolved[model.order[idx - 1]];
    if (!prev) return { period: latestPeriod, netChange, delta: null, diff: null };
    const cashNow = latest.inputs.cashAndDueFromBanks + latest.inputs.depositsWithBanks;
    const cashPrev = prev.inputs.cashAndDueFromBanks + prev.inputs.depositsWithBanks;
    const delta = cashNow - cashPrev;
    return { period: latestPeriod, netChange, delta, diff: netChange - delta };
  }, [latestPeriod, latest, model]);

  const hasForecast = periods.some((p) => periodType(p) === 'FORECAST');

  return (
    <div>
      <PageHeader
        index="02"
        title="Financial Statements"
        subtitle={`Income statement, balance sheet and cash flow with formula/input identification · ${preset.label} · ${periods.length} periods`}
        actions={
          <div className="flex items-center gap-1.5">
            {TABS.map((t) => (
              <button
                key={t}
                className={`btn ${tab === t ? 'btn-active' : ''}`}
                onClick={() => goTab(t)}
              >
                {TAB_LABEL[t]}
              </button>
            ))}
          </div>
        }
      />

      <div className="p-4 space-y-3">
        {/* Period selection */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="label-xs mr-1">Periods</span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              className={`btn ${presetId === p.id ? 'btn-active' : ''}`}
              onClick={() => setPresetId(p.id)}
            >
              {p.label}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-terminal-dim num">
            store period: <span className="text-terminal-orange">{selectedPeriod}</span>
          </span>
        </div>

        {periods.length === 0 ? (
          <EmptyState
            title="No periods available"
            message="No fiscal periods are resolved in the model. Import observations or reset the model on the Settings page, then reload this view."
          />
        ) : (
          <>
            {/* Balance-sheet checks */}
            {tab === 'balance' && (
              <>
                {unbalanced.length > 0 && (
                  <div className="border border-terminal-neg/60 bg-[#2a0d0d] px-3 py-2 text-[11px] text-terminal-neg">
                    <span className="num uppercase tracking-wider">Out of balance</span>{' '}
                    <span className="num">
                      {unbalanced
                        .map((c) => `${c.period}: ±${f.num(Math.abs(c.imbalance))} USD m`)
                        .join(' · ')}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="label-xs mr-1">Balance check</span>
                  {balanceChecks.map((c) => (
                    <span
                      key={c.period}
                      className={`num border px-1.5 py-0.5 text-[10px] ${
                        c.balanced
                          ? 'border-terminal-pos/60 text-terminal-pos'
                          : 'border-terminal-neg/60 text-terminal-neg'
                      }`}
                    >
                      {c.period} ·{' '}
                      {c.balanced
                        ? 'BALANCED'
                        : `OUT OF BALANCE: ±${f.num(Math.abs(c.imbalance))} USD m`}
                    </span>
                  ))}
                </div>
              </>
            )}

            {/* Income-statement extras */}
            {tab === 'income' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="label-xs mr-1">Efficiency ratio</span>
                {periods.map((p) => (
                  <span
                    key={p}
                    className="num border border-terminal-border bg-terminal-bg2 px-1.5 py-0.5 text-[10px] text-terminal-text"
                    title="Total noninterest expense ÷ total net revenue (lower is better)."
                  >
                    {p} {f.pct(model.resolved[p]?.derived.income.efficiencyRatio ?? null)}
                  </span>
                ))}
                <span className="label-xs ml-3 mr-1">PPNR ({latestPeriod})</span>
                <span
                  className="num border border-terminal-border bg-terminal-bg2 px-1.5 py-0.5 text-[10px] text-terminal-text"
                  title="Pre-provision net revenue = total net revenue − total noninterest expense."
                >
                  {f.num(ppnr)} USD m
                </span>
              </div>
            )}

            {/* Cash-flow tie-out */}
            {tab === 'cashflow' && tieOut && (
              <div className="flex flex-wrap items-center gap-2 border border-terminal-border bg-terminal-bg2 px-3 py-2 text-[11px]">
                <span className="label-xs">Tie-out ({tieOut.period})</span>
                {tieOut.diff == null || tieOut.delta == null ? (
                  <span className="num text-terminal-muted">
                    Net change in cash {f.num(tieOut.netChange)} USD m · no prior period available for
                    the balance-sheet cash delta
                  </span>
                ) : (
                  <>
                    <span className="num text-terminal-muted">
                      Net change in cash {f.num(tieOut.netChange)} USD m vs balance-sheet cash delta{' '}
                      {f.num(tieOut.delta)} USD m
                    </span>
                    <span
                      className={`num ${
                        Math.abs(tieOut.diff) <= 1 ? 'text-terminal-pos' : 'text-terminal-orange'
                      }`}
                    >
                      {Math.abs(tieOut.diff) <= 1
                        ? 'TIES (±1 USD m)'
                        : `DIFF ${f.num(tieOut.diff)} USD m`}
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Forecast honesty note */}
            {hasForecast && (
              <p className="border border-terminal-blue/40 px-3 py-2 text-[10px] text-terminal-blue">
                Forecast periods (FY2027E–FY2031E) are model output generated from the editable
                assumptions on the Forecast page — not reported or analyst-estimated company figures.
              </p>
            )}

            <Panel
              title={TAB_LABEL[tab]}
              description="Click any row to expand its formula, unit, classification and notes. Export to CSV/XLSX from the table toolbar."
              meta={`${periods.length} periods · USD m`}
            >
              <StatementTable
                rows={rows}
                periods={periods}
                type={tab}
                exportName={`JPM-${tab}-${preset.id}`}
                classificationOf={classificationOf}
                sourceNote="Demonstration values unless marked REPORTED/USER — see Data Sources"
              />
              <p className="text-[10px] text-terminal-dim mt-1.5">
                Classification legend: formula rows (ƒ) are MODEL_CALCULATED; input rows (•) show the
                classification shared by all selected periods, or MODEL_CALCULATED when the selected
                periods disagree.
              </p>
              <p className="text-[10px] text-terminal-dim mt-1">{DISCLAIMER}</p>
            </Panel>
          </>
        )}
      </div>
    </div>
  );
}
