import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Dev-only same-origin proxies for the "Refresh from SEC now" action:
 *  - /sec   → https://data.sec.gov   (EDGAR has no CORS headers; the proxy
 *             injects the User-Agent SEC policy requires).
 *  - /yahoo → Yahoo Finance chart API (delayed end-of-day quotes).
 * The production build ships a bundled snapshot instead; without these
 * proxies a refresh attempt fails with a disclosed error.
 */
const SEC_PROXY = {
  target: 'https://data.sec.gov',
  changeOrigin: true,
  rewrite: (path: string) => path.replace(/^\/sec/, ''),
  headers: { 'User-Agent': 'JRTerminalResearch/1.0 (admin@jrterminal.example)' },
};

const YAHOO_PROXY = {
  target: 'https://query1.finance.yahoo.com',
  changeOrigin: true,
  rewrite: (path: string) => path.replace(/^\/yahoo/, ''),
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/sec': SEC_PROXY,
      '/yahoo': YAHOO_PROXY,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          xlsx: ['xlsx'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.{ts,tsx}'],
  },
});
