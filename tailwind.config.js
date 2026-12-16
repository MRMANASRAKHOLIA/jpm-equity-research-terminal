/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        terminal: {
          bg: '#050505',
          bg2: '#0A0A0A',
          panel: '#101010',
          hover: '#171717',
          border: '#292929',
          orange: '#FF9900',
          orange2: '#CC7A00',
          pos: '#00C176',
          neg: '#FF4545',
          text: '#E6E6E6',
          muted: '#999999',
          dim: '#666666',
          blue: '#42A5F5',
        },
      },
      fontFamily: {
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '2px',
        sm: '2px',
        md: '3px',
      },
    },
  },
  plugins: [],
};
