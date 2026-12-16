/** Shared recharts styling for the terminal look. */

export const CHART_COLORS = {
  orange: '#FF9900',
  orange2: '#CC7A00',
  green: '#00C176',
  red: '#FF4545',
  blue: '#42A5F5',
  grey: '#999999',
  dim: '#666666',
  grid: '#292929',
  panel: '#101010',
};

export const AXIS_PROPS = {
  tick: { fill: CHART_COLORS.grey, fontSize: 10, fontFamily: 'IBM Plex Mono' },
  axisLine: { stroke: CHART_COLORS.grid },
  tickLine: { stroke: CHART_COLORS.grid },
} as const;

export const GRID_PROPS = {
  stroke: CHART_COLORS.grid,
  strokeDasharray: '2 3',
  vertical: false,
} as const;

export const TOOLTIP_PROPS = {
  contentStyle: {
    background: '#0A0A0A',
    border: '1px solid #292929',
    borderRadius: 0,
    fontSize: 11,
    fontFamily: 'IBM Plex Mono',
    color: '#E6E6E6',
    padding: '6px 8px',
  },
  labelStyle: { color: '#FF9900', fontSize: 10, textTransform: 'uppercase' as const },
  itemStyle: { color: '#E6E6E6' },
  cursor: { fill: 'rgba(255,153,0,0.06)' },
};

export const LEGEND_PROPS = {
  wrapperStyle: { fontSize: 10, fontFamily: 'IBM Plex Mono', color: '#999999', paddingTop: 4 },
};
