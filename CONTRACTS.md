# JR TERMINAL — Implementation Contract (for page builders)

Read this fully before writing code. The foundation (types, engine, data, store, layout, command bar, tests) is COMPLETE and GREEN (72 tests, `npm run build` passes). You build page files ONLY.

## 1. Hard rules

1. **Only create/edit files inside your assigned `src/pages/<YourModule>/` folder.** Never touch shared files (engine, store, components, types, data). If you need a helper/component, put it in your own page folder.
2. **Every visible control must work.** No dead buttons, no fake loading states, no placeholders like "TODO". If data/provider is unavailable, render `EmptyState` with an honest explanation.
3. **Never fabricate financial figures.** Only values from `useModel()`/`DEMO_DATASET`/user-imported store data. Missing data → `—` or `EmptyState`.
4. All money is **USD millions** unless a row/unit says otherwise. Negatives render in `(parentheses)`.
5. TypeScript **strict** must pass: run `npx tsc --noEmit` in the project root before finishing and fix all errors in YOUR files. Do not run `npm install`. Do not run `npm run dev` (no browser needed).
6. Design = Bloomberg-terminal-inspired, original. Use existing classes: `panel`, `panel-title`, `num`, `btn`, `btn-active`, `input`, `select`, `th`, `td`, `label-xs`, `pos`, `neg`, `demo-stripe`. Colors: `text-terminal-orange` (headings/active), `text-terminal-pos`, `text-terminal-neg`, `text-terminal-muted`, `text-terminal-dim`, `text-terminal-blue`, `bg-terminal-panel/bg2/hover`, `border-terminal-border`. IBM Plex via `num` class for figures. Dense, compact, minimal rounding, no gradients, no big marketing type.
7. Every metric shown must have: value, previous period + abs/pct change where meaningful, period label, and a tooltip (use `InfoDot` from `components/ui/Tooltip` or `Panel` `description` prop) explaining the definition.
8. Import `DISCLAIMER` from `../types` where a disclosure is needed; keep it accessible (footer/status areas).

## 2. Core APIs (already built — use these, do not reimplement)

### Hooks — `src/store/useModel.ts`
```ts
useModel(): Model // memoised; model.resolved[period] → ResolvedPeriod, model.order, model.warnings
useResolvedPeriod(period: FiscalPeriod): ResolvedPeriod | null
useFormat(): { num(v,opts?), pct(v,opts?), usd(v,dec?), mult(v,dec?), options }  // settings-aware
```
`ResolvedPeriod = { period, inputs: PeriodInputs, derived: DerivedStatements, segments?: SegmentRow[], classifications: Record<metricId, DataClassification>, overrides: string[], isDemo }`

### Store — `src/store/useStore.ts` (zustand, persisted)
```ts
settings, assumptions (ForecastAssumptions), scenarios (BULL/BASE/BEAR), activeScenario,
expenseMode, provisionMode, observations, peers, includedPeers, marketPrice,
valuationMethod, valuationWeights, report, reportSavedAt, creditCommentary, selectedPeriod
// actions: updateSettings, setAssumption(k,v), setAssumptions(patch), resetAssumptions,
// setScenarioParam(id,k,v), resetScenarios, setActiveScenario, setExpenseMode, setProvisionMode,
// addObservations, removeObservation, clearObservations, upsertPeer, removePeer, togglePeer,
// setMarketPrice, setValuationMethod, setValuationWeights, setReportSection, markReportSaved,
// setCreditCommentary, setSelectedPeriod, exportModelJson, importModelJson, resetAll
```
Defaults: `src/store/defaults.ts` (`DEFAULT_ASSUMPTIONS`, `DEFAULT_SETTINGS`).

### Types — `src/types/index.ts`
`FiscalPeriod` (FY2021…FY2031E), `ALL_PERIODS`, `ACTUAL_PERIODS`, `ESTIMATE_PERIODS`, `FORECAST_PERIODS`, `periodType(p)`, `DataClassification` (REPORTED_ACTUAL | USER_ENTERED | MODEL_CALCULATED | FORECAST | DEMONSTRATION), `StatementRow`, `DISCLAIMER`.

