import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import SortableTable, { type Column } from '../../components/tables/SortableTable';
import ClassificationBadge from '../../components/ui/ClassificationBadge';
import EmptyState from '../../components/ui/EmptyState';
import { useStore } from '../../store/useStore';
import { SOURCE_LIBRARY, type SourceEntry } from '../../data/sources';
import { DISCLAIMER, type DataClassification, type FinancialObservation, type Unit } from '../../types';
import { exportObservationsCsv, exportObservationsXlsx } from '../../data/exports/exporters';
import { DEMO_DATA_NOTICE } from '../../data/demo/demoData';
import { fmtMultiple, fmtNumber, fmtPctPoints, fmtUsd } from '../../utils/format';

/* ------------------------------------------------------------------ */
/* Official quick-access links                                         */
/* ------------------------------------------------------------------ */

interface OfficialLink {
  label: string;
  url: string;
  cite: string;
}

const OFFICIAL_LINKS: OfficialLink[] = [
  {
    label: 'JPMorgan IR',
    url: 'https://www.jpmorganchase.com/ir',
    cite: 'Company-published overview. Cite page title and retrieval date.',
  },
  {
    label: 'Annual Reports',
    url: 'https://www.jpmorganchase.com/ir/annual-report',
    cite: 'Annual report / Form 10-K. Cite fiscal year and filing date.',
  },
  {
    label: 'Quarterly Earnings',
    url: 'https://www.jpmorganchase.com/ir/quarterly-earnings',
    cite: 'Earnings release + financial supplement. Cite quarter and release date.',
  },
  {
    label: 'SEC EDGAR (CIK 19617)',
    url: 'https://www.sec.gov/edgar/browse/?CIK=19617&owner=exclude',
    cite: 'Filed 10-K / 10-Q / 8-K. Cite form type and filing date.',
  },
  {
    label: 'Federal Reserve',
    url: 'https://www.federalreserve.gov/',
    cite: 'Statistical releases & supervisory guidance. Cite release name and date.',
  },
];

/* ------------------------------------------------------------------ */
/* Value formatting (per-unit)                                         */
/* ------------------------------------------------------------------ */

function fmtObservationValue(value: number | null, unit: Unit, pctDecimals: number): string {
  if (value == null || !Number.isFinite(value)) return '—';
  switch (unit) {
    case 'USD':
      return fmtUsd(value, 2);
    case 'USD_B':
      return `${fmtNumber(value, { decimals: 2 })} bn`;
    case 'RATIO_PCT':
      return fmtPctPoints(value, pctDecimals);
    case 'RATIO_X':
      return fmtMultiple(value, 2);
    case 'EPS':
      return fmtUsd(value, 2);
    case 'SHARES_M':
      return `${fmtNumber(value, { decimals: 1 })} m`;
    case 'USD_M':
    default:
      return fmtNumber(value, { decimals: 0 });
  }
}

/* ------------------------------------------------------------------ */
/* Classification legend                                               */
/* ------------------------------------------------------------------ */

