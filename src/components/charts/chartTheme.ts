/**
 * Shared recharts styling for the institutional command-centre look.
 * Palette is semantic: orange = identity/selection, blue = model/forecast,
 * green = positive, red = negative, slate = neutral/reference.
 */
import type { TooltipProps } from 'recharts';

export const CHART_COLORS = {
  orange: '#FF9900',
  orange2: '#E88A00',
  amber: '#FFB84D',
  green: '#20C997',
  green2: '#19A97F',
  red: '#FF5263',
  blue: '#38A5FF',
  blue2: '#1E7FD1',
  cyan: '#4FD1E0',
  violet: '#8B7CF6',
  grey: '#8C99A9',
  dim: '#5E6B7C',
  grid: 'rgba(140,153,169,0.13)',
  gridStrong: 'rgba(140,153,169,0.24)',
  axis: 'rgba(140,153,169,0.35)',
  panel: '#161E28',
} as const;

/** Multi-series ramp used by line/bar charts that do not carry meaning. */
export const SERIES_RAMP = [
  CHART_COLORS.orange,
  CHART_COLORS.blue,
  CHART_COLORS.green,
  CHART_COLORS.violet,
  CHART_COLORS.cyan,
  CHART_COLORS.amber,
] as const;

export const AXIS_PROPS = {
  tick: {
    fill: CHART_COLORS.grey,
    fontSize: 10,
    fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
    fontWeight: 500,
  },
  axisLine: { stroke: CHART_COLORS.axis },
  tickLine: { stroke: CHART_COLORS.axis },
  interval: 'preserveStartEnd' as const,
} as const;

export const AXIS_PROPS_Y = {
  ...AXIS_PROPS,
  orientation: 'left' as const,
  axisLine: { stroke: CHART_COLORS.axis },
} as const;

export const GRID_PROPS = {
  stroke: CHART_COLORS.grid,
  strokeDasharray: '1 4',
  vertical: false,
} as const;

export const GRID_PROPS_DENSE = {
  stroke: CHART_COLORS.grid,
  strokeDasharray: '1 4',
  vertical: true,
} as const;

export const TOOLTIP_PROPS = {
  contentStyle: {
    background: 'linear-gradient(180deg, #1B2431 0%, #141B24 100%)',
    border: '1px solid #2E3A4A',
    borderRadius: '3px',
    fontSize: 11,
    fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
    fontVariantNumeric: 'tabular-nums',
    color: '#E8EDF4',
    padding: '8px 10px',
    boxShadow: '0 24px 60px -18px rgba(0,0,0,0.95), 0 0 0 1px rgba(0,0,0,0.35)',
    minWidth: 132,
    lineHeight: 1.55,
  },
  labelStyle: {
    color: '#FF9900',
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: '0.1em',
    textTransform: 'uppercase' as const,
    marginBottom: 4,
  },
  itemStyle: { color: '#E8EDF4', fontSize: 11, padding: '1px 0' },
  itemSorter: (item: { name?: string }) => String(item?.name ?? ''),
  cursor: { fill: 'rgba(56,165,255,0.07)', stroke: 'rgba(56,165,255,0.35)', strokeWidth: 1 },
  wrapperStyle: { outline: 'none' },
} satisfies TooltipProps<number | string, string> as unknown as Record<string, unknown>;

export const LEGEND_PROPS = {
  wrapperStyle: {
    fontSize: 10,
    fontFamily: "'IBM Plex Mono', ui-monospace, monospace",
    letterSpacing: '0.06em',
    color: '#8C99A9',
    paddingTop: 6,
    display: 'flex',
    gap: 14,
    justifyContent: 'center',
  },
  iconType: 'square' as const,
  iconSize: 8,
};

/** Consistent, restrained animation for chart mount + data changes. */
export const MOTION_PROPS = {
  isAnimationActive: true,
  animationBegin: 120,
  animationDuration: 720,
  animationEasing: 'ease-out' as const,
};

/** Bar geometry that reads as a precise instrument rather than a toy. */
export const BAR_PROPS = {
  barSize: 12,
  maxBarSize: 26,
  radius: [1, 1, 0, 0] as [number, number, number, number],
};
