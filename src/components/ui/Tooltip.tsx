import type { ReactNode } from 'react';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Hover/focus tooltip using the terminal tooltip styles in index.css. */
export default function Tooltip({ content, children, className = '' }: TooltipProps) {
  return (
    <span className={`tt ${className}`} tabIndex={0}>
      {children}
      <span className="tt-body">{content}</span>
    </span>
  );
}

/** Small “?” affordance with a tooltip. */
export function InfoDot({ content }: { content: ReactNode }) {
  return (
    <Tooltip content={content}>
      <span className="text-[9px] text-terminal-dim border border-terminal-border w-3.5 h-3.5 inline-flex items-center justify-center cursor-help align-middle ml-1">
        ?
      </span>
    </Tooltip>
  );
}
