import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  message: string;
  action?: ReactNode;
}

/**
 * Honest unavailable-state used when a feature requires a data provider or
 * imported data that has not been connected.
 */
export default function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8 px-4 border border-dashed border-terminal-border">
      <div className="num text-[11px] uppercase tracking-widest text-terminal-orange mb-2">{title}</div>
      <p className="text-[12px] text-terminal-muted max-w-lg leading-relaxed">{message}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
