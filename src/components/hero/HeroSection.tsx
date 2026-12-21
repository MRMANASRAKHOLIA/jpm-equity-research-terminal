import { lazy, Suspense, useMemo, type ReactNode } from 'react';
import { Activity, BadgeCheck, CircleDot, Database, Radio, ShieldCheck } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useFormat, useModel } from '../../store/useModel';
import { periodType } from '../../types';

const FinancialCity = lazy(() => import('./FinancialCity'));

/* ------------------------------------------------------------------ */
/* Small parts                                                         */
/* ------------------------------------------------------------------ */

function StatusChip({
  icon,
  label,
  value,
  tone,
  live = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: 'pos' | 'warn' | 'neg' | 'mute';
  live?: boolean;
}) {
  const tones: Record<string, string> = {
    pos: 'border-terminal-pos/50 text-terminal-pos',
    warn: 'border-terminal-orange/55 text-terminal-orange',
    neg: 'border-terminal-neg/60 text-terminal-neg',
    mute: 'border-terminal-border text-terminal-muted',
  };
  const dot: Record<string, string> = {
    pos: 'bg-terminal-pos',
    warn: 'bg-terminal-orange',
    neg: 'bg-terminal-neg',
    mute: 'bg-terminal-dim',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-1 bg-terminal-navy/70 backdrop-blur-[2px] ${tones[tone]}`}
      title={value}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        <span className={`absolute inset-0 rounded-full ${dot[tone]} ${live ? 'animate-ping opacity-70' : ''}`} />
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${dot[tone]}`} />
      </span>
      <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-terminal-dim">
        {label}
      </span>
      <span className="num text-[10px] font-medium tracking-wide">{value}</span>
      <span className="opacity-60" aria-hidden>
        {icon}
      </span>
    </span>
  );
}

