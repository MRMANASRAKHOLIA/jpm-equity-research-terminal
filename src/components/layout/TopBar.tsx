import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Settings as SettingsIcon, HelpCircle, ChevronDown, X, RefreshCw } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useModel } from '../../store/useModel';
import { DISCLAIMER, ALL_PERIODS, type FiscalPeriod } from '../../types';

interface TopBarProps {
  onOpenCommand: () => void;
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

  return (
    <header className="relative z-40 flex items-stretch h-[46px] border-b border-terminal-border bg-terminal-bg2 overflow-x-auto no-print">
      {/* Logo */}
      <div className="flex items-center gap-2 px-3 border-r border-terminal-border">
        <div className="w-5 h-5 border border-terminal-orange flex items-center justify-center">
          <span className="num text-[10px] font-semibold text-terminal-orange">JR</span>
        </div>
        <span className="num text-[13px] font-semibold tracking-widest text-terminal-orange">
          JR TERMINAL
        </span>
      </div>

      {/* Company selector */}
      <div className="relative flex items-center border-r border-terminal-border">
        <button
          className="flex items-center gap-2 px-3 h-full text-left hover:bg-terminal-hover"
          onClick={() => {
            setCompanyOpen((v) => !v);
            setStatusOpen(false);
            setHelpOpen(false);
          }}
        >
          <span className="num text-[13px] font-semibold text-terminal-text">JPM</span>
          <span className="text-[11px] text-terminal-muted hidden md:inline">
            JPMorgan Chase &amp; Co.
          </span>
          <span className="text-[10px] text-terminal-dim border border-terminal-border px-1">NYSE</span>
          <ChevronDown size={12} className="text-terminal-dim" />
        </button>
        {companyOpen && (
          <div className="absolute top-full left-0 w-72 panel p-3 shadow-2xl">
            <div className="label-xs mb-2">Company universe</div>
            <div className="flex items-center justify-between border border-terminal-orange bg-terminal-hover px-2 py-1.5">
              <span className="num text-[12px]">JPM — JPMorgan Chase &amp; Co.</span>
              <span className="text-[10px] text-terminal-orange">ACTIVE</span>
            </div>
            <p className="text-[11px] text-terminal-dim mt-2 leading-relaxed">
              {dataSource === 'SEC'
                ? 'This build ships one company model (JPMorgan Chase) running on SEC EDGAR XBRL filing data, with five filing-based peer banks. Import your own records via '
                : 'This build ships one company dataset (JPM, demonstration values). Import data for other tickers via '}
              <button className="text-terminal-blue underline" onClick={() => { setCompanyOpen(false); navigate('/settings'); }}>Settings → Data</button>
              {' '}— imported records appear in the data status panel.
            </p>
            <button className="btn mt-2 w-full justify-center" onClick={() => setCompanyOpen(false)}>
              <X size={12} /> Close
            </button>
          </div>
        )}
      </div>

      {/* Period */}
      <div className="flex items-center gap-2 px-3 border-r border-terminal-border">
        <span className="label-xs hidden lg:inline">Period</span>
        <select
          className="select num"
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

      {/* Data status */}
      <div className="relative flex items-center border-r border-terminal-border">
        <button
          className={`flex items-center gap-2 px-3 h-full ${hasDemo ? 'demo-stripe' : ''}`}
          onClick={() => {
            setStatusOpen((v) => !v);
            setCompanyOpen(false);
            setHelpOpen(false);
          }}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${hasDemo ? 'bg-terminal-orange' : 'bg-terminal-pos'}`} />
          <span className="text-[11px] uppercase tracking-wide text-terminal-muted">
            {hasDemo ? 'Demo data' : dataSource === 'SEC' ? 'SEC filings' : 'Imported'}
          </span>
          <span className="num text-[11px] text-terminal-dim">{dataSource === 'SEC' ? `${secCount} rec.` : `${importedCount} rec.`}</span>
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
          aria-label="Refresh live quotes"
          className="flex items-center gap-1.5 px-2.5 h-full border-l border-terminal-border text-[10px] uppercase tracking-wider text-terminal-muted hover:text-terminal-orange hover:bg-terminal-hover disabled:opacity-50"
        >
          <RefreshCw size={11} className={secStatus === 'REFRESHING' ? 'animate-spin text-terminal-orange' : ''} />
          {marketPrice.value != null && (
            <span className="num text-terminal-text hidden md:inline">${marketPrice.value.toFixed(2)}</span>
          )}
        </button>
        {statusOpen && (
          <div className="absolute top-full left-0 w-80 panel p-3 shadow-2xl">
            <div className="label-xs mb-2">Data status</div>
            <ul className="text-[11px] space-y-1">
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
            <p className="text-[10px] text-terminal-dim mt-2 leading-relaxed border-t border-terminal-border pt-2">
              {DISCLAIMER}
            </p>
            <div className="flex gap-2 mt-2">
              <button
                className="btn flex-1 justify-center"
                onClick={() => {
                  setStatusOpen(false);
                  navigate('/sources');
                }}
              >
                Sources
              </button>
              <button
                className="btn flex-1 justify-center"
                onClick={() => {
                  setStatusOpen(false);
                  navigate('/settings');
                }}
              >
                Import data
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Search / command */}
      <button
        className="flex items-center gap-2 px-3 flex-1 min-w-0 border-r border-terminal-border text-terminal-dim hover:text-terminal-muted hover:bg-terminal-hover"
        onClick={onOpenCommand}
      >
        <Search size={13} />
        <span className="text-[11px] truncate hidden sm:inline">
          Search or command — try “JPM VALUATION”
        </span>
        <span className="num text-[10px] border border-terminal-border px-1 ml-auto hidden md:inline">
          ⌘K
        </span>
      </button>

      {/* Saved status */}
      <div className="hidden xl:flex items-center px-3 border-r border-terminal-border">
        <span className="text-[10px] text-terminal-dim">
          {reportSavedAt ? `Report saved ${new Date(reportSavedAt).toLocaleTimeString()}` : 'Local model'}
        </span>
      </div>

      {/* Help */}
      <div className="relative flex items-center border-r border-terminal-border">
        <button
          className="px-3 h-full hover:bg-terminal-hover text-terminal-muted hover:text-terminal-orange"
          onClick={() => {
            setHelpOpen((v) => !v);
            setCompanyOpen(false);
            setStatusOpen(false);
          }}
          aria-label="Help"
        >
          <HelpCircle size={15} />
        </button>
        {helpOpen && (
          <div className="absolute top-full right-0 w-96 panel p-3 shadow-2xl">
            <div className="label-xs mb-2">Help &amp; keyboard shortcuts</div>
            <ul className="text-[11px] space-y-1 text-terminal-muted">
              <li><span className="num text-terminal-orange">⌘/Ctrl + K</span> — open command bar</li>
              <li><span className="num text-terminal-orange">↑ / ↓</span> — cycle suggestions</li>
              <li><span className="num text-terminal-orange">Enter</span> — run command</li>
              <li><span className="num text-terminal-orange">Esc</span> — close overlay</li>
            </ul>
            <div className="label-xs mt-3 mb-1">Example commands</div>
            <div className="flex flex-wrap gap-1">
              {['JPM', 'JPM IS', 'JPM BS', 'JPM NII', 'JPM CREDIT', 'JPM CAPITAL', 'JPM VALUATION', 'JPM FORECAST', 'JPM PEERS'].map((c) => (
                <span key={c} className="num text-[10px] border border-terminal-border px-1.5 py-0.5 text-terminal-dim">
                  {c}
                </span>
              ))}
            </div>
            <p className="text-[10px] text-terminal-dim mt-3 leading-relaxed border-t border-terminal-border pt-2">
              {DISCLAIMER}
            </p>
            <button className="btn mt-2 w-full justify-center" onClick={() => setHelpOpen(false)}>
              <X size={12} /> Close
            </button>
          </div>
        )}
      </div>

      {/* Settings */}
      <button
        className="flex items-center px-3 border-r border-terminal-border text-terminal-muted hover:text-terminal-orange hover:bg-terminal-hover"
        onClick={() => navigate('/settings')}
        aria-label="Settings"
      >
        <SettingsIcon size={15} />
      </button>

      {/* Project chip */}
      <div className="flex items-center px-3">
        <span className="num text-[10px] text-terminal-dim border border-terminal-border px-2 py-1">
          PROJECT · JPM RESEARCH · LOCAL
        </span>
      </div>
    </header>
  );
}
