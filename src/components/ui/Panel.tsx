import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  /** Explanation rendered as a tooltip on the title. */
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Right-aligned subtitle (e.g. period or basis label). */
  meta?: ReactNode;
}

export default function Panel({ title, description, actions, children, className = '', meta }: PanelProps) {
  return (
    <section className={`panel flex flex-col min-w-0 ${className}`}>
      <div className="flex items-center gap-2 px-3 py-2 border-b border-terminal-border">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-terminal-orange">{title}</h2>
        {description && (
          <span className="tt" tabIndex={0} aria-label={description}>
            <span className="text-[10px] text-terminal-dim border border-terminal-border w-3.5 h-3.5 inline-flex items-center justify-center cursor-help">
              ?
            </span>
            <span className="tt-body">{description}</span>
          </span>
        )}
        {meta && <span className="text-[10px] text-terminal-dim num">{meta}</span>}
        <div className="ml-auto flex items-center gap-1.5">{actions}</div>
      </div>
      <div className="p-3 flex-1 min-w-0">{children}</div>
    </section>
  );
}
