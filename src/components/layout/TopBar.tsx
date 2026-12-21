import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Settings as SettingsIcon,
  HelpCircle,
  ChevronDown,
  X,
  RefreshCw,
  Radio,
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useModel } from '../../store/useModel';
import { DISCLAIMER, ALL_PERIODS, type FiscalPeriod } from '../../types';

interface TopBarProps {
  onOpenCommand: () => void;
}

/** Vertical hairline divider that reads as a machined seam. */
function Seam() {
  return <span className="h-full w-px shrink-0 bg-terminal-border" aria-hidden />;
}

export default function TopBar({ onOpenCommand }: TopBarProps) {
  const navigate = useNavigate();
  const selectedPeriod = useStore((s) => s.selectedPeriod);
  const setSelectedPeriod = useStore((s) => s.setSelectedPeriod);
  const settings = useStore((s) => s.settings);
  const observations = useStore((s) => s.observations);
  const dataSource = useStore((s) => s.dataSource);
  const reportSavedAt = useStore((s) => s.reportSavedAt);
  const marketPrice = useStore((s) => s.marketPrice);
  const secStatus = useStore((s) => s.secStatus);
  const secError = useStore((s) => s.secError);
  const refreshQuotes = useStore((s) => s.refreshQuotes);
  const model = useModel();

  const [companyOpen, setCompanyOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const demoCount = model.order.filter((p) => model.resolved[p]?.isDemo).length;
  const importedCount = observations.length;
  const hasDemo = demoCount > 0 && settings.showDemoBanner && dataSource === 'DEMO';
  const secCount = useStore((s) => s.secObservations.length);

  const classificationCounts = observations.reduce<Record<string, number>>((acc, o) => {
    acc[o.classification] = (acc[o.classification] ?? 0) + 1;
    return acc;
  }, {});

  const closeAll = () => {
    setCompanyOpen(false);
    setStatusOpen(false);
    setHelpOpen(false);
  };

  return (
    <header className="relative z-40 shrink-0 border-b border-terminal-border bg-terminal-bg2 no-print">
      <div className="flex h-[52px] min-w-0 items-stretch overflow-x-auto overflow-y-visible">
        {/* ---------------------------------------------------- brand */}
        <div className="flex shrink-0 items-center gap-2.5 px-3.5">
          <span
            className="flex h-[22px] w-[22px] items-center justify-center border border-terminal-orange/80 bg-terminal-orange/10"
            aria-hidden
          >
            <span className="num text-[10px] font-bold leading-none text-terminal-orange">JR</span>
          </span>
          <span className="flex flex-col leading-none">
            <span className="num text-[12px] font-semibold tracking-[0.18em] text-terminal-text">
              JR TERMINAL
            </span>
            <span className="mt-[3px] text-[8.5px] font-semibold uppercase tracking-[0.28em] text-terminal-dim">
              Equity Research
            </span>
          </span>
        </div>

        <Seam />

        {/* --------------------------------------------------- ticker */}
        <div className="relative flex shrink-0 items-center">
          <button
            className="flex h-full items-center gap-2.5 px-3.5 text-left transition-colors hover:bg-terminal-hover"
            onClick={() => {
              setCompanyOpen((v) => !v);
              setStatusOpen(false);
              setHelpOpen(false);
            }}
            aria-expanded={companyOpen}
          >
            <span className="num text-[15px] font-semibold tracking-tight text-terminal-orange">
              JPM
            </span>
            <span className="hidden h-4 w-px bg-terminal-border sm:block" aria-hidden />
            <span className="hidden max-w-[168px] truncate text-[11.5px] text-terminal-muted sm:block">
              JPMorgan Chase &amp; Co.
            </span>
            <span className="num border border-terminal-border px-1.5 py-[1px] text-[9px] tracking-[0.14em] text-terminal-dim">
              NYSE
            </span>
            <ChevronDown
              size={12}
              className={`text-terminal-dim transition-transform ${companyOpen ? 'rotate-180 text-terminal-orange' : ''}`}
            />
          </button>
          {companyOpen && (
            <div className="absolute top-full left-0 z-50 w-80 panel p-3 shadow-overlay">
              <div className="label-xs mb-2">Company universe</div>
              <div className="flex items-center justify-between border border-terminal-orange/70 bg-terminal-orange/10 px-2 py-1.5">
                <span className="num text-[12px]">JPM — JPMorgan Chase &amp; Co.</span>
                <span className="text-[10px] font-semibold tracking-wider text-terminal-orange">
                  ACTIVE
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-terminal-dim">
                {dataSource === 'SEC'
                  ? 'This build ships one company model (JPMorgan Chase) running on SEC EDGAR XBRL filing data, with five filing-based peer banks. Import your own records via '
                  : 'This build ships one company dataset (JPM, demonstration values). Import data for other tickers via '}
                <button
                  className="text-terminal-blue underline underline-offset-2 hover:text-terminal-orange"
                  onClick={() => {
                    closeAll();
                    navigate('/settings');
                  }}
                >
                  Settings → Data
                </button>
                {' '}— imported records appear in the data status panel.
              </p>
              <button className="btn mt-2.5 w-full justify-center" onClick={closeAll}>
                <X size={12} /> Close
              </button>
            </div>
          )}
        </div>

        <Seam />

        {/* --------------------------------------------------- period */}
        <div className="flex shrink-0 items-center gap-2 px-3.5">
          <span className="label-xs hidden lg:inline">Period</span>
          <select
            className="select num py-1"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value as FiscalPeriod)}
            aria-label="Reporting period"
          >
            {ALL_PERIODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <Seam />

        {/* ------------------------------------------------ data status */}
        <div className="relative flex shrink-0 items-center">
          <button
            className={`flex h-full items-center gap-2 px-3.5 transition-colors hover:bg-terminal-hover ${
              hasDemo ? 'demo-stripe' : ''
            }`}
            onClick={() => {
              setStatusOpen((v) => !v);
              setCompanyOpen(false);
              setHelpOpen(false);
            }}
            aria-expanded={statusOpen}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hasDemo
                  ? 'bg-terminal-orange'
                  : secStatus === 'ERROR'
                    ? 'bg-terminal-neg'
                    : secStatus === 'REFRESHING'
                      ? 'animate-pulse bg-terminal-orange'
                      : 'bg-terminal-pos'
              }`}
              aria-hidden
            />
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-terminal-muted">
              {hasDemo ? 'Demo data' : dataSource === 'SEC' ? 'SEC filings' : 'Imported'}
            </span>
            <span className="num text-[10px] text-terminal-dim">
              {dataSource === 'SEC' ? `${secCount} rec.` : `${importedCount} rec.`}
            </span>
            <ChevronDown
              size={11}
              className={`text-terminal-dim transition-transform ${statusOpen ? 'rotate-180 text-terminal-orange' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => void refreshQuotes()}
            disabled={secStatus === 'REFRESHING'}
            title={
              secError
                ? `Last refresh failed: ${secError}`
                : marketPrice.value != null
                  ? `JPM $${marketPrice.value.toFixed(2)} (${marketPrice.asOf ?? 'snapshot'}) — click to refresh live quotes`
                  : 'Refresh live market quotes'
            }
            aria-label="Refresh live market quotes"
            className="flex h-full items-center gap-1.5 border-l border-terminal-border px-3 text-[10px] uppercase tracking-wider text-terminal-muted transition-colors hover:bg-terminal-hover hover:text-terminal-orange disabled:opacity-50"
          >
            <RefreshCw
              size={11}
              className={secStatus === 'REFRESHING' ? 'animate-spin text-terminal-orange' : ''}
            />
            {marketPrice.value != null && (
              <span className="num hidden text-terminal-text md:inline">
                ${marketPrice.value.toFixed(2)}
              </span>
            )}
          </button>

          {statusOpen && (
            <div className="absolute top-full left-0 z-50 w-80 panel p-3 shadow-overlay">
              <div className="label-xs mb-2">Data status</div>
              <ul className="space-y-1.5 text-[11px]">
                <li className="flex justify-between">
                  <span className="text-terminal-muted">Demonstration periods</span>
                  <span className="num text-terminal-orange">{demoCount}</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-terminal-muted">Imported / manual records</span>
                  <span className="num text-terminal-text">{importedCount}</span>
                </li>
                {Object.entries(classificationCounts).map(([k, v]) => (
                  <li key={k} className="flex justify-between">
                    <span className="text-terminal-dim">{k}</span>
                    <span className="num text-terminal-muted">{v}</span>
                  </li>
                ))}
                <li className="flex justify-between">
                  <span className="text-terminal-muted">Forecast periods</span>
                  <span className="num text-terminal-blue">FY2027E–FY2031E</span>
                </li>
              </ul>
              <p className="mt-2 border-t border-terminal-border pt-2 text-[10px] leading-relaxed text-terminal-dim">
                {DISCLAIMER}
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  className="btn flex-1 justify-center"
                  onClick={() => {
                    closeAll();
                    navigate('/sources');
                  }}
                >
                  Sources
                </button>
                <button
                  className="btn flex-1 justify-center"
                  onClick={() => {
                    closeAll();
                    navigate('/settings');
                  }}
                >
                  Import data
                </button>
              </div>
            </div>
          )}
        </div>

        <Seam />

        {/* --------------------------------------------------- quote */}
        <div className="hidden shrink-0 items-center gap-2.5 px-3.5 xl:flex">
          <Radio size={11} className="text-terminal-blue" aria-hidden />
          <span className="flex flex-col leading-none">
            <span className="num text-[12px] font-medium text-terminal-text">
              {marketPrice.value != null ? `$${marketPrice.value.toFixed(2)}` : '—'}
            </span>
            <span className="mt-[3px] text-[8.5px] uppercase tracking-[0.16em] text-terminal-dim">
              {marketPrice.value != null
                ? (marketPrice.asOf ?? 'snapshot quote')
                : 'quote unavailable'}
            </span>
          </span>
        </div>

        <Seam />

        {/* -------------------------------------------------- command */}
        <button
          className="group flex min-w-0 flex-1 items-center gap-2.5 px-3.5 text-terminal-dim transition-colors hover:bg-terminal-hover hover:text-terminal-muted"
          onClick={onOpenCommand}
        >
          <Search size={13} className="shrink-0" />
          <span className="truncate text-[11.5px]">
            Search or command — try <span className="num text-terminal-orange">JPM VALUATION</span>
          </span>
          <span className="num ml-auto hidden shrink-0 border border-terminal-border px-1.5 py-[1px] text-[9.5px] text-terminal-dim group-hover:border-terminal-orange/50 group-hover:text-terminal-orange md:inline">
            ⌘K
          </span>
        </button>

        <Seam />

        {/* ---------------------------------------------------- saved */}
        <div className="hidden shrink-0 items-center gap-2 px-3.5 2xl:flex">
          <span
            className={`h-1.5 w-1.5 rounded-full ${reportSavedAt ? 'bg-terminal-pos' : 'bg-terminal-dim'}`}
            aria-hidden
          />
          <span className="num text-[10px] text-terminal-dim">
            {reportSavedAt
              ? `Report saved ${new Date(reportSavedAt).toLocaleTimeString()}`
              : 'Local model'}
          </span>
        </div>

        {/* ----------------------------------------------------- help */}
        <div className="relative flex shrink-0 items-center">
          <button
            className="flex h-full items-center px-3.5 text-terminal-muted transition-colors hover:bg-terminal-hover hover:text-terminal-orange"
            onClick={() => {
              setHelpOpen((v) => !v);
              setCompanyOpen(false);
              setStatusOpen(false);
            }}
            aria-label="Help and keyboard shortcuts"
            aria-expanded={helpOpen}
          >
            <HelpCircle size={15} />
          </button>
          {helpOpen && (
            <div className="absolute top-full right-0 z-50 w-96 panel p-3 shadow-overlay">
              <div className="label-xs mb-2">Help &amp; keyboard shortcuts</div>
              <ul className="space-y-1.5 text-[11px] text-terminal-muted">
                <li>
                  <span className="num text-terminal-orange">⌘/Ctrl + K</span> — open command bar
                </li>
                <li>
                  <span className="num text-terminal-orange">↑ / ↓</span> — cycle suggestions
                </li>
                <li>
                  <span className="num text-terminal-orange">Enter</span> — run command
                </li>
                <li>
                  <span className="num text-terminal-orange">Esc</span> — close overlay
                </li>
              </ul>
              <div className="label-xs mb-1 mt-3.5">Example commands</div>
              <div className="flex flex-wrap gap-1">
                {[
                  'JPM',
                  'JPM IS',
                  'JPM BS',
                  'JPM NII',
                  'JPM CREDIT',
                  'JPM CAPITAL',
                  'JPM DCF',
                  'JPM VALUATION',
                  'JPM FORECAST',
                  'JPM PEERS',
                ].map((c) => (
                  <span
                    key={c}
                    className="num border border-terminal-border px-1.5 py-0.5 text-[10px] text-terminal-dim"
                  >
                    {c}
                  </span>
                ))}
              </div>
              <p className="mt-3 border-t border-terminal-border pt-2 text-[10px] leading-relaxed text-terminal-dim">
                {DISCLAIMER}
              </p>
              <button className="btn mt-2.5 w-full justify-center" onClick={closeAll}>
                <X size={12} /> Close
              </button>
            </div>
          )}
        </div>

        <Seam />

        {/* ------------------------------------------------- settings */}
        <button
          className="flex shrink-0 items-center px-3.5 text-terminal-muted transition-colors hover:bg-terminal-hover hover:text-terminal-orange"
          onClick={() => navigate('/settings')}
          aria-label="Settings"
        >
          <SettingsIcon size={15} />
        </button>
      </div>
    </header>
  );
}
