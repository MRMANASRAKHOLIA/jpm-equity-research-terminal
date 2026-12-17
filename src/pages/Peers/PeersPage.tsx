/**
 * Comparable companies module (route /peers).
 *
 * Peer universe is names only (JPM, BAC, C, WFC, GS, MS) — this build ships
 * no peer financial figures. Peer numbers exist only when the user imports a
 * CSV/XLSX file or enters them manually. JPM's own row is computed from the
 * model (and the user-configured market price), never hard-coded.
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import EmptyState from '../../components/ui/EmptyState';
import ChartCard from '../../components/charts/ChartCard';
import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_PROPS } from '../../components/charts/chartTheme';
import SortableTable, { type Column } from '../../components/tables/SortableTable';
import { useFormat, useModel } from '../../store/useModel';
import { useStore, selectMergedPeers, type PeerEntry } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { computeMultiple } from '../../engine/relativeValuation';
import { computeRotce } from '../../engine/incomeStatement';
import { computeGrowth } from '../../engine/bankingMetrics';
import { buildImportPreview, previewToObservations, readSpreadsheet } from '../../data/imports/parseImport';
import { UNIT_VALUES, type ImportPreview, type RawImportRecord } from '../../data/schemas/importSchema';
import { fmtPctPoints } from '../../utils/format';
import { ALL_PERIODS, DISCLAIMER, type FinancialObservation, type Unit } from '../../types';

/* ------------------------------------------------------------------ */
/* Universe & metric catalogue (names + definitions only — no figures) */
/* ------------------------------------------------------------------ */

const SUBJECT = { ticker: 'JPM', name: 'JPMorgan Chase & Co.' };

const PEER_UNIVERSE: { ticker: string; name: string }[] = [
  { ticker: 'BAC', name: 'Bank of America' },
  { ticker: 'C', name: 'Citigroup' },
  { ticker: 'WFC', name: 'Wells Fargo' },
  { ticker: 'GS', name: 'Goldman Sachs' },
  { ticker: 'MS', name: 'Morgan Stanley' },
];

const universeName = (ticker: string): string =>
  PEER_UNIVERSE.find((u) => u.ticker === ticker)?.name ?? (ticker === SUBJECT.ticker ? SUBJECT.name : ticker);

type MetricUnit = 'money' | 'usd' | 'mult' | 'pct';

interface PeerMetricDef {
  id: string;
  label: string;
  unit: MetricUnit;
  def: string;
}

/** Curated peer metric list used by the manual-entry form and the chart. */
const PEER_METRICS: PeerMetricDef[] = [
  { id: 'marketCap', label: 'Market cap', unit: 'money', def: 'Market capitalisation of common equity (USD millions).' },
  { id: 'revenue', label: 'Revenue', unit: 'money', def: 'Total net revenue for the period (USD millions).' },
  { id: 'netIncome', label: 'Net income', unit: 'money', def: 'Net income for the period (USD millions).' },
  { id: 'eps', label: 'EPS', unit: 'usd', def: 'Earnings per share, diluted (USD).' },
  { id: 'pe', label: 'P/E', unit: 'mult', def: 'Price ÷ earnings per share. When absent, market cap ÷ net income is used.' },
  { id: 'pb', label: 'P/B', unit: 'mult', def: 'Price ÷ book value per share.' },
  { id: 'ptbv', label: 'P/TBV', unit: 'mult', def: 'Price ÷ tangible book value per share.' },
  { id: 'roe', label: 'ROE', unit: 'pct', def: 'Return on common equity (percent, as imported).' },
  { id: 'rotce', label: 'ROTCE', unit: 'pct', def: 'Return on tangible common equity (percent, as imported).' },
  { id: 'cet1', label: 'CET1 ratio', unit: 'pct', def: 'Common Equity Tier 1 capital ratio (percent, as imported).' },
  { id: 'revenueGrowth', label: 'Revenue growth', unit: 'pct', def: 'Year-over-year total revenue growth (percent, as imported).' },
];

const METRIC_BY_CURATION: Record<string, PeerMetricDef> = Object.fromEntries(
  PEER_METRICS.map((m) => [m.id, m]),
);