### Engine (pure functions — all financial math lives here)
- `engine/incomeStatement.ts`: `computeIncomeStatement(inputs) → {netInterestIncome,totalNetRevenue,totalNoninterestExpense,preProvisionNetRevenue,incomeBeforeTaxes,incomeTaxExpense,netIncome,netIncomeToCommon,basicEps,dilutedEps,efficiencyRatio}`, `computeRoe(ni,avgEq)`, `computeRotce`, `computeEfficiencyRatio`.
- `engine/balanceSheet.ts`: `computeBalanceSheet → {totalAssets,totalLiabilities,totalEquity,imbalance,isBalanced,tangibleCommonEquity,commonEquity,...}`, `computeCashFlow → {netCashOperating,...,netChangeInCash}`.
- `engine/bankingMetrics.ts`: `computeNetYield(nii,avgAssets,periodDays?,basisDays?)`, `computeAssetYield`, `computeFundingCost`, `computeGrowth(cur,prev)`, `averageBalance`, `mixShare`.
- `engine/creditRisk.ts`: `computeNetChargeOffs(gross,recoveries)`, `computeNcoRate(nco,avgLoans,pDays?,bDays?)`, `computeNplRatio`, `computeNpaRatio`, `computeAllowanceCoverage`, `computeAllowanceToNpl`, `computeProvisionRate`.
- `engine/capital.ts`: `computeCet1Ratio(cet1,rwa)`, `computeTier1Ratio`, `computeTotalCapitalRatio`, `computeLeverageRatio`, `regulatoryHeadroom(reported,requirement)`, `computeTangibleCommonEquity`, `computeTbvps`, `computePayoutRatio`.
- `engine/forecasting.ts`: `runForecast(baseInputs, assumptions, options?) → {years:[{period,inputs,derived,warnings}],warnings}`, `derivePeriod(inputs,prev?) → DerivedStatements`, `buildEstimateYearInputs(9m,q4)`, `forecastPeriods()`. Options: `{expenseMode:'GROWTH'|'EFFICIENCY_TARGET', provisionMode:'COVERAGE_ROLL'|'PROVISION_RATIO'}`.
- `engine/dividendDiscount.ts`: `computeDdm({dividendsPerShare[],costOfEquity,terminalGrowth,horizonYears?}) → {pvDividends,terminalValue,pvTerminalValue,valuePerShare,errors,valid}`, `validateDdm`, `solveImpliedKe`.
- `engine/residualIncome.ts`: `computeResidualIncome({currentCommonBookValue,netIncomeToCommon[],dividendsToCommon[],costOfEquity,terminalGrowth,sharesOutstanding}) → {years[],pvResidualIncome,terminalResidualIncome,pvTerminalValue,intrinsicEquityValue,valuePerShare,errors,valid}`.
- `engine/relativeValuation.ts`: `peImplied(eps,pe)`, `pbImplied`, `ptbvImplied`, `computeMultiple(price,metric)`, `median[]`, `mean[]`, `weightedValuation([{label,value,weight?}]) → {weighted,low,high,normalizedWeights,errors}` (weighted is null unless user weights given).
- `engine/sensitivity.ts`: `ddmSensitivity(dps[],ke[],g[])`, `roeKeSensitivity({bookValuePerShare,roeValues,keValues,terminalGrowth,horizonYears,payoutRatio})`, `ptbvRotceSensitivity({tangibleBookValuePerShare,ptbvValues,rotceValues})`, `transformSensitivity(yValues,xValues,(y,x)=>number|null,yLabel,xLabel)`, `range(from,to,steps)`. All return `{xLabel,yLabel,xValues,yValues,cells[y][x]}` with null cells where invalid.
- `engine/scenarios.ts`: `DEFAULT_SCENARIOS`, `applyScenario(baseAssumptions,scenario)`, `runScenario(baseInputs,baseAssumptions,scenario,{currentCommonBookValue,sharesOutstanding},options?) → {forecast,finalYear,ddm:{valuePerShare,errors},residualIncome:{valuePerShare,errors}}`.

