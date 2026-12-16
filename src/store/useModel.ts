/**
 * Memoised model access. The calculation engine runs outside components and
 * results are memoised on the inputs that affect them.
 */

import { useMemo } from 'react';
import { buildModel, type Model } from '../engine/dataset';
import { useStore } from './useStore';
import type { FiscalPeriod } from '../types';
import type { ResolvedPeriod } from '../engine/dataset';
import { fmtNumber, fmtPct, fmtUsd, fmtMultiple, type FormatOptions } from '../utils/format';

export function useModel(): Model {
  const observations = useStore((s) => s.observations);
  const secObservations = useStore((s) => s.secObservations);
  const dataSource = useStore((s) => s.dataSource);
  const assumptions = useStore((s) => s.assumptions);
  const expenseMode = useStore((s) => s.expenseMode);
  const provisionMode = useStore((s) => s.provisionMode);

  return useMemo(() => {
    // SEC facts first, then user observations: a later observation wins, so
    // explicit user entries override the snapshot while the snapshot fully
    // replaces the demonstration base data (its NOT_TAGGED completeness pass
    // covers every statement input for every period).
    const merged =
      dataSource === 'SEC' ? [...secObservations, ...observations] : observations;
    return buildModel({
      observations: merged,
      assumptions,
      options: { expenseMode, provisionMode },
      dataSource,
    });
  }, [observations, secObservations, dataSource, assumptions, expenseMode, provisionMode]);
}

export function useResolvedPeriod(period: FiscalPeriod): ResolvedPeriod | null {
  const model = useModel();
  return useMemo(() => model.resolved[period] ?? null, [model, period]);
}

/** Settings-aware formatters bound to the current display preferences. */
export function useFormat(): {
  num: (v: number | null | undefined, opts?: FormatOptions) => string;
  pct: (v: number | null | undefined, opts?: FormatOptions) => string;
  usd: (v: number | null | undefined, decimals?: number) => string;
  mult: (v: number | null | undefined, decimals?: number) => string;
  options: FormatOptions;
} {
  const display = useStore((s) => s.settings.numberDisplay);
  const decimals = useStore((s) => s.settings.decimals);
  const pctDecimals = useStore((s) => s.settings.pctDecimals);
  return useMemo(() => {
    const options: FormatOptions = { display, decimals, pctDecimals };
    return {
      options,
      num: (v, o) => fmtNumber(v, { ...options, ...o }),
      pct: (v, o) => fmtPct(v, { ...options, ...o }),
      usd: (v, d = 2) => fmtUsd(v, d),
      mult: (v, d = 1) => fmtMultiple(v, d),
    };
  }, [display, decimals, pctDecimals]);
}
