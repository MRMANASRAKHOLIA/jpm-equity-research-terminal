import type { ReactNode } from 'react';

interface PageHeaderProps {
  index: string;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}

/** Sticky module header: index rail, title, description and module actions. */
export default function PageHeader({ index, title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="page-enter flex flex-wrap items-start gap-3 px-4 py-3 border-b border-terminal-border bg-terminal-bg2/95 backdrop-blur-sm sticky top-0 z-20 no-print">
      <div className="min-w-0 flex items-stretch gap-2.5">
        <span className="rail self-stretch my-0.5" aria-hidden />
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="num text-[10px] font-semibold tracking-[0.2em] text-terminal-orange">
              {index}
            </span>
            <span className="w-6 h-px bg-terminal-border" aria-hidden />
            <h1 className="text-[14px] font-semibold uppercase tracking-[0.14em] text-terminal-text">
              {title}
            </h1>
          </div>
          <p className="text-[11px] text-terminal-muted mt-1 max-w-3xl leading-relaxed">{subtitle}</p>
        </div>
      </div>
      {actions && <div className="ml-auto flex items-center gap-2 flex-wrap">{actions}</div>}
    </header>
  );
}
