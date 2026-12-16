import type { ReactNode } from 'react';

interface PageHeaderProps {
  index: string;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}

export default function PageHeader({ index, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start gap-3 px-4 py-3 border-b border-terminal-border bg-terminal-bg2 sticky top-0 z-20 no-print">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="num text-[11px] text-terminal-orange">{index}</span>
          <h1 className="text-[15px] font-semibold uppercase tracking-wider text-terminal-text">{title}</h1>
        </div>
        <p className="text-[11px] text-terminal-muted mt-0.5 max-w-3xl">{subtitle}</p>
      </div>
      {actions && <div className="ml-auto flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
