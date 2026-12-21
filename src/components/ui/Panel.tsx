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
  /** Renders a left rail marker in the header for section emphasis. */
  accent?: boolean;
}

/**
 * Layered surface: elevated charcoal over the base black, separated by a
 * hairline top light so panels read as machined metal rather than cards.
 */
export default function Panel({
  title,
  description,
  actions,
  children,
  className = '',
  meta,
  accent = false,
}: PanelProps) {
  return (
    <section className={`panel flex flex-col min-w-0 ${className}`}>
      <header className="panel-title flex items-center gap-2">
        {accent && <span className="rail h-3.5" aria-hidden />}
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-terminal-orange truncate">
          {title}
        </h2>
        {description && (
          <span className="tt shrink-0" tabIndex={0} aria-label={description}>
            <span
              className="text-[9px] text-terminal-dim border border-terminal-border w-3.5 h-3.5 inline-flex items-center justify-center cursor-help hover:text-terminal-orange hover:border-terminal-orange/60 transition-colors"
              aria-hidden
            >
              ?
            </span>
            <span className="tt-body">{description}</span>
          </span>
        )}
        {meta && <span className="num text-[10px] text-terminal-dim ml-1 shrink-0">{meta}</span>}
        <div className="ml-auto flex items-center gap-1.5 shrink-0">{actions}</div>
      </header>
      {children}
    </section>
  );
}
