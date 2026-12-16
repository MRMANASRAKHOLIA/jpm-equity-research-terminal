<div align="center">
  <img src="./docs/assets/hero-terminal.svg" alt="JR Terminal — Institutional Equity Research Workstation" width="100%" />
</div>

<br />

<div align="center">

[![Live Demo](https://img.shields.io/badge/Live%20Demo-jr--terminal--jpm.surge.sh-ff9900?style=for-the-badge)](https://jr-terminal-jpm.surge.sh)
[![CI](https://github.com/MRMANASRAKHOLIA/jpm-equity-research-terminal/actions/workflows/ci.yml/badge.svg)](https://github.com/MRMANASRAKHOLIA/jpm-equity-research-terminal/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/MRMANASRAKHOLIA/jpm-equity-research-terminal?style=flat&color=ff9900)](https://github.com/MRMANASRAKHOLIA/jpm-equity-research-terminal/stargazers)
[![Last Commit](https://img.shields.io/github/last-commit/MRMANASRAKHOLIA/jpm-equity-research-terminal?color=42a5f5)](https://github.com/MRMANASRAKHOLIA/jpm-equity-research-terminal/commits/main)
[![License: MIT](https://img.shields.io/badge/License-MIT-ff9900.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6.svg)](https://www.typescriptlang.org/)
[![Vitest](https://img.shields.io/badge/Tests-147%20passing-00c176.svg)](./src/tests)

**Live Terminal:** [https://jr-terminal-jpm.surge.sh](https://jr-terminal-jpm.surge.sh)

</div>

<div align="center">
  <img src="./docs/assets/ui-preview.svg" alt="JR Terminal Interactive Browser Preview" width="100%" />
</div>

# JR TERMINAL — Equity Research Terminal

**Independent educational equity research platform for JPMorgan Chase & Co. (ticker: JPM).**

> **Independent student research platform. Not affiliated with JPMorgan Chase & Co.
> Data is provided for educational and analytical purposes.**

A Bloomberg-terminal-inspired, local-first financial research workstation built with
React + TypeScript + Vite + Tailwind CSS + Recharts + Zustand + Zod + SheetJS.

---

## Important data notice

This build ships a **synthetic demonstration dataset**. Every demonstration figure is
classified `DEMONSTRATION`, surfaced behind a persistent **DEMO DATA** banner, and is
**not** a reported JPMorgan Chase & Co. result. The application never presents
demonstration values as company results, and it contains **no fabricated peer financial
data** — peer metrics appear only when you import or enter them.

Real figures are loaded by you from official sources (see the in-app **Data Sources**
page): JPMorgan Investor Relations, SEC EDGAR (CIK 19617), Federal Reserve.

---

## Features

- **12 working modules**: Overview, Financial Statements, Banking Analysis, Credit Risk,
  Capital & Liquidity, Forecast Model, Valuation, Scenario Analysis, Comparable
  Companies, Research Report, Data Sources, Settings.
- **Terminal command bar** (`Ctrl/⌘K`) with autocomplete: `JPM`, `JPM IS`, `JPM BS`,
  `JPM NII`, `JPM CREDIT`, `JPM CAPITAL`, `JPM VALUATION`, `JPM FORECAST`, `JPM PEERS`…
- **Calculation engine** (pure TypeScript, UI-free): income statement cascade, balance
  sheet identity check, bank-style cash flow, NII/net yield, credit metrics, regulatory
  capital, five-year forecast, DDM, residual income, relative valuation, sensitivity grids.
- **Editable forecast assumptions** (revenue / expense / credit / capital) with live
  propagation to statements, charts, KPIs and valuation. Expense mode
  (growth vs efficiency-ratio target) and provision mode (allowance roll vs provision
  ratio) both implemented.
- **Three scenarios** (bull / base / bear) with independent assumptions, DDM + residual
  income outcomes, and four sensitivity matrices.
- **Data management**: CSV/XLSX import with layout detection (long & wide), Zod
  validation, duplicate/missing/invalid detection, preview-then-confirm, manual entry,
  CSV/XLSX/JSON export with full source attribution, model save/load (JSON) and
  localStorage persistence of settings, assumptions, scenarios and report drafts.
- **Traceability**: every observation carries source name/URL/page, publication and
  retrieval dates, classification and verification status.

## Installation

```bash
npm install
```

Requires Node.js 18+ (developed on Node 20).

## Development

```bash
npm run dev        # http://localhost:5173
```

## Tests

```bash
npm test           # vitest — financial calculation + data pipeline suite
```

## Production build

```bash
npm run build      # tsc --noEmit && vite build
npm run preview    # serve the production build
```

<details>
<summary><b>📥 Data import instructions (CSV / XLSX)</b></summary>

1. Open **Settings → Data Import** (or Data Sources → import).
2. Download the **template CSV** (LONG layout: `ticker,metricId,period,value,…`), or use
   your own file:
   - **LONG layout**: columns `metricId` (or `metric`), `period`, `value`
     (+ optional `ticker`, `unit`, `reportingBasis`, `classification`, `sourceName`…).
   - **WIDE layout**: first column `metricId`, remaining columns period headers
     (`FY2024`, `2024`, `2024A`, `FY2027E`…).
   - Formats: `.csv`, `.xlsx`. Negative numbers may be written as `(165,000)`.
3. Choose unit (USD millions default), reporting basis, classification
   (`REPORTED_ACTUAL` recommended for sourced data) and source (library dropdown or
   custom name/URL).
4. **Preview** — review valid rows, duplicates (last value wins), missing values and
   validation errors.
5. **Confirm import** — JPM rows override demonstration values immediately; other
   tickers are routed to the peer universe on the Comparable Companies page.
6. Metric ids must match the catalogue (Settings shows the full list with definitions);
   unknown ids are stored but flagged as non-statement metrics.

</details>

## Architecture

<div align="center">
  <img src="./docs/assets/architecture.svg" alt="JR Terminal Data and Financial Engine Architecture" width="100%" />
</div>

### Financial Engine (`src/engine/`)

| Module | Responsibility |
| :--- | :--- |
| `incomeStatement.ts` & `balanceSheet.ts` | GAAP statement cascades, balance-sheet identity checks, bank-style cash flow |
| `bankingMetrics.ts` | Net interest income (NII), net interest margin (NIM), earning-asset & funding yields |
| `creditRisk.ts` | NPL/NPA ratios, net charge-off (NCO) rate, allowance coverage, provision roll-forward |
| `capital.ts` | CET1, Tier 1, Total Capital, SLR/leverage, LCR, and capital return (dividends + buybacks) |
| `forecasting.ts` | 5-year projection engine (`FY2027E–FY2031E`) with dual expense & provision modes |
| `dividendDiscount.ts` & `residualIncome.ts` | Bank-native intrinsic valuation (DDM + Residual Income / Excess Return on Equity) |
| `dcf.ts` & `relativeValuation.ts` | Supplementary FCFF/WACC DCF and peer-multiple valuation (P/E, P/B, P/TBV) |
| `scenarios.ts` & `sensitivity.ts` | Bull / Base / Bear scenario engine and 2D sensitivity matrices |

<details>
<summary><b>📁 Project structure</b></summary>

```
src/
  app/                 # (App.tsx router lives at src/App.tsx)
  components/
    layout/            # AppShell, TopBar, Sidebar
    terminal/          # CommandBar
    charts/            # ChartCard + chart theme
    tables/            # StatementTable, SortableTable
    ui/                # Panel, KpiCard, AssumptionInput, badges, tooltips…
    DemoBanner.tsx
  pages/               # 12 modules (Overview … Settings)
  engine/              # pure financial calculations (no React)
    incomeStatement.ts balanceSheet.ts bankingMetrics.ts creditRisk.ts
    capital.ts forecasting.ts dividendDiscount.ts residualIncome.ts
    relativeValuation.ts sensitivity.ts scenarios.ts dataset.ts
  data/
    demo/              # synthetic demonstration dataset (clearly labelled)
    schemas/           # Zod import validation
    imports/           # CSV/XLSX parsing + preview pipeline
    exports/           # CSV/XLSX/JSON export
    metricCatalog.ts statementRows.ts sources.ts
  store/               # Zustand store + persistence + defaults
  utils/               # formatting helpers
  tests/               # vitest suites
```

</details>

<details>
<summary><b>⚠️ Known limitations</b></summary>

- The demonstration dataset is **synthetic**; import official figures for real analysis.
- **No live market-data provider** is connected: market price and peer fundamentals are
  user-entered/imported only; unavailable states are shown explicitly.
- Fully taxable-equivalent (FTE) net interest income is not part of the dataset; the
  banking module shows an explicit “not loaded” state rather than estimating it.
- Sub-portfolio loan splits (card, mortgage, C&I, CRE) and delinquency buckets beyond
  the demonstration series are not included — import to populate them.
- Regulatory minimums/buffers for headroom are not asserted anywhere in the code; they
  must be entered by the user from a verified source.
- PDF export uses the browser print dialog (Save as PDF).
- Persistence uses `localStorage` (single-browser, single-profile).

</details>

---

## Star History

<div align="center">
  <a href="https://star-history.com/#MRMANASRAKHOLIA/jpm-equity-research-terminal&Date">
    <img src="https://api.star-history.com/svg?repos=MRMANASRAKHOLIA/jpm-equity-research-terminal&type=Date" alt="Star History Chart" width="100%" />
  </a>
</div>

## Disclaimer

Independent student research platform. Not affiliated with JPMorgan Chase & Co.
Data is provided for educational and analytical purposes. Nothing here is investment
advice, an offer, or a solicitation.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development guidelines and [LICENSE](./LICENSE) for MIT licensing terms.
