import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#05070c",
          900: "#080b13",
          850: "#0b101a",
          800: "#101624",
          700: "#18202f",
          600: "#232e42",
          500: "#34435c",
          400: "#54657f",
        },
        gold: {
          300: "#ffe8a3",
          400: "#f5cf6b",
          500: "#e3b341",
          600: "#b98a22",
        },
        signal: {
          green: "#48d597",
          red: "#ff6b6b",
          blue: "#5ab8ff",
          violet: "#a78bfa",
          amber: "#ffb454",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "SF Pro Display",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        mono: ["SF Mono", "JetBrains Mono", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        hud: "0 0 0 1px rgba(255,255,255,0.06), 0 24px 60px -24px rgba(0,0,0,0.9)",
        glow: "0 0 32px -6px rgba(245,207,107,0.45)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseSoft: {
          "0%,100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.4s cubic-bezier(0.16,1,0.3,1) both",
        "pulse-soft": "pulseSoft 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
