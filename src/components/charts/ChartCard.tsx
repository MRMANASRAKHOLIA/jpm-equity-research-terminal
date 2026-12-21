import type { ReactNode } from 'react';
import Panel from '../ui/Panel';

interface ChartCardProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** Panel wrapper for interactive charts with consistent terminal chrome. */
export default function ChartCard({
  title,
  description,
  actions,
  meta,
  children,
  footer,
  className = '',
}: ChartCardProps) {
  return (
    <Panel
      title={title}
      description={description}
      actions={actions}
      meta={meta}
      className={`flex flex-col ${className}`}
    >
      <div className="w-full min-w-0">{children}</div>
      {footer && (
        <div className="mt-2 pt-2 border-t border-terminal-border/70 text-[10px] text-terminal-dim num tracking-wide">
          {footer}
        </div>
      )}
    </Panel>
  );
}