interface PeerRow {
  ticker: string;
  name: string;
  subject: boolean;
  selected: boolean;
  imported: boolean;
  asOf: string | null;
  source: string | null;
  marketCap: number | null;
  revenue: number | null;
  netIncome: number | null;
  eps: number | null;
  roe: number | null;
  rotce: number | null;
  cet1: number | null;
  revenueGrowth: number | null;
  pe: number | null;
  pb: number | null;
  ptbv: number | null;
}

interface DefColumn extends Column<PeerRow> {
  def: string;
}

/** Finite-number guard for imported metrics. */
function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function rowValue(row: PeerRow, metricId: string): number | null {
  return numOrNull((row as unknown as Record<string, unknown>)[metricId]);
}

/** True when the text parses as an absolute http(s) URL. */
function isValidUrl(text: string): boolean {
  try {
    const u = new URL(text);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PeersPage() {
  const model = useModel();
  const f = useFormat();

  const marketPrice = useStore((s) => s.marketPrice);
  const dataSource = useStore((s) => s.dataSource);
  const selectedPeriod = useStore((s) => s.selectedPeriod);
  const peers = useStore(useShallow(selectMergedPeers));
  const includedPeers = useStore((s) => s.includedPeers);
  const togglePeer = useStore((s) => s.togglePeer);
  const upsertPeer = useStore((s) => s.upsertPeer);
  const addObservations = useStore((s) => s.addObservations);

  /* ---------------- JPM row (computed from the model) ---------------- */
  const period = model.resolved[selectedPeriod] ? selectedPeriod : 'FY2025';
  const resolved = model.resolved[period] ?? null;
  const periodIndex = ALL_PERIODS.indexOf(period);
  const prevResolved = periodIndex > 0 ? model.resolved[ALL_PERIODS[periodIndex - 1]] ?? null : null;

  const price = marketPrice.value;
  const revenue = resolved?.derived.income.totalNetRevenue ?? null;
  const prevRevenue = prevResolved?.derived.income.totalNetRevenue ?? null;
  const revenueGrowth = computeGrowth(revenue, prevRevenue);
  const netIncome = resolved?.derived.income.netIncome ?? null;
  const niToCommon = resolved?.derived.income.netIncomeToCommon ?? null;
  const eps = resolved?.derived.income.dilutedEps ?? null;
  const bvps = resolved?.derived.bookValuePerShare ?? null;
  const tbvps = resolved?.derived.tbvps ?? null;
  const tce = resolved?.derived.balance.tangibleCommonEquity ?? null;
  const prevTce = prevResolved?.derived.balance.tangibleCommonEquity ?? null;
  const avgTce = tce != null && prevTce != null ? (tce + prevTce) / 2 : tce;
  const rotce = niToCommon != null && avgTce != null ? computeRotce(niToCommon, avgTce) : null;
  const shares = resolved?.inputs.commonSharesOutstanding ?? null;

  const jpmRow: PeerRow = {
    ticker: SUBJECT.ticker,
    name: SUBJECT.name,
    subject: true,
    selected: false,
    imported: true,
    asOf: marketPrice.asOf,
    source: 'Computed from this model',
    marketCap: price != null && shares != null && shares > 0 ? price * shares : null,
    revenue,
    netIncome,
    eps,
    roe: resolved?.derived.returnOnCommonEquity != null ? resolved.derived.returnOnCommonEquity * 100 : null,
    rotce: rotce != null ? rotce * 100 : null,
    cet1: resolved?.derived.cet1Ratio != null ? resolved.derived.cet1Ratio * 100 : null,
    revenueGrowth: revenueGrowth != null ? revenueGrowth * 100 : null,
    pe: computeMultiple(price, eps),
    pb: computeMultiple(price, bvps),
    ptbv: computeMultiple(price, tbvps),
  };

  /* ---------------- Peer rows (SEC snapshot, overridden by user imports) --- */
  const peerRows: PeerRow[] = PEER_UNIVERSE.map((u) => peers[u.ticker])
    .filter((p): p is PeerEntry => p != null)
    .map((p) => ({
      ticker: p.ticker,
      name: p.name || universeName(p.ticker),
      subject: false,
      selected: includedPeers.includes(p.ticker),
      imported: p.imported,
      asOf: p.asOf ?? null,
      source: p.sourceName ?? null,
      marketCap: numOrNull(p.metrics.marketCap),
      revenue: numOrNull(p.metrics.revenue),
      netIncome: numOrNull(p.metrics.netIncome),
      eps: numOrNull(p.metrics.eps),
      roe: numOrNull(p.metrics.roe),
      rotce: numOrNull(p.metrics.rotce),
      cet1: numOrNull(p.metrics.cet1),
      revenueGrowth: numOrNull(p.metrics.revenueGrowth),
      pe: numOrNull(p.metrics.pe),
      pb: numOrNull(p.metrics.pb),
      ptbv: numOrNull(p.metrics.ptbv),
    }));

  const rows: PeerRow[] = [jpmRow, ...peerRows];
  const importedCount = peerRows.length;

  /* ---------------- Selection ---------------- */
  const universeTickers = PEER_UNIVERSE.map((u) => u.ticker);
  const selectedCount = universeTickers.filter((t) => includedPeers.includes(t)).length;
  const selectAll = () => universeTickers.forEach((t) => !includedPeers.includes(t) && togglePeer(t));
  const clearAll = () => universeTickers.forEach((t) => includedPeers.includes(t) && togglePeer(t));

  /* ---------------- Formatting helpers ---------------- */
  const fmtMoney = (v: number | null) => (v == null ? '—' : f.num(v));
  const fmtUsdPer = (v: number | null) => (v == null ? '—' : f.usd(v));
  const fmtMult = (v: number | null) => (v == null ? '—' : f.mult(v));
  const fmtPctPt = (v: number | null) =>
    v == null ? '—' : fmtPctPoints(v, f.options.pctDecimals ?? 1);
  const fmtByUnit = (v: number | null, unit: MetricUnit): string => {
    if (v == null) return '—';
    if (unit === 'money') return f.num(v);
    if (unit === 'usd') return f.usd(v);
    if (unit === 'mult') return f.mult(v);
    return fmtPctPoints(v, f.options.pctDecimals ?? 1);
  };
  const cellTitle = (row: PeerRow, def: string, hasValue: boolean): string =>
    hasValue ? def : row.subject ? 'Not available from the model (required input missing)' : 'Not imported';

  /* ---------------- Columns ---------------- */
  const numericCol = (
    key: keyof PeerRow & string,
    label: string,
    def: string,
    render: (v: number | null) => string,
  ): DefColumn => ({
    key,
    label,
    def,
    align: 'right',
    value: (r) => (r[key] as number | null) ?? null,
    render: (r) => render(r[key] as number | null),
    tooltip: (r) => cellTitle(r, def, (r[key] as number | null) != null),
  });

  const columns: DefColumn[] = [
    {
      key: 'select',
      label: 'Incl.',
      def: 'Tick to include this peer in the median/mean multiples used on the Valuation page.',
      align: 'center',
      sortable: false,
      render: (r) =>
        r.subject ? (
          <span className="text-terminal-dim" title="Subject company — not a peer">
            —
          </span>
        ) : (
          <input
            type="checkbox"
            checked={r.selected}
            onChange={() => togglePeer(r.ticker)}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Include ${r.ticker} in valuation multiples`}
            className="accent-[#FF9900] cursor-pointer align-middle"
          />
        ),
    },
    {
      key: 'ticker',
      label: 'Company',
      def: 'Ticker and company name. JPMorgan Chase is the subject company, computed from this model.',
      align: 'left',
      value: (r) => r.ticker,
      render: (r) => (
        <span className="td-left">
          <span className={r.subject ? 'text-terminal-orange' : ''}>{r.ticker}</span>{' '}
          <span className="text-terminal-dim font-sans text-[11px]">{r.name}</span>
        </span>
      ),
    },
    numericCol(
      'marketCap',
      'Market cap',
      'Market capitalisation (USD millions): market price × common shares outstanding for JPM (null until a price is configured); imported figure for peers.',
      fmtMoney,
    ),
    numericCol('revenue', 'Revenue', 'Total net revenue for the period (USD millions).', fmtMoney),
    numericCol('netIncome', 'Net income', 'Net income for the period (USD millions).', fmtMoney),
    numericCol('eps', 'EPS', 'Diluted earnings per share (USD).', fmtUsdPer),
    numericCol('roe', 'ROE', 'Return on common equity (percent).', fmtPctPt),
    numericCol('rotce', 'ROTCE', 'Return on tangible common equity (percent).', fmtPctPt),
    numericCol('cet1', 'CET1', 'Common Equity Tier 1 capital ratio (percent).', fmtPctPt),
    numericCol('revenueGrowth', 'Rev growth', 'Year-over-year total revenue growth (percent).', fmtPctPt),
    numericCol(
      'pe',
      'P/E',
      'Price ÷ earnings per share. JPM: market price ÷ diluted EPS; peers: imported P/E, or market cap ÷ net income when P/E is absent.',
      fmtMult,
    ),
    numericCol('pb', 'P/B', 'Price ÷ book value per share.', fmtMult),
    numericCol('ptbv', 'P/TBV', 'Price ÷ tangible book value per share.', fmtMult),
    {
      key: 'asOf',
      label: 'As of',
      def: 'Date the peer figures were last retrieved or entered.',
      value: (r) => r.asOf ?? null,
      render: (r) => <span className="text-terminal-dim">{r.asOf ?? '—'}</span>,
      tooltip: (r) => cellTitle(r, 'Date the peer figures were last retrieved or entered.', r.asOf != null),
    },
    {
      key: 'source',
      label: 'Source',
      def: 'Source label recorded at import or manual entry.',
      value: (r) => r.source ?? null,
      render: (r) => (
        <span className="text-terminal-dim max-w-[160px] inline-block truncate" title={r.source ?? 'Not imported'}>
          {r.source ?? 'not imported'}
        </span>
      ),
      tooltip: (r) => cellTitle(r, 'Source label recorded at import or manual entry.', r.source != null),
    },
  ];

  /* Header tooltips: SortableTable renders label text only, so attach the
     column definition to each <th> title after render (adds the sort hint). */
  const tableRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const defs = new Map(
      columns.map((c) => [c.label, `${c.def}${c.sortable !== false ? ' — click to sort' : ''}`]),
    );
    tableRef.current?.querySelectorAll('th').forEach((th) => {
      const def = defs.get((th.textContent ?? '').trim());
      if (def) th.title = def;
    });
  });

  /* ---------------- Import ---------------- */
  const [records, setRecords] = useState<RawImportRecord[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [defTicker, setDefTicker] = useState('JPM');
  const [classification, setClassification] = useState<'USER_ENTERED' | 'REPORTED_ACTUAL'>('USER_ENTERED');
  const [unit, setUnit] = useState<Unit>('USD_M');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const trimmedUrl = sourceUrl.trim();
  const urlValid = trimmedUrl === '' || isValidUrl(trimmedUrl);
  const preview: ImportPreview | null = (() => {
    if (records.length === 0) return null;
    // Guarantee a ticker on every record so the default-ticker select works
    // for both layouts, while a record's own ticker column still wins.
    const normalised = records.map((r) => {
      const copy: RawImportRecord = { ...r };
      const tickerKey = Object.keys(r).find(
        (k) => k.toLowerCase().replace(/[\s_-]/g, '') === 'ticker',
      );
      const t = tickerKey != null && typeof r[tickerKey] === 'string' ? (r[tickerKey] as string).trim() : '';
      copy.ticker = t ? t.toUpperCase() : defTicker;
      return copy;
    });
    return buildImportPreview(normalised, {
      ticker: defTicker,
      unit,
      reportingBasis: 'GAAP',
      classification,
      sourceName: sourceName.trim() || undefined,
      // An invalid URL would fail row validation — drop it rather than
      // rejecting every row, and tell the user.
      sourceUrl: urlValid && trimmedUrl ? trimmedUrl : undefined,
    });
  })();

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg(null);
    const res = await readSpreadsheet(file);
    if (res.error) {
      setFileError(res.error);
      setRecords([]);
      setFileName(null);
      return;
    }
    setFileError(res.error ?? null);
    setRecords(res.records);
    setFileName(file.name);
  };

  const confirmImport = () => {
    if (!preview || preview.valid.length === 0) return;
    const obs = previewToObservations(preview);
    const jpmRows = obs.filter((o) => o.ticker === 'JPM');
    if (jpmRows.length > 0) addObservations(jpmRows);

    const byTicker = new Map<string, FinancialObservation[]>();
    for (const o of obs) {
      if (o.ticker === 'JPM') continue;
      const arr = byTicker.get(o.ticker) ?? [];
      arr.push(o);
      byTicker.set(o.ticker, arr);
    }

    let peerMetricCount = 0;
    for (const [ticker, group] of byTicker) {
      const existing = peers[ticker];
      const metrics: Record<string, number> = {};
      let asOf: string | null = null;
      for (const o of group) {
        if (o.value == null) continue;
        metrics[o.metricId] = o.value;
        peerMetricCount += 1;
        if (o.source?.retrievalDate) asOf = o.source.retrievalDate;
      }
      if (Object.keys(metrics).length === 0) continue;
      upsertPeer({
        ticker,
        name: existing?.name ?? universeName(ticker),
        metrics: { ...existing?.metrics, ...metrics },
        asOf: asOf ?? existing?.asOf ?? new Date().toISOString().slice(0, 10),
        sourceName: sourceName.trim() || existing?.sourceName,
        sourceUrl: urlValid && trimmedUrl ? trimmedUrl : existing?.sourceUrl,
        imported: true,
      });
    }

    setImportMsg(
      `Imported ${jpmRows.length} JPM observation(s) into the model and ${peerMetricCount} peer metric(s) across ${byTicker.size} peer(s).`,
    );
    setRecords([]);
    setFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /* ---------------- Manual entry ---------------- */
  const today = new Date().toISOString().slice(0, 10);
  const [manTicker, setManTicker] = useState('BAC');
  const [manMetric, setManMetric] = useState('marketCap');
  const [manValue, setManValue] = useState('');
  const [manAsOf, setManAsOf] = useState(today);
  const [manMsg, setManMsg] = useState<string | null>(null);
  const [manError, setManError] = useState<string | null>(null);

  const addManual = () => {
    if (manValue.trim() === '') {
      setManError('Enter a value.');
      return;
    }
    const v = Number(manValue.replace(/[,$\s%]/g, ''));
    if (!Number.isFinite(v)) {
      setManError('Enter a numeric value.');
      return;
    }
    if (!manAsOf) {
      setManError('Enter an as-of date.');
      return;
    }
    const existing = peers[manTicker];
    upsertPeer({
      ticker: manTicker,
      name: existing?.name ?? universeName(manTicker),
      metrics: { ...existing?.metrics, [manMetric]: v },
      asOf: manAsOf,
      sourceName: existing?.sourceName ?? 'Manual entry',
      sourceUrl: existing?.sourceUrl,
      imported: true,
    });
    setManError(null);
    setManValue('');
    setManMsg(`${METRIC_BY_CURATION[manMetric]?.label ?? manMetric} = ${v} recorded for ${manTicker} as of ${manAsOf}.`);
  };

  /* ---------------- Chart ---------------- */
  const [chartMetric, setChartMetric] = useState('marketCap');
  const metricDef = METRIC_BY_CURATION[chartMetric] ?? PEER_METRICS[0];
  const chartData: { ticker: string; value: number; subject: boolean }[] = [];
  for (const r of rows) {
    const v = rowValue(r, metricDef.id);
    if (v != null) chartData.push({ ticker: r.ticker, value: v, subject: r.subject });
  }

  return (
    <div>
      <PageHeader
        index="09"
        title="Comparable Companies"
        subtitle={`Peer universe JPM, BAC, C, WFC, GS, MS — sortable metrics, selection and user-imported peer data. ${selectedCount} of ${PEER_UNIVERSE.length} peers selected.`}
        actions={
          <>
            <button className="btn" onClick={selectAll} disabled={PEER_UNIVERSE.length === 0}>
              Select all
            </button>
            <button className="btn" onClick={clearAll} disabled={selectedCount === 0}>
              Clear
            </button>
          </>
        }
      />

      <div className="px-4 py-2 border-b border-terminal-border bg-terminal-bg2 flex items-center gap-2 flex-wrap">
        <span className="label-xs text-terminal-orange">Data note</span>
        <span className="text-[11px] text-terminal-muted">
          No live market data provider is connected in this build. Peer figures appear only when imported by the user.
        </span>
        <span className="text-[10px] text-terminal-dim num ml-auto">
          Selected: {selectedCount}/{PEER_UNIVERSE.length} · imported: {importedCount}
        </span>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {/* ---------- Selection chips ---------- */}
        <Panel
          title="Peer selection"
          description="Selected peers feed the median/mean multiples on the Valuation page. Selection state persists in the store."
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-terminal-muted">Universe:</span>
            <span className="btn btn-active cursor-default" title="Subject company — computed from this model">
              {SUBJECT.ticker}
            </span>
            {PEER_UNIVERSE.map((u) => {
              const on = includedPeers.includes(u.ticker);
              const has = peers[u.ticker] != null;
              return (
                <button
                  key={u.ticker}
                  className={`btn ${on ? 'btn-active' : ''}`}
                  aria-pressed={on}
                  onClick={() => togglePeer(u.ticker)}
                  title={has ? `${u.name} — imported` : `${u.name} — not imported yet`}
                >
                  {u.ticker}
                  <span className="text-[9px] text-terminal-dim">{on ? '●' : '○'}</span>
                </button>
              );
            })}
            <span className="text-[10px] text-terminal-dim num ml-auto">
              {selectedCount} selected · {importedCount} imported
            </span>
          </div>
        </Panel>

        {/* ---------- Comparison table ---------- */}
        <Panel
          title="Peer comparison"
          description="Hover any column header for its definition. JPM is computed from this model; peer rows appear only once imported. “—” means not imported."
          meta={`${rows.length} rows`}
        >
          <div ref={tableRef}>
            <SortableTable
              columns={columns}
              rows={rows}
              rowKey={(r) => r.ticker}
              emptyMessage="No peer data imported yet — use the import controls below or enter metrics manually."
              dense
            />
          </div>
        </Panel>

        {/* ---------- Import ---------- */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
          <Panel
            title="Import peer fundamentals"
            description="CSV/XLSX → validated preview → store. LONG layout (ticker, metricId, period, value) or WIDE (metric column + FYxxxx columns). Rows carrying their own ticker are split on confirm: JPM rows feed the model, other tickers become peer metrics (merged into existing peers)."
          >
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 mb-2">
              <label className="col-span-2 lg:col-span-3 flex flex-col gap-1">
                <span className="label-xs">File (.csv / .xlsx)</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={onFile}
                  className="text-[11px] text-terminal-muted file:mr-2 file:cursor-pointer file:border file:border-terminal-border file:bg-terminal-bg2 file:px-2 file:py-1 file:text-[11px] file:uppercase file:tracking-wide file:text-terminal-muted hover:file:border-terminal-orange2"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Default ticker</span>
                <select
                  className="select"
                  value={defTicker}
                  onChange={(e) => setDefTicker(e.target.value)}
                  title="Used when a record has no ticker column; records with a ticker column override it."
                >
                  {[SUBJECT, ...PEER_UNIVERSE].map((u) => (
                    <option key={u.ticker} value={u.ticker}>
                      {u.ticker}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Classification</span>
                <select
                  className="select"
                  value={classification}
                  onChange={(e) => setClassification(e.target.value as 'USER_ENTERED' | 'REPORTED_ACTUAL')}
                  title="Data classification stamped on every imported observation."
                >
                  <option value="USER_ENTERED">User entered</option>
                  <option value="REPORTED_ACTUAL">Reported actual</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Unit</span>
                <select
                  className="select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as Unit)}
                  title="Unit recorded with every imported observation."
                >
                  {UNIT_VALUES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Source name</span>
                <input
                  className="input"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="e.g. 10-K filing"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Source URL</span>
                <input
                  className="input"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://…"
                />
                {!urlValid && (
                  <span className="text-[10px] text-terminal-neg">Not a valid URL — it will be ignored.</span>
                )}
              </label>
            </div>

            {fileError && <div className="text-[11px] text-terminal-neg mb-2">⚠ {fileError}</div>}
            {!fileError && fileName && records.length === 0 && (
              <div className="text-[11px] text-terminal-orange mb-2">No parseable rows found in {fileName}.</div>
            )}
            {fileName && records.length > 0 && (
              <div className="text-[10px] text-terminal-dim num mb-2">
                {fileName} · {records.length} raw row(s) · {preview?.valid.length ?? 0} valid after validation
              </div>
            )}

            {preview && (
              <div className="border border-terminal-border">
                <div className="px-2 py-1.5 border-b border-terminal-border flex items-center gap-3 flex-wrap">
                  <span className="label-xs">Preview (first 10 rows)</span>
                  <span className="text-[10px] num text-terminal-dim">
                    valid {preview.valid.length} · issues {preview.issues.length} · duplicates {preview.duplicates.length} ·
                    missing {preview.missing.length}
                  </span>
                  <button
                    className="btn ml-auto"
                    onClick={confirmImport}
                    disabled={preview.valid.length === 0}
                    title="Write the validated rows into the store"
                  >
                    Confirm import
                  </button>
                </div>

                <div className="overflow-auto max-h-56">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="th text-left">Row</th>
                        <th className="th">Ticker</th>
                        <th className="th">Metric</th>
                        <th className="th">Period</th>
                        <th className="th">Value</th>
                        <th className="th">Unit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.valid.slice(0, 10).map((r, i) => (
                        <tr key={`${r.ticker}-${r.metricId}-${r.period}-${i}`} className="hover:bg-terminal-hover">
                          <td className="td td-left text-terminal-dim">{i + 1}</td>
                          <td className="td">{r.ticker}</td>
                          <td className="td td-left">{r.metricId}</td>
                          <td className="td">{r.period}</td>
                          <td className="td">{r.value}</td>
                          <td className="td">{r.unit}</td>
                        </tr>
                      ))}
                      {preview.valid.length === 0 && (
                        <tr>
                          <td colSpan={6} className="td text-center text-terminal-dim">
                            No valid rows — see issues below.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {(preview.issues.length > 0 || preview.duplicates.length > 0 || preview.missing.length > 0) && (
                  <div className="px-2 py-1.5 border-t border-terminal-border space-y-0.5 max-h-32 overflow-auto">
                    {preview.issues.slice(0, 8).map((i, idx) => (
                      <div
                        key={`i${idx}`}
                        className={`text-[10px] ${i.severity === 'error' ? 'text-terminal-neg' : 'text-terminal-orange'}`}
                      >
                        Row {i.row} · {i.field}: {i.message}
                      </div>
                    ))}
                    {preview.duplicates.slice(0, 5).map((d, idx) => (
                      <div key={`d${idx}`} className="text-[10px] text-terminal-orange">
                        Row {d.row}: {d.message}
                      </div>
                    ))}
                    {preview.missing.slice(0, 5).map((m, idx) => (
                      <div key={`m${idx}`} className="text-[10px] text-terminal-orange">
                        Row {m.row}: {m.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {importMsg && <div className="mt-2 text-[11px] text-terminal-pos">✓ {importMsg}</div>}
          </Panel>

          <Panel
            title="Manual metric entry"
            description="Enter a single peer metric by hand when a file is not available. Values merge into the peer's existing metrics."
          >
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="label-xs">Peer</span>
                <select className="select" value={manTicker} onChange={(e) => setManTicker(e.target.value)}>
                  {PEER_UNIVERSE.map((u) => (
                    <option key={u.ticker} value={u.ticker}>
                      {u.ticker} — {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Metric</span>
                <select className="select" value={manMetric} onChange={(e) => setManMetric(e.target.value)}>
                  {PEER_METRICS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">Value</span>
                <input
                  className="input text-right"
                  value={manValue}
                  onChange={(e) => setManValue(e.target.value)}
                  placeholder={metricUnitHint(METRIC_BY_CURATION[manMetric]?.unit)}
                  inputMode="decimal"
                  aria-label="Metric value"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="label-xs">As of</span>
                <input
                  className="input"
                  type="date"
                  value={manAsOf}
                  onChange={(e) => setManAsOf(e.target.value)}
                  aria-label="Metric as-of date"
                />
              </label>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button className="btn" onClick={addManual}>
                Add metric
              </button>
              <span className="text-[10px] text-terminal-dim" title={METRIC_BY_CURATION[manMetric]?.def}>
                {METRIC_BY_CURATION[manMetric]?.def}
              </span>
            </div>
            {manError && <div className="mt-1 text-[11px] text-terminal-neg">⚠ {manError}</div>}
            {manMsg && <div className="mt-1 text-[11px] text-terminal-pos">✓ {manMsg}</div>}
          </Panel>
        </div>

        {/* ---------- Chart ---------- */}
        <ChartCard
          title="Metric comparison"
          description="Grouped bar chart of one metric across the peer universe. Only peers with data for the selected metric are plotted; JPM is included when computable."
          actions={
            <select
              className="select"
              value={chartMetric}
              onChange={(e) => setChartMetric(e.target.value)}
              aria-label="Metric to chart"
            >
              {PEER_METRICS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          }
          meta={metricDef.unit === 'money' ? 'USD millions' : metricDef.unit === 'usd' ? 'USD' : metricDef.unit === 'mult' ? 'multiple' : 'percent'}
          footer={`${chartData.length} of ${rows.length} rows have ${metricDef.label} data.`}
        >
          {chartData.length === 0 ? (
            <EmptyState
              title="No data to chart"
              message={`No ${metricDef.label} figures exist for any company in the universe — import peer fundamentals (CSV/XLSX) on this page or enter them manually. Nothing is charted because no data has been supplied.`}
            />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                <XAxis dataKey="ticker" {...AXIS_PROPS} />
                <YAxis
                  {...AXIS_PROPS}
                  width={52}
                  tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
                <CartesianGrid {...GRID_PROPS} />
                <RTooltip
                  {...TOOLTIP_PROPS}
                  formatter={(value): [string, string] => [
                    fmtByUnit(Number(value), metricDef.unit),
                    metricDef.label,
                  ]}
                />
                <Bar dataKey="value" name={metricDef.label} isAnimationActive={false}>
                  {chartData.map((d) => (
                    <Cell key={d.ticker} fill={d.subject ? CHART_COLORS.orange : CHART_COLORS.blue} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* ---------- Freshness ---------- */}
        <Panel
          title="Freshness & sources"
          description="Every peer figure carries the date it was retrieved or entered and the source label supplied at import."
        >
          {peerRows.length === 0 ? (
            <EmptyState
              title="No peers imported"
              message="No peer market data has been imported yet. Peer rows will show their as-of date and source here once data is supplied."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {peerRows.map((r) => (
                <div key={r.ticker} className="border border-terminal-border bg-terminal-bg2 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="num text-[12px] text-terminal-text">{r.ticker}</span>
                    <span className="text-[10px] text-terminal-dim num">{r.asOf ?? '—'}</span>
                  </div>
                  <div className="text-[10px] text-terminal-muted truncate" title={r.source ?? 'not imported'}>
                    {r.source ?? 'not imported'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <footer className="px-4 py-3 border-t border-terminal-border text-[10px] text-terminal-dim leading-relaxed">
        {dataSource === 'SEC'
          ? 'Peer fundamentals (BAC, C, WFC, GS, MS) are computed from each bank’s own SEC EDGAR XBRL filings; JPMorgan figures are computed from this model on SEC filing data. Market prices are delayed end-of-day quotes from a free public feed — not intraday, not a consolidated tape, and not a live market data provider connection.'
          : 'Peer figures are user-imported and unverified unless a source is labelled; JPM figures are computed from this model and demonstration data. No live market data provider is connected in this build.'}{' '}
        {DISCLAIMER}
      </footer>
    </div>
  );
}

/** Placeholder hint for the manual value input. */
function metricUnitHint(unit: MetricUnit | undefined): string {
  if (unit === 'money') return 'USD millions';
  if (unit === 'usd') return 'USD per share';
  if (unit === 'mult') return 'e.g. 12.5';
  if (unit === 'pct') return 'percent, e.g. 13.2';
  return 'value';
}
