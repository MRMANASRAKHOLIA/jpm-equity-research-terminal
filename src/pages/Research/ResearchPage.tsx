import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import { REPORT_SECTIONS, selectMergedPeers, useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useFormat, useModel } from '../../store/useModel';
import { DISCLAIMER, type FiscalPeriod, type StatementRow } from '../../types';
import { SOURCE_LIBRARY } from '../../data/sources';
import { buildStatementRows } from '../../data/statementRows';
import { downloadFile, exportStatementCsv } from '../../data/exports/exporters';
import { buildSectionSnapshot, type SnapshotCtx } from './snapshots';

/* ------------------------------------------------------------------ */
/* Export helpers                                                      */
/* ------------------------------------------------------------------ */

function buildMarkdown(sections: { id: string; title: string; body: string }[], savedAt: string | null): string {
  const lines: string[] = [
    '# JR TERMINAL — Research Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    savedAt ? `Draft saved: ${savedAt}` : 'Draft not saved yet.',
    '',
    '> All forecasts, assumptions and opinions in this report are user- or model-generated.',
    '> This build does not auto-generate investment conclusions.',
    '',
    `> ${DISCLAIMER}`,
    '',
    '---',
    '',
  ];
  for (const s of sections) {
    lines.push(`## ${s.title}`, '', s.body.trim() || '_(no content written)_', '');
  }
  lines.push('---', '', '## Disclaimer', '', DISCLAIMER, '');
  return lines.join('\n');
}