const CLASSIFICATION_LEGEND: { id: DataClassification; meaning: string }[] = [
  {
    id: 'REPORTED_ACTUAL',
    meaning: 'Imported value traceable to an official company or regulatory source (10-K, 10-Q, earnings release).',
  },
  {
    id: 'USER_ENTERED',
    meaning: 'Typed or pasted by the user and not verified against a source document.',
  },
  {
    id: 'MODEL_CALCULATED',
    meaning: 'Computed by the terminal from other inputs using a documented formula (ratios, subtotals, checks).',
  },
  {
    id: 'FORECAST',
    meaning: 'Produced by the forecast engine from the editable assumptions — a projection, not a reported result.',
  },
  {
    id: 'DEMONSTRATION',
    meaning: 'Synthetic demonstration value shipped with the app. NOT a reported JPMorgan Chase & Co. figure.',
  },
];

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function SourcesPage() {
  const observations = useStore((s) => s.observations);
  const removeObservation = useStore((s) => s.removeObservation);
  const clearObservations = useStore((s) => s.clearObservations);
  const dataSource = useStore((s) => s.dataSource);
  const secMeta = useStore((s) => s.secMeta);
  const secObservations = useStore((s) => s.secObservations);
  const pctDecimals = useStore((s) => s.settings.pctDecimals);

  /* Source library columns */
  const sourceColumns: Column<SourceEntry>[] = [
    {
      key: 'title',
      label: 'Title',
      align: 'left',
      render: (r) => (
        <a href={r.url} target="_blank" rel="noreferrer" className="text-terminal-blue hover:text-terminal-orange">
          {r.title}
        </a>
      ),
      value: (r) => r.title,
    },
    { key: 'publisher', label: 'Publisher', align: 'left', value: (r) => r.publisher },
    { key: 'documentType', label: 'Document type', align: 'left', value: (r) => r.documentType },
    {
      key: 'reportingDate',
      label: 'Reporting date',
      align: 'left',
      sortable: true,
      render: (r) => r.reportingDate ?? '—',
      value: (r) => r.reportingDate ?? '',
    },
    {
      key: 'publicationDate',
      label: 'Publication date',
      align: 'left',
      render: (r) => r.publicationDate ?? '—',
      value: (r) => r.publicationDate ?? '',
    },
    {
      key: 'pageOrTable',
      label: 'Page / table',
      align: 'left',
      render: (r) => r.pageOrTable ?? '—',
      value: (r) => r.pageOrTable ?? '',
    },
    {
      key: 'dataCategories',
      label: 'Data categories',
      align: 'left',
      render: (r) => <span className="text-terminal-muted">{r.dataCategories.join(', ')}</span>,
      value: (r) => r.dataCategories.join(', '),
    },
    {
      key: 'notes',
      label: 'Notes',
      align: 'left',
      render: (r) => <span className="text-terminal-muted">{r.notes ?? '—'}</span>,
      value: (r) => r.notes ?? '',
    },
  ];

  /* Observation traceability columns */
  const observationColumns: Column<FinancialObservation>[] = [
    { key: 'ticker', label: 'Ticker', align: 'left', value: (o) => o.ticker },
    {
      key: 'metric',
      label: 'Metric',
      align: 'left',
      render: (o) => (
        <span title={o.metricLabel}>
          {o.metricLabel} <span className="text-terminal-dim">({o.metricId})</span>
        </span>
      ),
      value: (o) => o.metricLabel,
    },
    { key: 'period', label: 'Period', value: (o) => o.period },
    {
      key: 'value',
      label: 'Value',
      value: (o) => o.value ?? Number.NEGATIVE_INFINITY,
      render: (o) => fmtObservationValue(o.value, o.unit, pctDecimals),
    },
    { key: 'unit', label: 'Unit', value: (o) => o.unit },
    { key: 'reportingBasis', label: 'Basis', value: (o) => o.reportingBasis },
    {
      key: 'classification',
      label: 'Classification',
      render: (o) => <ClassificationBadge classification={o.classification} small />,
      value: (o) => o.classification,
    },
    { key: 'verification', label: 'Verification', value: (o) => o.verification },
    {
      key: 'source',
      label: 'Source',
      align: 'left',
      render: (o) =>
        o.source?.sourceUrl ? (
          <a href={o.source.sourceUrl} target="_blank" rel="noreferrer" className="text-terminal-blue hover:text-terminal-orange">
            {o.source.sourceName}
          </a>
        ) : (
          <span className="text-terminal-dim">{o.source?.sourceName ?? '—'}</span>
        ),
      value: (o) => o.source?.sourceName ?? '',
    },
    {
      key: 'page',
      label: 'Page / table',
      align: 'left',
      render: (o) => o.source?.pageOrTable ?? '—',
      value: (o) => o.source?.pageOrTable ?? '',
    },
    {
      key: 'publicationDate',
      label: 'Published',
      align: 'left',
      render: (o) => o.source?.publicationDate ?? '—',
      value: (o) => o.source?.publicationDate ?? '',
    },
    {
      key: 'retrievalDate',
      label: 'Retrieved',
      align: 'left',
      render: (o) => o.source?.retrievalDate ?? '—',
      value: (o) => o.source?.retrievalDate ?? '',
    },
    {
      key: 'actions',
      label: '',
      sortable: false,
      render: (o) => (
        <button
          className="text-terminal-dim hover:text-terminal-neg"
          title="Remove this observation"
          aria-label={`Remove observation ${o.metricLabel} ${o.period}`}
          onClick={(e) => {
            e.stopPropagation();
            removeObservation(o.id);
          }}
        >
          <Trash2 size={12} />
        </button>
      ),
    },
  ];

  const distinctSources = new Set(
    observations.map((o) => o.source?.sourceName).filter((n): n is string => Boolean(n)),
  );

  return (
    <div>
      <PageHeader
        index="11"
        title="Data Sources"
        subtitle="Source library, official filing links and full traceability of every imported observation."
        actions={
          <Link className="btn" to="/settings">
            Import data
          </Link>
        }
      />

      <div className="p-4 space-y-4">
        {/* Official links quick access */}
        <Panel
          title="Official links"
          description="Primary sources for citation. Each opens in a new tab; record form type and filing/publication date when importing."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {OFFICIAL_LINKS.map((l) => (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="block border border-terminal-border bg-terminal-bg2 p-2.5 hover:border-terminal-orange transition-colors"
              >
                <div className="text-[12px] text-terminal-blue hover:text-terminal-orange">{l.label}</div>
                <div className="num text-[10px] text-terminal-dim truncate mt-0.5">{l.url}</div>
                <div className="text-[11px] text-terminal-muted mt-1">{l.cite}</div>
              </a>
            ))}
          </div>
        </Panel>

        {/* Source library */}
        <Panel
          title="Source library"
          description="Curated official references. Reporting/publication dates are shown when the entry defines them; otherwise —."
          meta={`${SOURCE_LIBRARY.length} entries`}
        >
          <SortableTable
            columns={sourceColumns}
            rows={SOURCE_LIBRARY}
            rowKey={(r) => r.id}
            defaultSort={{ key: 'title', dir: 'asc' }}
            emptyMessage="No sources defined."
          />
        </Panel>

        {/* Traceability of SEC filing observations */}
        {dataSource === 'SEC' && secObservations.length > 0 ? (
          <Panel
            title="Traceability — SEC filing observations"
            description="Every observation loaded from SEC EDGAR XBRL companyfacts (JPMorgan full years, nine-month 2026 actuals and the FY2026E estimate), with its filing accession, form and deep link."
            meta={`${secObservations.length} records · retrieved ${secMeta?.secRetrievedAt ?? '—'}`}
            actions={
              <button
                className="btn"
                onClick={() => exportObservationsCsv(secObservations)}
                title="Export all SEC observations with source metadata as CSV"
              >
                Export CSV
              </button>
            }
          >
            <SortableTable
              columns={observationColumns}
              rows={secObservations}
              rowKey={(o) => o.id}
              defaultSort={{ key: 'period', dir: 'desc' }}
              dense
              emptyMessage="No SEC observations."
            />
          </Panel>
        ) : null}

        {/* Traceability of imported observations */}
        <Panel
          title="Traceability — imported observations"
          description="Every record imported or entered in this browser, with its full provenance chain."
          meta={`${observations.length} records · ${distinctSources.size} distinct sources`}
          actions={
            <div className="flex items-center gap-1.5">
              <button
                className="btn"
                disabled={observations.length === 0}
                onClick={() => exportObservationsCsv(observations)}
                title="Export all observations with source metadata as CSV"
              >
                Export CSV
              </button>
              <button
                className="btn"
                disabled={observations.length === 0}
                onClick={() => exportObservationsXlsx(observations)}
                title="Export all observations with source metadata as XLSX"
              >
                Export XLSX
              </button>
              <button
                className="btn hover:border-terminal-neg hover:text-terminal-neg"
                disabled={observations.length === 0}
                onClick={() => {
                  if (
                    window.confirm(
                      dataSource === 'SEC'
                        ? 'Remove ALL imported observations? Your manual/imported overrides will be discarded and the bundled SEC filing data will be shown again.'
                        : 'Remove ALL imported observations? Demo data will be shown again for untouched periods.',
                    )
                  ) {
                    clearObservations();
                  }
                }}
              >
                Clear all imported data
              </button>
            </div>
          }
        >
          {observations.length === 0 ? (
            <EmptyState
              title="No imported observations"
              message={
                dataSource === 'SEC'
                  ? 'No user-imported observations yet — the terminal is running entirely on the bundled SEC EDGAR filing data. Go to Settings → Data Import to load a CSV/XLSX file, or use manual entry; imported records override the SEC filing values for the periods they cover and are labelled USER_ATTESTED.'
                  : 'Nothing has been imported yet. Go to Settings → Data Import to load a CSV/XLSX file, or use manual entry. Imported records replace the synthetic demonstration values for the periods they cover.'
              }
              action={
                <Link className="btn" to="/settings">
                  Open Settings
                </Link>
              }
            />
          ) : (
            <SortableTable
              columns={observationColumns}
              rows={observations}
              rowKey={(o) => o.id}
              defaultSort={{ key: 'period', dir: 'desc' }}
              dense
              emptyMessage="No observations."
            />
          )}
        </Panel>

        {/* Classification legend */}
        <Panel
          title="Data classification legend"
          description="How the terminal labels every number so demo, imported, calculated and forecast values are never confused."
        >
          <div className="space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {CLASSIFICATION_LEGEND.map((c) => (
                <div key={c.id} className="border border-terminal-border bg-terminal-bg2 p-2.5">
                  <div className="flex items-center gap-2 mb-1">
                    <ClassificationBadge classification={c.id} />
                  </div>
                  <p className="text-[11px] text-terminal-muted leading-relaxed">{c.meaning}</p>
                </div>
              ))}
            </div>
            <div
              className={`border p-2.5 ${
                dataSource === 'SEC'
                  ? 'border-terminal-green/40 bg-[#04170f]'
                  : 'border-terminal-orange/50 bg-[#1a1204] demo-stripe'
              }`}
            >
              {dataSource === 'SEC' ? (
                <>
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-terminal-green mb-1">
                    SEC EDGAR data source — active
                  </div>
                  <p className="text-[11px] text-terminal-muted leading-relaxed">
                    Every JPMorgan figure on this terminal is sourced from SEC XBRL companyfacts filings
                    (annual 10-K and quarterly 10-Q), retrieved{secMeta ? ` ${secMeta.secRetrievedAt}` : ''} and bundled as
                    snapshot <span className="num">{secMeta?.schema ?? 'jr-terminal-sec-snapshot/v1'}</span>
                    {secMeta ? ` generated ${secMeta.generatedAt}` : ''}. Companies covered:{' '}
                    {secMeta?.companies.map((c) => `${c.ticker} (CIK ${c.cik})`).join(', ') ?? '—'}.
                  </p>
                  {secMeta && secMeta.priceNote ? (
                    <p className="text-[11px] text-terminal-muted leading-relaxed mt-1">
                      Prices: {secMeta.priceNote}
                      {secMeta.priceRetrievedAt ? ` (retrieved ${secMeta.priceRetrievedAt})` : ''}. Delayed end-of-day
                      quotes — not intraday, and not a consolidated tape.
                    </p>
                  ) : null}
                  {secMeta && secMeta.notes.length > 0 ? (
                    <ul className="text-[11px] text-terminal-muted leading-relaxed mt-1 list-disc pl-4">
                      {secMeta.notes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="text-[11px] text-terminal-muted leading-relaxed mt-1">
                    Metrics with no tagged fact in the filings (regulatory capital, LCR, average balances, segment splits and
                    similar custom tags) are shown as an em dash with a NO DATA badge — never a substituted or estimated value.
                    Use Settings → Data → Refresh from SEC now to re-pull the filings, or Settings → Data Import to add your own
                    figures.
                  </p>
                </>
              ) : (
                <>
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-terminal-orange mb-1">
                    Demonstration data notice
                  </div>
                  <p className="text-[11px] text-terminal-muted leading-relaxed">{DEMO_DATA_NOTICE}</p>
                  <p className="text-[11px] text-terminal-muted leading-relaxed mt-1">
                    The DEMO banner at the top of the app appears while any period still runs on demonstration values (it
                    can be dismissed for the session; Settings → Display can restore it). To replace demo data, switch
                    Settings → Data source to SEC filings, or import official figures for the same ticker/period on
                    Settings → Data Import — imported records take precedence over demo values, and every replaced figure
                    then carries its own source chain.
                  </p>
                </>
              )}
            </div>
          </div>
        </Panel>
      </div>

      <footer className="px-4 py-3 border-t border-terminal-border text-[11px] text-terminal-dim leading-relaxed">
        {DISCLAIMER}
      </footer>
    </div>
  );
}
