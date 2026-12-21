"use client";

import type { CSSProperties, ReactNode } from "react";
import * as Lucide from "lucide-react";

type IconComp = React.ComponentType<{ size?: number | string; className?: string; strokeWidth?: number | string }>;
const ICONS = Lucide as unknown as Record<string, IconComp>;

function pascal(name: string): string {
  return name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join("");
}

export function Icon({
  name,
  size = 18,
  className,
  strokeWidth = 1.8,
}: {
  name?: string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  const key = pascal(name || "circle");
  const C = ICONS[key] ?? ICONS.Circle ?? ICONS.Sparkles;
  if (!C) return null;
  return <C size={size} className={className} strokeWidth={strokeWidth} />;
}

export function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export function inrShort(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
}

export function Kicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 ${className}`}>{children}</div>;
}

export function Pill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "gold" | "green" | "red" | "blue" | "violet" | "amber";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "border-white/10 bg-white/[0.05] text-white/65",
    gold: "border-gold-500/30 bg-gold-500/10 text-gold-300",
    green: "border-signal-green/30 bg-signal-green/10 text-signal-green",
    red: "border-signal-red/30 bg-signal-red/10 text-signal-red",
    blue: "border-signal-blue/30 bg-signal-blue/10 text-signal-blue",
    violet: "border-signal-violet/30 bg-signal-violet/10 text-signal-violet",
    amber: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

type BtnVariant = "gold" | "ghost" | "subtle" | "danger" | "outline" | "dark";

export function Btn({
  children,
  onClick,
  variant = "ghost",
  size = "md",
  icon,
  className = "",
  disabled,
  type = "button",
  title,
  style,
}: {
  children?: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  size?: "sm" | "md" | "lg";
  icon?: string;
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  title?: string;
  style?: CSSProperties;
}) {
  const variants: Record<BtnVariant, string> = {
    gold: "bg-gradient-to-b from-gold-400 to-gold-500 text-[#1b1405] font-semibold hover:from-gold-300 hover:to-gold-400 shadow-[0_8px_24px_-10px_rgba(227,179,65,0.65)] border border-gold-300/40",
    ghost: "border border-white/10 bg-white/[0.04] text-white/85 hover:bg-white/[0.09] hover:border-white/20",
    subtle: "border border-transparent bg-white/[0.03] text-white/65 hover:bg-white/[0.08] hover:text-white",
    danger: "border border-signal-red/30 bg-signal-red/10 text-signal-red hover:bg-signal-red/20",
    outline: "border border-gold-500/40 bg-transparent text-gold-300 hover:bg-gold-500/10",
    dark: "border border-white/[0.07] bg-black/40 text-white/75 hover:bg-black/60 hover:text-white",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-lg gap-1.5",
    md: "px-4 py-2.5 text-sm rounded-xl gap-2",
    lg: "px-6 py-3.5 text-base rounded-xl gap-2.5",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={style}
      className={`inline-flex items-center justify-center whitespace-nowrap transition active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100 ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 14 : size === "lg" ? 19 : 16} />}
      {children}
    </button>
  );
}

export function StatBar({
  value,
  max = 100,
  color = "#e3b341",
  className = "",
  height = 6,
  track = "rgba(255,255,255,0.08)",
}: {
  value: number;
  max?: number;
  color?: string;
  className?: string;
  height?: number;
  track?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={`w-full overflow-hidden rounded-full ${className}`} style={{ height, background: track }}>
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${pct}%`, background: color, boxShadow: `0 0 12px ${color}55` }}
      />
    </div>
  );
}

/** Like StatBar but supports negative ranges (-100..100) with a center origin. */
export function BiStatBar({
  value,
  color = "#5ab8ff",
  height = 5,
  className = "",
}: {
  value: number;
  color?: string;
  height?: number;
  className?: string;
}) {
  const v = Math.max(-100, Math.min(100, value));
  const left = v >= 0 ? 50 : 50 + v / 2;
  const width = Math.abs(v) / 2;
  return (
    <div className={`relative w-full overflow-hidden rounded-full bg-white/[0.07] ${className}`} style={{ height }}>
      <div className="absolute left-1/2 top-0 h-full w-px bg-white/20" />
      <div
        className="absolute top-0 h-full rounded-full transition-[width,left] duration-500"
        style={{ left: `${left}%`, width: `${width}%`, background: color }}
      />
    </div>
  );
}

export function PanelShell({
  title,
  kicker,
  icon,
  onClose,
  children,
  footer,
  width = "max-w-3xl",
  accent = "#e3b341",
  bodyClass = "",
}: {
  title: ReactNode;
  kicker?: ReactNode;
  icon?: string;
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  accent?: string;
  bodyClass?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`glass relative flex max-h-[94vh] w-full animate-fade-up flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl ${width}`}>
        <div className="h-[2px] w-full flex-none" style={{ background: `linear-gradient(90deg, ${accent}, transparent 70%)` }} />
        <div className="flex flex-none items-start gap-3 border-b border-white/[0.07] px-5 py-4 sm:px-7">
          {icon && (
            <div
              className="mt-0.5 flex h-10 w-10 flex-none items-center justify-center rounded-xl border"
              style={{ borderColor: `${accent}44`, background: `${accent}18`, color: accent }}
            >
              <Icon name={icon} size={20} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            {kicker && <Kicker className="mb-1">{kicker}</Kicker>}
            <h2 className="truncate text-lg font-semibold tracking-tight text-white sm:text-xl">{title}</h2>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white/60 transition hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <Icon name="x" size={18} />
            </button>
          )}
        </div>
        <div className={`flex-1 overflow-y-auto px-5 py-5 sm:px-7 ${bodyClass}`}>{children}</div>
        {footer && <div className="flex flex-none items-center justify-between gap-3 border-t border-white/[0.07] bg-black/25 px-5 py-4 sm:px-7">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon = "inbox", title, body }: { icon?: string; title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-white/30">
        <Icon name={icon} size={26} />
      </div>
      <div className="text-sm font-semibold text-white/75">{title}</div>
      {body && <div className="mt-1 max-w-sm text-xs leading-relaxed text-white/40">{body}</div>}
    </div>
  );
}

export function KeyCap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-white/20 bg-white/10 px-1.5 font-mono text-[11px] font-semibold text-white shadow-[0_2px_0_rgba(0,0,0,0.5)] ${className}`}
    >
      {children}
    </kbd>
  );
}

export function Cash({ value, className = "", short = false }: { value: number; className?: string; short?: boolean }) {
  return <span className={`font-mono tabular-nums ${className}`}>{short ? inrShort(value) : inr(value)}</span>;
}