/** Merge single-period income rows across FY2021–FY2026E into one table. */
function buildIncomeRowsForExport(
  model: ReturnType<typeof useModel>,
  periods: FiscalPeriod[],
): { rows: StatementRow[]; available: FiscalPeriod[] } {
  const merged = new Map<string, StatementRow>();
  const available: FiscalPeriod[] = [];
  for (const p of periods) {
    const resolved = model.resolved[p];
    if (!resolved) continue;
    available.push(p);
    const rows = buildStatementRows('income', {
      period: p,
      inputs: resolved.inputs,
      derived: resolved.derived,
      classifications: resolved.classifications,
    });
    for (const row of rows) {
      const existing = merged.get(row.id);
      if (existing) existing.values = { ...existing.values, ...row.values };
      else merged.set(row.id, { ...row, values: { ...row.values } });
    }
  }
  return { rows: Array.from(merged.values()), available };
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const HISTORY_PERIODS: FiscalPeriod[] = ['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025', 'FY2026E'];

export default function ResearchPage() {
  const report = useStore((s) => s.report);
  const reportSavedAt = useStore((s) => s.reportSavedAt);
  const setReportSection = useStore((s) => s.setReportSection);
  const markReportSaved = useStore((s) => s.markReportSaved);
  const scenarios = useStore((s) => s.scenarios);
  const activeScenario = useStore((s) => s.activeScenario);
  const assumptions = useStore((s) => s.assumptions);
  const peers = useStore(useShallow(selectMergedPeers));
  const includedPeers = useStore((s) => s.includedPeers);
  const marketPrice = useStore((s) => s.marketPrice.value);
  const dataSource = useStore((s) => s.dataSource);
  const observations = useStore((s) => s.observations);
  const secObservations = useStore((s) => s.secObservations);

  const model = useModel();
  const fmt = useFormat();

  const rootRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string>(REPORT_SECTIONS[0].id);
  const [stickyTop, setStickyTop] = useState(61);

  /* Measure the sticky band (demo banner + page header) so the toolbar and
     TOC can dock directly beneath it. Re-measured on scroll/resize so a
     dismissed demo banner is accounted for. */
  const calcSticky = useCallback(() => {
    const main = document.querySelector('main');
    const root = rootRef.current;
    if (!main || !root) return;
    let top = 0;
    for (const child of Array.from(main.children)) {
      if (child === root) break;
      if (child instanceof HTMLElement && getComputedStyle(child).position === 'sticky') {
        top += child.offsetHeight;
      }
    }
    const first = root.firstElementChild;
    if (first instanceof HTMLElement && getComputedStyle(first).position === 'sticky') {
      top += first.offsetHeight;
    }
    setStickyTop((prev) => (prev === top ? prev : top));
  }, []);

  useEffect(() => {
    calcSticky();
    window.addEventListener('resize', calcSticky);
    return () => window.removeEventListener('resize', calcSticky);
  }, [calcSticky]);

  /* Scroll-spy: highlight the TOC entry for the section in view. */
  useEffect(() => {
    const scroller = document.querySelector('main');
    if (!scroller) return;
    const onScroll = () => {
      calcSticky();
      const threshold = scroller.getBoundingClientRect().top + stickyTop + 120;
      let current = REPORT_SECTIONS[0].id;
      for (const s of REPORT_SECTIONS) {
        const el = document.getElementById(`sec-${s.id}`);
        if (el && el.getBoundingClientRect().top <= threshold) current = s.id;
      }
      setActiveId(current);
    };
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [stickyTop]);

  const scrollTo = (id: string) => {
    document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* Snapshot context (recomputed only when inputs change). */
  const snapshotCtx = useMemo<SnapshotCtx>(
    () => ({
      model,
      fmt,
      scenarios,
      activeScenario,
      assumptions,
      peers,
      includedPeers,
      marketPrice,
      observations,
      secObservations,
      dataSource,
    }),
    [model, fmt, scenarios, activeScenario, assumptions, peers, includedPeers, marketPrice, observations, secObservations, dataSource],
  );

  const insertSnapshot = useCallback(
    (id: string) => {
      const items = buildSectionSnapshot(id, snapshotCtx);
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const block = [
        `--- DATA SNAPSHOT — ${stamp} (model figures, ${activeScenario} scenario) ---`,
        ...items.map((i) => `${i.label}: ${i.value}`),
        '--- end snapshot ---',
      ].join('\n');
      const current = report.find((r) => r.id === id)?.body ?? '';
      setReportSection(id, current.trim() ? `${current}\n\n${block}` : block);
    },
    [snapshotCtx, report, setReportSection, activeScenario],
  );

  const saveDraft = () => markReportSaved();

  const exportPdf = () => window.print();

  const exportMarkdown = () => {
    const md = buildMarkdown(report, reportSavedAt);
    downloadFile('jr-terminal-report.md', md, 'text/markdown;charset=utf-8');
  };

  const exportTables = () => {
    const { rows, available } = buildIncomeRowsForExport(model, HISTORY_PERIODS);
    if (rows.length === 0 || available.length === 0) return;
    exportStatementCsv(
      rows,
      available,
      'jpm-income-statement-fy2021-fy2026e',
      [
        'JR TERMINAL — income statement export (FY2021–FY2026E)',
        `Generated: ${new Date().toISOString()}`,
        'USD millions unless the row states otherwise. FY2026E is an estimate.',
        `Scenario: ${activeScenario}`,
      ],
    );
  };

  const clearDraft = () => {
    if (!window.confirm('Clear every report section? This cannot be undone.')) return;
    for (const s of REPORT_SECTIONS) setReportSection(s.id, '');
  };

  const savedLabel = reportSavedAt
    ? `Saved ${new Date(reportSavedAt).toLocaleString()}`
    : 'Draft not saved yet';

  const sectionsWithSources = (id: string) => id === 'sources';

  return (
    <div ref={rootRef}>
      <PageHeader
        index="10"
        title="Research Report"
        subtitle="Fifteen-section research workspace. Every section is user-authored and persisted in the browser; data snapshots pull live model figures."
        actions={<span className="num text-[10px] text-terminal-dim">{savedLabel}</span>}
      />

      {/* Prominent disclosure banner */}
      <div className="mx-4 mt-3 mb-3 p-3 border border-terminal-orange/60 bg-[#1a1204] demo-stripe">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-terminal-orange">
          Model-generated research workspace
        </div>
        <p className="text-[12px] text-terminal-text mt-1 leading-relaxed">
          All forecasts, assumptions and opinions in this report are user- or model-generated. This build does not
          auto-generate investment conclusions.
        </p>
        <p className="text-[11px] text-terminal-muted mt-1">{DISCLAIMER}</p>
      </div>

      {/* Sticky toolbar */}
      <div
        className="sticky z-10 px-4 py-2 border-y border-terminal-border bg-terminal-bg2 flex flex-wrap items-center gap-2 no-print"
        style={{ top: stickyTop }}
      >
        <button className="btn" onClick={saveDraft} title="Store a saved timestamp for this draft">
          Save draft
        </button>
        <span className="num text-[10px] text-terminal-dim">{reportSavedAt ? new Date(reportSavedAt).toLocaleTimeString() : '—'}</span>
        <span className="w-px h-4 bg-terminal-border mx-1" />
        <button className="btn" onClick={exportPdf} title="Opens the browser print dialog">
          Export PDF
        </button>
        <span className="text-[10px] text-terminal-dim">uses browser print → Save as PDF</span>
        <span className="w-px h-4 bg-terminal-border mx-1" />
        <button className="btn" onClick={exportMarkdown}>
          Export report (.md)
        </button>
        <button
          className="btn"
          onClick={exportTables}
          title="Income statement rows FY2021–FY2026E as CSV"
        >
          Export tables
        </button>
        <span className="w-px h-4 bg-terminal-border mx-1" />
        <button className="btn hover:border-terminal-neg hover:text-terminal-neg" onClick={clearDraft}>
          Clear draft
        </button>
        <span className="ml-auto num text-[10px] text-terminal-dim">
          {report.reduce((n, s) => n + s.body.length, 0).toLocaleString()} chars total
        </span>
      </div>

      <div className="flex gap-4 p-4 items-start">
        {/* TOC sidebar */}
        <nav
          className="hidden lg:block w-52 shrink-0 no-print"
          style={{ position: 'sticky', top: stickyTop + 44 }}
          aria-label="Report table of contents"
        >
          <div className="panel">
            <div className="panel-title">Contents</div>
            <ol className="py-1">
              {REPORT_SECTIONS.map((s) => {
                const body = report.find((r) => r.id === s.id)?.body ?? '';
                const active = activeId === s.id;
                return (
                  <li key={s.id}>
                    <button
                      onClick={() => scrollTo(s.id)}
                      className={`w-full text-left px-2.5 py-1.5 text-[11px] border-l-2 transition-colors ${
                        active
                          ? 'border-terminal-orange text-terminal-orange bg-terminal-hover'
                          : 'border-transparent text-terminal-muted hover:text-terminal-text hover:bg-terminal-hover'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate">{s.title}</span>
                        <span className={`num text-[9px] ${body ? 'text-terminal-pos' : 'text-terminal-dim'}`}>
                          {body ? `${body.length}` : '—'}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </nav>

        {/* Section cards */}
        <div className="flex-1 min-w-0 space-y-3">
          {REPORT_SECTIONS.map((section) => {
            const body = report.find((r) => r.id === section.id)?.body ?? '';
            const chars = body.length;
            const words = body.trim() ? body.trim().split(/\s+/).length : 0;
            return (
              <section
                key={section.id}
                id={`sec-${section.id}`}
                className="panel scroll-mt-6"
                style={{ scrollMarginTop: stickyTop + 52 }}
              >
                <div className="flex items-center gap-2 px-3 py-2 border-b border-terminal-border">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-terminal-orange">
                    {section.title}
                  </h2>
                  <span
                    className="text-[9px] uppercase tracking-wider border border-terminal-border px-1 py-px text-terminal-dim"
                    title="Written by the user or assembled from data snapshots — never auto-generated by the app."
                  >
                    user-authored
                  </span>
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      className="btn"
                      onClick={() => insertSnapshot(section.id)}
                      title="Append the current model figures for this section as plain text"
                    >
                      Insert data snapshot
                    </button>
                  </div>
                </div>

                {sectionsWithSources(section.id) && (
                  <div className="px-3 py-2 border-b border-terminal-border bg-terminal-bg2">
                    <div className="label-xs mb-1">Reference sources (read-only)</div>
                    <ul className="space-y-0.5">
                      {SOURCE_LIBRARY.map((src) => (
                        <li key={src.id} className="text-[11px] text-terminal-muted flex flex-wrap gap-x-2">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-terminal-blue hover:text-terminal-orange"
                          >
                            {src.title}
                          </a>
                          <span className="text-terminal-dim num">{src.url}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <textarea
                  value={body}
                  onChange={(e) => setReportSection(section.id, e.target.value)}
                  placeholder={`Write ${section.title.replace(/^\d+\.\s*/, '')} here…`}
                  aria-label={section.title}
                  className="w-full min-h-[120px] px-3 py-2.5 text-[12px] leading-relaxed bg-terminal-bg text-terminal-text outline-none border-0 resize-y focus:ring-0 placeholder:text-terminal-dim"
                />

                <div className="flex items-center justify-between px-3 py-1.5 border-t border-terminal-border text-[10px] text-terminal-dim no-print">
                  <span className="num">
                    {chars.toLocaleString()} chars · {words.toLocaleString()} words
                  </span>
                  <span>{body ? 'Draft persisted in browser localStorage' : 'Empty — use the toolbar or a data snapshot'}</span>
                </div>
              </section>
            );
          })}

          <footer className="text-[11px] text-terminal-dim leading-relaxed border border-terminal-border p-3 no-print">
            {DISCLAIMER}{' '}
            {dataSource === 'SEC'
              ? 'Figures shown in data snapshots are model outputs computed from SEC EDGAR filing observations, user-imported records or forecast assumptions, and are labelled with their classification elsewhere in the terminal.'
              : 'Figures shown in data snapshots are model outputs (demonstration, imported or forecast) and are labelled as such elsewhere in the terminal.'}
          </footer>
        </div>
      </div>
    </div>
  );
}
