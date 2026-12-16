# Contributing to JR Terminal

Thank you for contributing to **JR Terminal**, an independent educational equity research workstation.

## Architecture Principles

1. **Pure calculation engine (`src/engine/`)**
   - All financial math (statement cascades, NII/NIM, credit risk, regulatory capital, forecasting, DDM, residual income, DCF, sensitivity grids) lives in `src/engine/` as pure, UI-free TypeScript functions.
   - Never embed financial formulas in React components.

2. **Strict data provenance & no fabricated numbers**
   - Every observation carries a `DataClassification` (`REPORTED_ACTUAL`, `ESTIMATE`, `FORECAST`, `DEMONSTRATION`, `NOT_TAGGED`), source metadata, and retrieval date.
   - Synthetic demonstration data must remain clearly separated from SEC EDGAR / user-imported data and never be presented as reported company results.
   - Missing or untagged metrics must render explicitly as unavailable (`—` / `NOT_TAGGED`) rather than silently defaulting to `0`.

3. **Type safety & validation**
   - Run `npm test` and `npm run build` (`tsc --noEmit && vite build`) before opening a pull request.
   - All external data imports must be validated through Zod schemas in `src/data/schemas/`.

## Development Workflow

```bash
npm install
npm run dev      # Start Vite dev server at http://localhost:5173
npm test         # Run Vitest suite (engine, dataset, integration, render)
npm run build    # Typecheck (tsc --noEmit) + production build
```

## Pull Request Checklist

- [ ] `npm test` passes with zero failures.
- [ ] `npm run build` completes with zero TypeScript errors.
- [ ] New financial calculations include unit tests in `src/tests/`.
- [ ] UI changes preserve keyboard navigation (`Ctrl/⌘K` command bar, focus rings) and tabular numeric alignment (`.num`).