### Data
- `data/demo/demoData.ts`: `DEMO_DATASET` (`.periods`, `.byPeriod`, `.estimate{nineMonth,q4,fullYear,segments}`, `.quarterly[]` (8 pts: 2024Q1–2025Q4 with netInterestIncome,netIncome,netChargeOffRate,cet1Ratio,loans,deposits,netYield), `.creditDetail[]` (FY2021–FY2025: grossChargeOffs,recoveries,consumerChargeOffs,wholesaleChargeOffs,delinquency30Plus,delinquency90Plus)), `DEMO_DATA_NOTICE`.
- `data/metricCatalog.ts`: `METRIC_CATALOG` / `METRIC_BY_ID` (id,label,unit,basis,category,definition) — use `definition` for tooltips.
- `data/statementRows.ts`: `buildStatementRows(type, {period,inputs,derived}) → StatementRow[]`.
- `data/sources.ts`: `SOURCE_LIBRARY` (official JPM IR/SEC/Fed links).
- `data/exports/exporters.ts`: `exportStatementCsv/Xlsx`, `exportObservationsCsv/Xlsx`, `exportGridCsv(filename,columns,rows,meta)`, `exportJson`, `downloadFile`.
- `data/imports/parseImport.ts`: `readSpreadsheet(file)`, `buildImportPreview(records,opts)`, `previewToObservations(preview)`, `detectLayout`, `parseCsvText`.

### Shared components (`src/components/...`)
- `ui/Panel` (`title,description?,actions?,meta?,className`), `ui/PageHeader` (`index,title,subtitle,actions?`), `ui/KpiCard`, `ui/Tooltip`/`InfoDot`, `ui/ClassificationBadge`, `ui/EmptyState`, `ui/AssumptionInput` (`label,value,onChange,definition,percent?,unit?,min?,max?` — percent stores decimal, displays number), `tables/StatementTable` (`rows,periods,type,exportName,classificationOf?,sourceNote?`), `tables/SortableTable` (generic, `columns[{key,label,align?,sortable?,value?,render?,tooltip?}],rows,rowKey,defaultSort,onRowClick,footer`), `charts/ChartCard` (`title,description?,actions?,meta?,footer?`), `charts/chartTheme` (`CHART_COLORS,AXIS_PROPS,GRID_PROPS,TOOLTIP_PROPS,LEGEND_PROPS`).
- Recharts is installed. Style charts per `chartTheme` (axis tick fill #999 fontSize 10, grid #292929 dashed, tooltip panel chrome).

### Formatting — `src/utils/format.ts`
`fmtNumber` (negatives in parens, unit scaling), `fmtPct`, `fmtPctPoints`, `fmtUsd`, `fmtMultiple`, `computeChange(cur,prev)→{abs,pct}`, `changeClass`, `safeDiv`, `safeGrowth`. Prefer `useFormat()` in components.

## 3. Data-classification honesty
- Demo values are `DEMONSTRATION` — pages should show `ClassificationBadge` or rely on the global DEMO banner; imported → `REPORTED_ACTUAL`/`USER_ENTERED`; computed → `MODEL_CALCULATED`; forecast → `FORECAST`.
- Segments are **MANAGED basis** — always label as managed, never add to GAAP totals.
- GAAP vs FTE (fully taxable-equivalent) NII: FTE is NOT in the dataset → show a clearly-labelled "FTE basis not loaded — import required" note, never invent it.

## 4. Routing & commands
Pages receive query params: `/statements?tab=income|balance|cashflow`, `/banking?section=nii|nim|loans|deposits|segments`, `/capital?section=liquidity`. Use `useSearchParams()` to honour them (command bar already links there).

## 5. Definition of done for a page
- Renders via its route; header via `PageHeader` with correct index.
- All sections implemented with real data; charts interactive (tooltips/legends).
- Period/scenario/section selectors work; tables sortable/scrollable/exportable where specified.
- `npx tsc --noEmit` clean for your files (run it; fix only your errors — if an error points at a shared file, report it, don't patch it).
- No console errors from your code (no unused imports that break lint-style checks; keep imports used).