interface HeroKpi {
  label: string;
  value: string;
  delta: string | null;
  dir: 'up' | 'down' | 'flat' | null;
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

/**
 * Cinematic overview hero: a perspective-projected financial district behind a
 * restrained terminal identity block, live status chips and headline KPIs.
 * Every figure is read from the model/store — nothing is decorative data.
 */
export default function HeroSection() {
  const model = useModel();
  const f = useFormat();
  const selectedPeriod = useStore((s) => s.selectedPeriod);
  const dataSource = useStore((s) => s.dataSource);
  const secStatus = useStore((s) => s.secStatus);
  const secError = useStore((s) => s.secError);
  const marketPrice = useStore((s) => s.marketPrice);
  const observations = useStore((s) => s.observations.length);
  const reportSavedAt = useStore((s) => s.reportSavedAt);

  const pType = periodType(selectedPeriod);
  const resolved = model.resolved[selectedPeriod] ?? null;
  const orderIdx = model.order.indexOf(selectedPeriod);
  const prevPeriod = orderIdx > 0 ? model.order[orderIdx - 1] : null;
  const prev = prevPeriod ? model.resolved[prevPeriod] ?? null : null;

  const kpis = useMemo<HeroKpi[]>(() => {
    if (!resolved) return [];
    const c = resolved.derived;
    const p = prev?.derived;
    const spec: [string, number | null, number | null, 'num' | 'usd' | 'pct'][] = [
      ['Total net revenue', c.income.totalNetRevenue, p?.income.totalNetRevenue ?? null, 'num'],
      ['Net income', c.income.netIncome, p?.income.netIncome ?? null, 'num'],
      ['Diluted EPS', c.income.dilutedEps, p?.income.dilutedEps ?? null, 'usd'],
      ['Net interest income', c.income.netInterestIncome, p?.income.netInterestIncome ?? null, 'num'],
    ];
    return spec.map(([label, value, previous, fmt]) => {
      const render = (v: number | null): string =>
        v == null ? '—' : fmt === 'usd' ? f.usd(v) : fmt === 'pct' ? f.pct(v) : f.num(v);
      let dir: HeroKpi['dir'] = null;
      let delta: string | null = null;
      if (value != null && previous != null && previous !== 0) {
        const chg = (value - previous) / Math.abs(previous);
        dir = chg > 0.0005 ? 'up' : chg < -0.0005 ? 'down' : 'flat';
        delta = `${chg > 0 ? '+' : ''}${(chg * 100).toFixed(1)}%`;
      }
      return { label, value: render(value), delta, dir };
    });
  }, [resolved, prev, f]);

  const verification =
    dataSource === 'SEC'
      ? { tone: 'pos' as const, label: 'Source', value: 'SEC EDGAR XBRL', icon: <ShieldCheck size={11} /> }
      : { tone: 'warn' as const, label: 'Source', value: 'Demonstration data', icon: <Database size={11} /> };

  const feed =
    secStatus === 'REFRESHING'
      ? { tone: 'warn' as const, value: 'Refreshing filings…', live: true }
      : secStatus === 'ERROR'
        ? { tone: 'neg' as const, value: secError ? 'Feed error' : 'Feed unavailable', live: false }
        : { tone: 'pos' as const, value: 'Filings loaded', live: false };

  const quote =
    marketPrice.value != null
      ? {
          tone: 'pos' as const,
          value: `${f.usd(marketPrice.value)}${marketPrice.asOf ? ` · ${marketPrice.asOf}` : ''}`,
          live: false,
        }
      : { tone: 'mute' as const, value: 'Quote unavailable', live: false };

  return (
    <section className="relative isolate overflow-hidden border-b border-terminal-border bg-terminal-navy">
      {/* 3D financial district -------------------------------------- */}
      <div className="absolute inset-0 z-0">
        <Suspense
          fallback={
            <div
              className="h-full w-full"
              style={{
                background:
                  'radial-gradient(120% 80% at 50% 100%, #16202e 0%, #0b111b 55%, #05070c 100%)',
              }}
            />
          }
        >
          <FinancialCity />
        </Suspense>
      </div>

      {/* Readability scrims ------------------------------------------ */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,10,14,0.93) 0%, rgba(8,10,14,0.72) 32%, rgba(8,10,14,0.12) 58%, rgba(8,10,14,0.34) 100%)',
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,10,14,0.80) 0%, rgba(8,10,14,0.12) 30%, rgba(8,10,14,0.30) 62%, rgba(8,10,14,0.88) 100%)',
        }}
        aria-hidden
      />

      {/* Content ------------------------------------------------------ */}
      <div className="relative z-10 px-4 pt-5 pb-4 sm:px-6">
        <div className="flex flex-wrap items-start gap-4">
          {/* Identity */}
          <div className="min-w-0 flex-1" style={{ animation: 'fade-up .55s cubic-bezier(.16,1,.3,1) both' }}>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="rail h-4" aria-hidden />
              <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.34em] text-terminal-muted">
                JPMorgan Chase &amp; Co.
              </span>
              <span className="hidden h-px w-8 bg-terminal-border sm:block" aria-hidden />
              <span className="num whitespace-nowrap text-[10px] tracking-[0.2em] text-terminal-dim">NYSE · FS</span>
            </div>

            <div className="mt-2 flex items-end gap-3">
              <h1
                className="num text-[54px] sm:text-[76px] font-semibold leading-[0.86] tracking-[-0.03em] text-terminal-text"
                style={{ textShadow: '0 0 44px rgba(255,153,0,0.28)' }}
              >
                JPM
              </h1>
              <div className="pb-1.5 sm:pb-2.5">
                <div className="h-6 w-px bg-terminal-orange/60" aria-hidden />
              </div>
              <div className="min-w-0 pb-1 sm:pb-2">
                <div className="text-[13px] sm:text-[17px] font-semibold uppercase tracking-[0.16em] text-terminal-orange">
                  Equity Research
                </div>
                <div className="text-[11px] sm:text-[13px] uppercase tracking-[0.4em] text-terminal-muted">
                  Terminal
                </div>
              </div>
            </div>

            <p className="mt-3 max-w-xl text-[11.5px] leading-relaxed text-terminal-muted">
              Institutional-grade banking research workstation — reported fundamentals, credit and
              capital analysis, forecast engine and multi-method valuation, with every figure
              traceable to its source and classification.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusChip
                icon={verification.icon}
                label="Verification"
                value={verification.value}
                tone={verification.tone}
              />
              <StatusChip
                icon={<Radio size={11} />}
                label="Market"
                value={quote.value}
                tone={quote.tone}
                live={quote.live}
              />
              <StatusChip
                icon={secStatus === 'IDLE' ? <BadgeCheck size={11} /> : <Activity size={11} />}
                label="Filings"
                value={feed.value}
                tone={feed.tone}
                live={feed.live}
              />
            </div>
          </div>

          {/* Reporting period console */}
          <div
            className="w-full sm:w-[268px] shrink-0 panel p-3"
            style={{ animation: 'fade-up .55s .12s cubic-bezier(.16,1,.3,1) both' }}
          >
            <div className="flex items-center justify-between">
              <span className="label-xs">Reporting period</span>
              <span
                className={`num text-[9px] border px-1.5 py-0.5 ${
                  pType === 'ACTUAL'
                    ? 'border-terminal-pos/60 text-terminal-pos'
                    : pType === 'ESTIMATE'
                      ? 'border-terminal-orange/60 text-terminal-orange'
                      : 'border-terminal-blue/60 text-terminal-blue'
                }`}
              >
                {pType}
              </span>
            </div>
            <div className="num mt-1.5 text-[30px] font-semibold leading-none tracking-tight text-terminal-text">
              {selectedPeriod.replace('FY', '')}
              {pType !== 'ACTUAL' ? <span className="text-terminal-orange">{'\u00A0'}·</span> : null}
            </div>
            <div className="mt-1 text-[10px] text-terminal-dim num">
              {prevPeriod ? `prior period ${prevPeriod.replace('FY', '')}` : 'no prior period'}
            </div>

            <dl className="mt-3 space-y-1.5 border-t border-terminal-border pt-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[10px] uppercase tracking-wider text-terminal-dim">Observations</dt>
                <dd className="num text-[11px] text-terminal-text">{observations}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[10px] uppercase tracking-wider text-terminal-dim">Periods</dt>
                <dd className="num text-[11px] text-terminal-text">{model.order.length}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[10px] uppercase tracking-wider text-terminal-dim">Report saved</dt>
                <dd className="num text-[11px] text-terminal-text">
                  {reportSavedAt ? new Date(reportSavedAt).toLocaleTimeString() : '—'}
                </dd>
              </div>
            </dl>

            <div className="mt-2.5 flex items-center gap-1.5 border-t border-terminal-border pt-2 text-[9.5px] text-terminal-dim">
              <CircleDot size={10} className="shrink-0 text-terminal-orange" aria-hidden />
              <span className="truncate">
                {dataSource === 'SEC'
                  ? 'Filed figures · CIK 0000019617'
                  : 'Synthetic demonstration dataset'}
              </span>
            </div>
          </div>
        </div>

        {/* Headline KPIs */}
        <div
          className="mt-4 grid grid-cols-2 gap-px overflow-hidden border border-terminal-border bg-terminal-border/70 lg:grid-cols-4"
          style={{ animation: 'fade-up .55s .22s cubic-bezier(.16,1,.3,1) both' }}
        >
          {(kpis.length
            ? kpis
            : (['Total net revenue', 'Net income', 'Diluted EPS', 'Net interest income'].map(
                (label) => ({ label, value: '—', delta: null, dir: null }),
              ) as HeroKpi[])
          ).map((k) => (
            <div key={k.label} className="group bg-terminal-bg2/85 px-3 py-2.5 backdrop-blur-[2px]">
              <div className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-terminal-dim">
                {k.label}
              </div>
              <div className="num mt-1 text-[19px] font-semibold leading-none tabular-nums text-terminal-text transition-colors group-hover:text-terminal-orange">
                {k.value}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                {k.delta && k.dir && (
                  <span
                    className={`num text-[10px] ${
                      k.dir === 'up' ? 'pos' : k.dir === 'down' ? 'neg' : 'text-terminal-dim'
                    }`}
                  >
                    {k.dir === 'up' ? '▲' : k.dir === 'down' ? '▼' : '▪'} {k.delta}
                  </span>
                )}
                <span className="num text-[9px] text-terminal-dim">
                  {selectedPeriod} vs {prevPeriod ?? '—'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
