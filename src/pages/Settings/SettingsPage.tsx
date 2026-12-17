import { useState, type ChangeEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import Panel from '../../components/ui/Panel';
import { useStore } from '../../store/useStore';
import { DISCLAIMER, ALL_PERIODS, periodType, type FinancialObservation, type FiscalPeriod, type Unit } from '../../types';
import { METRIC_CATALOG, METRIC_BY_ID } from '../../data/metricCatalog';
import { SOURCE_LIBRARY } from '../../data/sources';
import {
  BASIS_VALUES,
  UNIT_VALUES,
  type ImportPreview,
  type ImportRow,
  type RawImportRecord,
} from '../../data/schemas/importSchema';
import { buildImportPreview, previewToObservations, readSpreadsheet } from '../../data/imports/parseImport';
import { downloadFile, exportJson, exportObservationsCsv, exportObservationsXlsx } from '../../data/exports/exporters';
import { DEMO_DATASET } from '../../data/demo/demoData';

type Feedback = { ok: boolean; text: string } | null;

const SCENARIOS = ['BULL', 'BASE', 'BEAR'] as const;
const VALUATION_METHODS = ['DDM', 'RESIDUAL_INCOME', 'RELATIVE'] as const;
const IMPORT_CLASSIFICATIONS = ['REPORTED_ACTUAL', 'USER_ENTERED'] as const;

/* ------------------------------------------------------------------ */
/* Reusable small controls                                             */
/* ------------------------------------------------------------------ */

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="label-xs">{label}</span>
      {children}
      {hint && <span className="text-[10px] text-terminal-dim">{hint}</span>}
    </label>
  );
}

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <p className={`text-[11px] ${feedback.ok ? 'pos' : 'neg'} leading-relaxed`}>{feedback.text}</p>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setValuationMethod = useStore((s) => s.setValuationMethod);
  const setActiveScenario = useStore((s) => s.setActiveScenario);
  const observations = useStore((s) => s.observations);
  const addObservations = useStore((s) => s.addObservations);
  const resetAssumptions = useStore((s) => s.resetAssumptions);
  const resetScenarios = useStore((s) => s.resetScenarios);
  const resetAll = useStore((s) => s.resetAll);
  const reportSavedAt = useStore((s) => s.reportSavedAt);
  const exportModelJson = useStore((s) => s.exportModelJson);
  const importModelJson = useStore((s) => s.importModelJson);

  /* ---------------- data source (SEC real data vs demonstration) -------- */
  const dataSource = useStore((s) => s.dataSource);
  const setDataSource = useStore((s) => s.setDataSource);
  const secMeta = useStore((s) => s.secMeta);
  const secObservations = useStore((s) => s.secObservations);
  const secStatus = useStore((s) => s.secStatus);
  const secError = useStore((s) => s.secError);
  const refreshSec = useStore((s) => s.refreshSec);

  /* ---------------- display ---------------- */
  const [decimalsText, setDecimalsText] = useState(String(settings.decimals));
  const [pctDecimalsText, setPctDecimalsText] = useState(String(settings.pctDecimals));

  const commitInt = (
    raw: string,
    min: number,
    max: number,
    apply: (n: number) => void,
    setText: (t: string) => void,
  ) => {
    setText(raw);
    const n = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) apply(Math.round(n));
  };

  /** Re-read display values from the store (after import/reset from elsewhere). */
  const syncDisplayTexts = () => {
    const s = useStore.getState().settings;
    setDecimalsText(String(s.decimals));
    setPctDecimalsText(String(s.pctDecimals));
  };

  /* ---------------- data import ---------------- */
  const [file, setFile] = useState<File | null>(null);
  const [records, setRecords] = useState<RawImportRecord[]>([]);
  const [sheets, setSheets] = useState<string[]>([]);
  const [readError, setReadError] = useState<string | null>(null);
  const [ticker, setTicker] = useState('JPM');
  const [unit, setUnit] = useState<Unit>('USD_M');
  const [reportingBasis, setReportingBasis] = useState<ImportRow['reportingBasis']>('GAAP');
  const [classification, setClassification] = useState<(typeof IMPORT_CLASSIFICATIONS)[number]>('REPORTED_ACTUAL');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [pageOrTable, setPageOrTable] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importFeedback, setImportFeedback] = useState<Feedback>(null);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setImportFeedback(null);
    setPreview(null);
    if (!f) {
      setFile(null);
      setRecords([]);
      setSheets([]);
      return;
    }
    setFile(f);
    const result = await readSpreadsheet(f);
    if (result.error) {
      setReadError(result.error);
      setRecords([]);
      setSheets([]);
    } else {
      setReadError(null);
      setRecords(result.records);
      setSheets(result.sheets);
      setImportFeedback({
        ok: true,
        text: `Read ${result.records.length} row(s) from ${result.sheets.join(', ') || f.name}.`,
      });
    }
  };

  const onSourceName = (name: string) => {
    setSourceName(name);
    const match = SOURCE_LIBRARY.find((s) => s.title === name);
    if (match) setSourceUrl(match.url);
  };

  const buildPreview = () => {
    if (records.length === 0) return;
    const p = buildImportPreview(records, {
      ticker: ticker.trim() || 'JPM',
      unit,
      reportingBasis,
      classification,
      sourceName: sourceName.trim() || undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      pageOrTable: pageOrTable.trim() || undefined,
      publicationDate: publicationDate || undefined,
    });
    setPreview(p);
    setImportFeedback(null);
  };

  const cancelImport = () => {
    setFile(null);
    setRecords([]);
    setSheets([]);
    setPreview(null);
    setReadError(null);
    setImportFeedback(null);
    setPageOrTable('');
    setPublicationDate('');
  };

  const confirmImport = () => {
    if (!preview || preview.valid.length === 0) return;
    const obs = previewToObservations(preview);
    addObservations(obs);
    const dupes = preview.duplicates.length;
    setImportFeedback({
      ok: true,
      text: `Imported ${obs.length} observation(s)${dupes > 0 ? ` — ${dupes} duplicate record(s) updated (last value wins)` : ''}.`,
    });
  };

  const downloadTemplate = () => {
    // Example rows must match the active source: real SEC values when filings
    // are loaded, demonstration values only in demonstration mode.
    const fromSec = (metricId: string): string | number => {
      const o = secObservations.find(
        (x) => x.ticker === 'JPM' && x.metricId === metricId && x.period === 'FY2024' && x.periodBasis !== 'YTD_9M',
      );
      return o?.value ?? '';
    };
    const loans2024 = dataSource === 'SEC' ? fromSec('loans') : (DEMO_DATASET.byPeriod.get('FY2024')?.inputs.loans ?? '');
    const deposits2024 =
      dataSource === 'SEC' ? fromSec('deposits') : (DEMO_DATASET.byPeriod.get('FY2024')?.inputs.deposits ?? '');
    const sourceName = dataSource === 'SEC' ? 'SEC EDGAR XBRL (companyfacts)' : 'JPMorgan Chase Annual Report';
    const csv = [
      'ticker,metricId,period,value,unit,reportingBasis,classification,sourceName',
      `JPM,loans,FY2024,${loans2024},USD_M,GAAP,REPORTED_ACTUAL,${sourceName}`,
      `JPM,deposits,FY2024,${deposits2024},USD_M,GAAP,REPORTED_ACTUAL,${sourceName}`,
    ].join('\n');
    downloadFile('jr-terminal-import-template.csv', csv, 'text/csv;charset=utf-8');
  };

  const previewErrors = preview ? preview.issues.filter((i) => i.severity === 'error') : [];
  const previewWarnings = preview ? preview.issues.filter((i) => i.severity === 'warning') : [];

  /* ---------------- manual entry ---------------- */
  const [manualMetricId, setManualMetricId] = useState('loans');
  const [manualPeriod, setManualPeriod] = useState<FiscalPeriod>('FY2025');
  const [manualValue, setManualValue] = useState('');
  const [manualClassification, setManualClassification] = useState<(typeof IMPORT_CLASSIFICATIONS)[number]>('REPORTED_ACTUAL');
  const [manualSource, setManualSource] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualFeedback, setManualFeedback] = useState<Feedback>(null);

  const manualMetric = METRIC_BY_ID[manualMetricId];

  const submitManual = () => {
    const raw = manualValue.trim();
    const n = Number(raw);
    if (raw === '' || !Number.isFinite(n)) {
      setManualError('Enter a finite numeric value (negatives in parentheses are accepted as-is with a leading -).');
      setManualFeedback(null);
      return;
    }
    if (!manualMetric) {
      setManualError('Select a metric from the catalogue.');
      return;
    }
    setManualError(null);
    const today = new Date().toISOString().slice(0, 10);
    const src = manualSource.trim();
    const obs: FinancialObservation = {
      id: `man-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ticker: 'JPM',
      metricId: manualMetric.id,
      metricLabel: manualMetric.label,
      period: manualPeriod,
      periodType: periodType(manualPeriod),
      value: n,
      unit: manualMetric.unit,
      reportingBasis: manualMetric.basis,
      classification: manualClassification,
      verification: 'USER_ATTESTED',
      source: src
        ? { sourceName: src, retrievalDate: today }
        : undefined,
    };
    addObservations([obs]);
    setManualFeedback({ ok: true, text: `Added ${manualMetric.label} ${manualPeriod} = ${n} (${manualMetric.unit}).` });
    setManualValue('');
  };

  /* ---------------- model config export/import ---------------- */
  const [modelFeedback, setModelFeedback] = useState<Feedback>(null);

  const exportConfig = () => {
    exportJson('jr-terminal-model.json', JSON.parse(exportModelJson()));
    setModelFeedback({ ok: true, text: 'Model configuration downloaded as jr-terminal-model.json.' });
  };

  const onModelFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const res = importModelJson(text);
      if (res.ok) syncDisplayTexts();
      setModelFeedback(
        res.ok
          ? { ok: true, text: `Model configuration imported from ${f.name}.` }
          : { ok: false, text: res.error ?? 'Import failed.' },
      );
    } catch (err) {
      setModelFeedback({ ok: false, text: err instanceof Error ? err.message : 'Could not read file.' });
    }
  };

  return (
    <div>
      <PageHeader
        index="12"
        title="Settings"
        subtitle="Display preferences, data import/export, manual entry and model maintenance."
      />

      <div className="p-4 grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* ---------------- DISPLAY ---------------- */}
        <Panel title="Display" description="Changes apply immediately across every page via the settings-aware formatters.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Number display">
              <select
                className="select w-full"
                value={settings.numberDisplay}
                onChange={(e) =>
                  updateSettings({ numberDisplay: e.target.value as typeof settings.numberDisplay })
                }
              >
                <option value="MILLIONS">Millions (USD m)</option>
                <option value="BILLIONS">Billions (USD bn)</option>
                <option value="FULL">Full number</option>
              </select>
            </Field>
            <Field label="Decimal places (money)" hint="0–4">
              <input
                type="number"
                min={0}
                max={4}
                className="input w-full"
                value={decimalsText}
                onChange={(e) => commitInt(e.target.value, 0, 4, (n) => updateSettings({ decimals: n }), setDecimalsText)}
              />
            </Field>
            <Field label="Percent decimals" hint="0–3">
              <input
                type="number"
                min={0}
                max={3}
                className="input w-full"
                value={pctDecimalsText}
                onChange={(e) =>
                  commitInt(e.target.value, 0, 3, (n) => updateSettings({ pctDecimals: n }), setPctDecimalsText)
                }
              />
            </Field>
            <Field label="Default fiscal period">
              <select
                className="select w-full"
                value={settings.defaultPeriod}
                onChange={(e) => updateSettings({ defaultPeriod: e.target.value as FiscalPeriod })}
              >
                {ALL_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Default valuation method" hint="Also sets the active valuation method.">
              <select
                className="select w-full"
                value={settings.defaultValuation}
                onChange={(e) => {
                  const v = e.target.value as typeof settings.defaultValuation;
                  updateSettings({ defaultValuation: v });
                  setValuationMethod(v);
                }}
              >
                {VALUATION_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Default scenario" hint="Also activates the scenario immediately.">
              <select
                className="select w-full"
                value={settings.defaultScenario}
                onChange={(e) => {
                  const v = e.target.value as (typeof SCENARIOS)[number];
                  updateSettings({ defaultScenario: v });
                  setActiveScenario(v);
                }}
              >
                {SCENARIOS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 col-span-2 border border-terminal-border bg-terminal-bg2 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showDemoBanner}
                onChange={(e) => updateSettings({ showDemoBanner: e.target.checked })}
                className="accent-terminal-orange"
              />
              <span className="text-[12px] text-terminal-text">Show demonstration-data banner</span>
              <span className="ml-auto text-[10px] text-terminal-dim">
                {settings.showDemoBanner ? 'Visible' : 'Hidden'}
              </span>
            </label>
          </div>
        </Panel>

        {/* ---------------- DATA SOURCE (SEC vs demonstration) ------------- */}
        <Panel
          title="Data source"
          description="Real SEC EDGAR filings are the default. The synthetic demonstration set stays available for comparison and is never mixed into SEC mode."
        >
          <div className="flex gap-2 mb-3">
            <button
              className={`btn ${dataSource === 'SEC' ? 'border-terminal-orange text-terminal-orange' : ''}`}
              onClick={() => setDataSource('SEC')}
              aria-pressed={dataSource === 'SEC'}
            >
              SEC REAL DATA
            </button>
            <button
              className={`btn ${dataSource === 'DEMO' ? 'border-terminal-orange text-terminal-orange' : ''}`}
              onClick={() => setDataSource('DEMO')}
              aria-pressed={dataSource === 'DEMO'}
            >
              DEMONSTRATION
            </button>
          </div>

          <p className="text-[11px] text-terminal-muted leading-relaxed mb-3">
            {dataSource === 'SEC' ? (
              <>
                <span className="text-terminal-pos">SEC mode active.</span> Every statement figure is sourced from the
                SEC EDGAR XBRL <span className="num">companyfacts</span> API (10-K / 10-Q filings) for JPMorgan Chase
                and the five peers, with per-value provenance (filing, accession, form, date). Metrics the API does not
                expose render as an em dash with a <span className="text-terminal-orange">NO DATA</span> badge — never a
                substitute value. FY2026E = nine-month actual + modelled Q4 (formula shown in the value's provenance).
              </>
            ) : (
              <>
                <span className="text-terminal-orange">Demonstration mode active.</span> Values are synthetic and are
                <span className="text-terminal-text"> not reported company results</span>. Use this mode only to explore
                the workspace; switch to SEC REAL DATA for genuine figures.
              </>
            )}
          </p>

          {secMeta && (
            <dl className="text-[11px] space-y-1 mb-3">
              <div className="flex justify-between border-b border-terminal-border/60 pb-1">
                <dt className="text-terminal-muted">Snapshot</dt>
                <dd className="num text-terminal-text">{secMeta.schema}</dd>
              </div>
              <div className="flex justify-between border-b border-terminal-border/60 pb-1">
                <dt className="text-terminal-muted">Snapshot generated</dt>
                <dd className="num text-terminal-text">{secMeta.generatedAt}</dd>
              </div>
              <div className="flex justify-between border-b border-terminal-border/60 pb-1">
                <dt className="text-terminal-muted">SEC filings retrieved</dt>
                <dd className="num text-terminal-text">{secMeta.secRetrievedAt}</dd>
              </div>
              <div className="flex justify-between border-b border-terminal-border/60 pb-1">
                <dt className="text-terminal-muted">Price quotes</dt>
                <dd className="num text-terminal-text">{secMeta.priceRetrievedAt ?? 'unavailable'}</dd>
              </div>
              <div className="flex justify-between border-b border-terminal-border/60 pb-1">
                <dt className="text-terminal-muted">Companies covered</dt>
                <dd className="num text-terminal-text">{secMeta.companies.map((c) => c.ticker).join(' · ')}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-terminal-muted">JPM observations</dt>
                <dd className="num text-terminal-text">{secObservations.length}</dd>
              </div>
            </dl>
          )}

          <div className="flex flex-wrap items-center gap-2 mb-2">
            <button
              className="btn"
              onClick={() => void refreshSec()}
              disabled={secStatus === 'REFRESHING'}
              title="Re-pull companyfacts and quotes from SEC EDGAR through the dev proxy"
            >
              {secStatus === 'REFRESHING' ? 'Refreshing…' : 'Refresh from SEC now'}
            </button>
            <span className="text-[10px] text-terminal-dim">
              {secStatus === 'REFRESHING'
                ? 'Fetching companyfacts for 6 filers (paced for SEC rate limits)…'
                : 'Live refresh needs the dev proxy; otherwise the bundled snapshot ships with the build.'}
            </span>
          </div>
          {secStatus === 'ERROR' && secError && (
            <div className="border border-terminal-neg/70 bg-[#1f0a0a] p-2.5 mb-2 text-[11px] neg">{secError}</div>
          )}

          <p className="text-[10px] text-terminal-dim leading-relaxed">
            {secMeta?.priceNote} Prices feed market-cap and relative-valuation multiples only. Disclosure: this
            workspace is independent and not affiliated with JPMorgan Chase &amp; Co. or the SEC; figures are provided
            as filed and may be restated by the issuer.
          </p>
        </Panel>

        {/* ---------------- MODEL / persistence status ---------------- */}
        <Panel title="Model" description="Assumptions, scenarios and full reset. All state persists in this browser.">
          <div className="flex flex-wrap gap-2 mb-3">
            <button
              className="btn"
              onClick={() => {
                if (window.confirm('Reset all forecast assumptions to defaults?')) resetAssumptions();
              }}
            >
              Reset assumptions
            </button>
            <button
              className="btn"
              onClick={() => {
                if (window.confirm('Reset bull/base/bear scenario parameters to defaults?')) resetScenarios();
              }}
            >
              Reset scenarios
            </button>
            <button
              className="btn hover:border-terminal-neg hover:text-terminal-neg"
              onClick={() => {
                if (
                  window.confirm(
                    'Reset ALL settings, assumptions, scenarios, imported data and the report draft to defaults? This cannot be undone.',
                  )
                ) {
                  resetAll();
                  syncDisplayTexts();
                }
              }}
            >
              Reset all settings & data
            </button>
          </div>
          <dl className="text-[11px] space-y-1">
            <div className="flex justify-between border-b border-terminal-border/60 pb-1">
              <dt className="text-terminal-muted">Imported records</dt>
              <dd className="num text-terminal-text">{observations.length}</dd>
            </div>
            <div className="flex justify-between border-b border-terminal-border/60 pb-1">
              <dt className="text-terminal-muted">Report draft saved at</dt>
              <dd className="num text-terminal-text">
                {reportSavedAt ? new Date(reportSavedAt).toLocaleString() : 'not saved yet'}
              </dd>
            </div>
            <div className="flex justify-between border-b border-terminal-border/60 pb-1">
              <dt className="text-terminal-muted">Model version</dt>
              <dd className="num text-terminal-text">jr-terminal-model/v1</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-terminal-muted">Persistence</dt>
              <dd className="num text-terminal-text">Stored in browser localStorage</dd>
            </div>
          </dl>
        </Panel>

        {/* ---------------- DATA IMPORT ---------------- */}
        <Panel
          title="Data import (CSV / XLSX)"
          description="Load a LONG-layout file (ticker,metricId,period,value,…) or a WIDE file (metricId,FY2021,…), configure provenance, preview, then confirm."
          className="xl:col-span-2"
        >
          <div className="flex flex-wrap items-end gap-3 mb-3">
            <Field label="Spreadsheet file">
              <input
                type="file"
                accept=".csv,.xlsx"
                className="text-[11px] text-terminal-muted file:mr-2 file:border file:border-terminal-border file:bg-terminal-bg2 file:px-2 file:py-1 file:text-[11px] file:uppercase file:text-terminal-muted"
                onChange={onFile}
              />
            </Field>
            <button className="btn" onClick={downloadTemplate} title="LONG-layout CSV with 2 example rows">
              Download template CSV
            </button>
            <span className="text-[11px] text-terminal-dim">
              {file ? (
                <>
                  <span className="num text-terminal-text">{file.name}</span> — {records.length} row(s)
                  {sheets.length > 1 ? ` · sheets: ${sheets.join(', ')}` : ''}
                </>
              ) : (
                'No file selected.'
              )}
            </span>
          </div>

          {readError && (
            <div className="border border-terminal-neg/70 bg-[#1f0a0a] p-2.5 mb-3 text-[11px] neg">
              Could not read file: {readError}
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 mb-3">
            <Field label="Ticker">
              <input className="input w-full" value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} />
            </Field>
            <Field label="Unit">
              <select className="select w-full" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                {UNIT_VALUES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Reporting basis">
              <select
                className="select w-full"
                value={reportingBasis}
                onChange={(e) => setReportingBasis(e.target.value as ImportRow['reportingBasis'])}
              >
                {BASIS_VALUES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Classification">
              <select
                className="select w-full"
                value={classification}
                onChange={(e) => setClassification(e.target.value as (typeof IMPORT_CLASSIFICATIONS)[number])}
              >
                {IMPORT_CLASSIFICATIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Source name" hint="Suggestions from the source library">
              <input
                className="input w-full"
                list="source-titles"
                value={sourceName}
                onChange={(e) => onSourceName(e.target.value)}
                placeholder="e.g. JPMorgan Chase Annual Report"
              />
              <datalist id="source-titles">
                {SOURCE_LIBRARY.map((s) => (
                  <option key={s.id} value={s.title} />
                ))}
              </datalist>
            </Field>
            <Field label="Source URL" hint="Auto-filled when a known source name is picked">
              <input
                className="input w-full"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://…"
              />
            </Field>
            <Field label="Page / table">
              <input
                className="input w-full"
                value={pageOrTable}
                onChange={(e) => setPageOrTable(e.target.value)}
                placeholder="e.g. p. 72 / F-3"
              />
            </Field>
            <Field label="Publication date">
              <input
                type="date"
                className="input w-full"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            <button className="btn" onClick={buildPreview} disabled={records.length === 0}>
              Preview
            </button>
            <button
              className="btn"
              onClick={confirmImport}
              disabled={!preview || preview.valid.length === 0}
              title="Adds the validated rows to the store"
            >
              Confirm import
            </button>
            <button className="btn" onClick={cancelImport}>
              Cancel
            </button>
            <FeedbackLine feedback={importFeedback} />
          </div>

          {preview && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <span className="border border-terminal-pos/60 text-terminal-pos px-2 py-0.5 text-[10px] num uppercase">
                  valid {preview.valid.length}
                </span>
                <span className="border border-terminal-orange/60 text-terminal-orange px-2 py-0.5 text-[10px] num uppercase">
                  duplicates {preview.duplicates.length}
                </span>
                <span className="border border-terminal-orange/60 text-terminal-orange px-2 py-0.5 text-[10px] num uppercase">
                  missing {preview.missing.length}
                </span>
                <span className="border border-terminal-neg/60 text-terminal-neg px-2 py-0.5 text-[10px] num uppercase">
                  errors {previewErrors.length}
                </span>
                <span className="border border-terminal-border text-terminal-muted px-2 py-0.5 text-[10px] num uppercase">
                  rows read {preview.rowCount}
                </span>
              </div>

              <div className="overflow-auto max-h-[260px] border border-terminal-border">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="th">Period</th>
                      <th className="th">Metric id</th>
                      <th className="th td-left">Label</th>
                      <th className="th">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.valid.slice(0, 15).map((r, i) => (
                      <tr key={`${r.ticker}-${r.metricId}-${r.period}-${i}`} className="hover:bg-terminal-hover">
                        <td className="td">{r.period}</td>
                        <td className="td">{r.metricId}</td>
                        <td className="td td-left">{r.metricLabel ?? r.metricId}</td>
                        <td className="td">{r.value}</td>
                      </tr>
                    ))}
                    {preview.valid.length === 0 && (
                      <tr>
                        <td colSpan={4} className="td td-left text-terminal-dim">
                          No valid rows.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {preview.valid.length > 15 && (
                <div className="text-[10px] text-terminal-dim">Showing first 15 of {preview.valid.length} valid rows.</div>
              )}

              {(previewErrors.length > 0 || previewWarnings.length > 0) && (
                <div className="border border-terminal-border p-2.5 max-h-[180px] overflow-auto">
                  <div className="label-xs mb-1">Issues</div>
                  <ul className="space-y-0.5 text-[11px]">
                    {previewErrors.map((i, idx) => (
                      <li key={`e-${idx}`} className="neg">
                        Row {i.row} · {i.field}: {i.message}
                      </li>
                    ))}
                    {previewWarnings.map((i, idx) => (
                      <li key={`w-${idx}`} style={{ color: 'var(--t-orange)' }}>
                        Row {i.row} · {i.field}: {i.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.duplicates.length > 0 && (
                <div className="border border-terminal-border p-2.5 max-h-[140px] overflow-auto">
                  <div className="label-xs mb-1">Duplicates (last value wins)</div>
                  <ul className="space-y-0.5 text-[11px] text-terminal-muted">
                    {preview.duplicates.map((i, idx) => (
                      <li key={idx}>
                        Row {i.row}: {i.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.missing.length > 0 && (
                <div className="border border-terminal-border p-2.5 max-h-[140px] overflow-auto">
                  <div className="label-xs mb-1">Missing values</div>
                  <ul className="space-y-0.5 text-[11px] text-terminal-muted">
                    {preview.missing.map((i, idx) => (
                      <li key={idx}>
                        Row {i.row}: {i.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-[11px] text-terminal-muted">
                Importing{' '}
                <Link to="/sources" className="text-terminal-blue hover:text-terminal-orange">
                  view traceability in Data Sources →
                </Link>
              </div>
            </div>
          )}
        </Panel>

        {/* ---------------- MANUAL ENTRY ---------------- */}
        <Panel title="Manual entry" description="Add a single observation with USER_ATTESTED verification.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Metric" hint={manualMetric ? manualMetric.definition : undefined}>
              <select className="select w-full" value={manualMetricId} onChange={(e) => setManualMetricId(e.target.value)}>
                {METRIC_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.id})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Period">
              <select
                className="select w-full"
                value={manualPeriod}
                onChange={(e) => setManualPeriod(e.target.value as FiscalPeriod)}
              >
                {ALL_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {p} ({periodType(p)})
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Value (${manualMetric?.unit ?? 'unit from metric'})`}>
              <input
                className="input w-full"
                inputMode="decimal"
                value={manualValue}
                onChange={(e) => {
                  setManualValue(e.target.value);
                  setManualError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitManual();
                }}
                placeholder="e.g. 1692000"
              />
            </Field>
            <Field label="Classification">
              <select
                className="select w-full"
                value={manualClassification}
                onChange={(e) => setManualClassification(e.target.value as (typeof IMPORT_CLASSIFICATIONS)[number])}
              >
                {IMPORT_CLASSIFICATIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Source name (optional)">
              <input
                className="input w-full"
                list="source-titles-manual"
                value={manualSource}
                onChange={(e) => setManualSource(e.target.value)}
                placeholder="e.g. SEC EDGAR — JPMorgan Chase & Co. (CIK 19617)"
              />
              <datalist id="source-titles-manual">
                {SOURCE_LIBRARY.map((s) => (
                  <option key={s.id} value={s.title} />
                ))}
              </datalist>
            </Field>
            <div className="flex items-end">
              <button className="btn" onClick={submitManual}>
                Add observation
              </button>
            </div>
          </div>
          {manualError && <p className="text-[11px] neg mt-2">{manualError}</p>}
          <div className="mt-2">
            <FeedbackLine feedback={manualFeedback} />
          </div>
          <p className="text-[10px] text-terminal-dim mt-2">
            Manual entries are stored as JPM observations with verification USER_ATTESTED and override the underlying
            source values (SEC filing facts in real-data mode, demonstration values otherwise) for the same
            metric/period.
          </p>
        </Panel>

        {/* ---------------- EXPORT / model config ---------------- */}
        <Panel title="Export" description="Observations carry full source metadata; the model JSON round-trips settings, assumptions, data and the report draft.">
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => exportObservationsCsv(observations)} disabled={observations.length === 0}>
              Observations CSV
            </button>
            <button className="btn" onClick={() => exportObservationsXlsx(observations)} disabled={observations.length === 0}>
              Observations XLSX
            </button>
            <button className="btn" onClick={exportConfig}>
              Model config JSON
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="btn cursor-pointer">
              Import model config
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={onModelFile}
              />
            </label>
            <span className="text-[10px] text-terminal-dim">Accepts files exported as jr-terminal-model/v1.</span>
          </div>
          <div className="mt-2">
            <FeedbackLine feedback={modelFeedback} />
          </div>
        </Panel>

        {/* ---------------- ABOUT ---------------- */}
        <Panel title="About" className="xl:col-span-2">
          <div className="text-[12px] text-terminal-muted leading-relaxed space-y-2">
            <p>
              JR TERMINAL is an independent, educational equity-research workspace for exploring banking financial
              statements, credit and capital metrics, forecasts, scenarios and valuation models. It is a
              student/educational build and is <span className="text-terminal-text">not affiliated with JPMorgan Chase
              &amp; Co.</span> or any other organisation.
            </p>
            <p>
              The application ships with a <span className="text-terminal-text">bundled SEC snapshot</span> built from
              the SEC EDGAR XBRL companyfacts API (real reported figures with per-value provenance) and defaults to it.
              A <span className="text-terminal-text">synthetic demonstration dataset</span> remains available from
              Settings → Data source for comparison — its values are not reported company results. Metrics absent from
              the SEC source are shown as unavailable (em dash / NO DATA), never as a substitute value.
            </p>
            <p className="text-terminal-dim">{DISCLAIMER}</p>
          </div>
        </Panel>
      </div>

      <footer className="px-4 py-3 border-t border-terminal-border text-[11px] text-terminal-dim">
        {DISCLAIMER}
      </footer>
    </div>
  );
}
