/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        terminal: {
          // surfaces — deep institutional blacks with a navy cast
          bg: '#080A0E',
          bg2: '#10151C',
          panel: '#161E28',
          navy: '#0B1421',
          hover: '#1B2532',
          // hairlines
          border: '#232D3A',
          edge: '#2E3A4A',
          // identity
          orange: '#FF9900',
          orange2: '#E88A00',
          blue: '#38A5FF',
          pos: '#20C997',
          neg: '#FF5263',
          red: '#FF5263',
          // type
          text: '#E8EDF4',
          muted: '#8C99A9',
          dim: '#5E6B7C',
        },
      },
      fontFamily: {
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        sans: ['Inter', '"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '2px',
        sm: '2px',
        md: '3px',
        lg: '4px',
      },
      boxShadow: {
        elev: '0 1px 0 0 rgba(255,255,255,0.035) inset, 0 1px 2px rgba(0,0,0,0.5)',
        panel: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 10px 30px -12px rgba(0,0,0,0.85)',
        overlay: '0 30px 80px -20px rgba(0,0,0,0.9), 0 0 0 1px rgba(35,45,58,0.9)',
        amber: '0 0 0 1px rgba(255,153,0,0.28), 0 8px 30px -12px rgba(255,153,0,0.35)',
        cyan: '0 0 24px -6px rgba(56,165,255,0.35)',
      },
      backgroundImage: {
        'grid-fine':
          'linear-gradient(rgba(140,153,169,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(140,153,169,0.05) 1px, transparent 1px)',
        'grid-faint':
          'linear-gradient(rgba(140,153,169,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(140,153,169,0.03) 1px, transparent 1px)',
        'top-lit': 'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0) 42%)',
        'vignette':
          'radial-gradient(120% 90% at 50% 0%, rgba(56,165,255,0.07) 0%, rgba(8,10,14,0) 55%), radial-gradient(90% 70% at 8% 100%, rgba(255,153,0,0.05) 0%, rgba(8,10,14,0) 60%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.985)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-520px 0' },
          '100%': { backgroundPosition: '520px 0' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
        'sweep': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.5s cubic-bezier(0.16,1,0.3,1) both',
        'fade-in': 'fade-in 0.45s ease both',
        'scale-in': 'scale-in 0.35s cubic-bezier(0.16,1,0.3,1) both',
        shimmer: 'shimmer 1.6s linear infinite',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
        sweep: 'sweep 2.2s ease-in-out infinite',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.16,1,0.3,1)',
      },
    },
  },
  plugins: [],
};
