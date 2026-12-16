/**
 * Statement row templates. Each template maps a row to a value resolved from
 * the period's raw inputs + derived calculations. The engine owns the math;
 * this file only describes presentation order, labels and formulas.
 */

import type { StatementRow, StatementType, FiscalPeriod, DataClassification } from '../types';
import type { PeriodInputs, DerivedStatements } from '../engine/forecasting';

export interface RowContext {
  period: FiscalPeriod;
  inputs: PeriodInputs;
  derived: DerivedStatements;
  /**
   * Per-input data classification for this period (SEC mode marks inputs the
   * EDGAR companyfacts API does not expose as NOT_TAGGED).
   */
  classifications?: Record<string, DataClassification>;
}

type GetValue = (ctx: RowContext) => number | null;

interface RowTemplate {
  id: string;
  label: string;
  kind: 'input' | 'formula';
  emphasis?: 'normal' | 'subtotal' | 'total';
  group?: string;
  formula?: string;
  note?: string;
  sign?: number;
  unit?: StatementRow['unit'];
  /**
   * Inputs a formula row cannot be computed without. When any of them is a
   * NOT_TAGGED placeholder the row renders an em dash instead of a number
   * assembled from missing components.
   */
  requires?: (keyof PeriodInputs)[];
  get: GetValue;
}

/** NOT_TAGGED inputs hold a zero placeholder that must never be displayed. */
const isNotTagged = (c: RowContext, k: keyof PeriodInputs): boolean =>
  c.classifications?.[k] === 'NOT_TAGGED';

const v = (k: keyof PeriodInputs): GetValue => (c) => (isNotTagged(c, k) ? null : (c.inputs[k] ?? null));

/** Guard a formula row: null when any required input is NOT_TAGGED. */
const req =
  (...keys: (keyof PeriodInputs)[]): ((c: RowContext) => boolean) =>
  (c) =>
    keys.some((k) => isNotTagged(c, k));

/**
 * Total noninterest revenue: the reported SEC total wins when tagged (banks
 * do not tag the segment components), otherwise the sum of tagged components.
 */
const noninterestRevenueTotal: GetValue = (c) => {
  if (!isNotTagged(c, 'noninterestIncomeTotal') && c.inputs.noninterestIncomeTotal != null) {
    return c.inputs.noninterestIncomeTotal;
  }
  const parts: (keyof PeriodInputs)[] = [
    'investmentBankingRevenue',
    'marketsRevenue',
    'assetManagementRevenue',
    'fiduciaryAndOtherRevenue',
  ];
  if (parts.some((k) => isNotTagged(c, k))) return null;
  return c.derived.noninterestRevenue;
};

/** Total noninterest expense: reported total when tagged, else component sum. */
const noninterestExpenseTotal: GetValue = (c) => {
  if (!isNotTagged(c, 'noninterestExpenseTotal') && c.inputs.noninterestExpenseTotal != null) {
    return -c.inputs.noninterestExpenseTotal;
  }
  const parts: (keyof PeriodInputs)[] = [
    'compensationExpense',
    'occupancyExpense',
    'technologyExpense',
    'professionalServicesExpense',
    'otherNoninterestExpense',
  ];
  if (parts.some((k) => isNotTagged(c, k))) return null;
  return -c.derived.income.totalNoninterestExpense;
};

/** True when the income statement chain down to (and including) pretax is computable. */
const incomeChainReady = (c: RowContext): boolean =>
  !isNotTagged(c, 'interestIncome') &&
  noninterestRevenueTotal(c) != null &&
  noninterestExpenseTotal(c) != null &&
  !isNotTagged(c, 'provisionForCreditLosses') &&
  !isNotTagged(c, 'effectiveTaxRate');

const INCOME_ROWS: RowTemplate[] = [
  { id: 'interestIncome', label: 'Interest income', kind: 'input', get: v('interestIncome'), formula: 'Input' },
  { id: 'interestExpense', label: 'Interest expense', kind: 'input', get: v('interestExpense'), formula: 'Input', sign: -1, note: 'Shown as a deduction.' },
  { id: 'netInterestIncome', label: 'Net interest income', kind: 'formula', emphasis: 'subtotal', get: (c) => (isNotTagged(c, 'interestIncome') ? null : c.derived.netInterestIncome), formula: 'Interest income − interest expense' },

  { id: 'investmentBankingRevenue', label: 'Investment banking', kind: 'input', get: v('investmentBankingRevenue'), formula: 'Input' },
  { id: 'marketsRevenue', label: 'Markets', kind: 'input', get: v('marketsRevenue'), formula: 'Input' },
  { id: 'assetManagementRevenue', label: 'Asset management', kind: 'input', get: v('assetManagementRevenue'), formula: 'Input' },
  { id: 'fiduciaryAndOtherRevenue', label: 'Fiduciary & other', kind: 'input', get: v('fiduciaryAndOtherRevenue'), formula: 'Input' },
  {
    id: 'noninterestRevenue',
    label: 'Total noninterest revenue',
    kind: 'formula',
    emphasis: 'subtotal',
    get: noninterestRevenueTotal,
    formula: 'Reported total when tagged; otherwise sum of revenue components',
  },

  {
    id: 'totalNetRevenue',
    label: 'Total net revenue',
    kind: 'formula',
    emphasis: 'total',
    get: (c) => (incomeChainReady(c) ? c.derived.income.totalNetRevenue : null),
    formula: 'Net interest income + noninterest revenue',
  },

  { id: 'compensationExpense', label: 'Compensation expense', kind: 'input', get: v('compensationExpense'), sign: -1, formula: 'Input' },
  { id: 'occupancyExpense', label: 'Occupancy expense', kind: 'input', get: v('occupancyExpense'), sign: -1, formula: 'Input' },
  { id: 'technologyExpense', label: 'Technology expense', kind: 'input', get: v('technologyExpense'), sign: -1, formula: 'Input' },
  { id: 'professionalServicesExpense', label: 'Professional services', kind: 'input', get: v('professionalServicesExpense'), sign: -1, formula: 'Input' },
  { id: 'otherNoninterestExpense', label: 'Other noninterest expense', kind: 'input', get: v('otherNoninterestExpense'), sign: -1, formula: 'Input' },
  {
    id: 'totalNoninterestExpense',
    label: 'Total noninterest expense',
    kind: 'formula',
    emphasis: 'subtotal',
    get: noninterestExpenseTotal,
    formula: 'Reported total when tagged; otherwise sum of expense lines',
  },

  {
    id: 'preProvisionNetRevenue',
    label: 'Pre-provision net revenue (PPNR)',
    kind: 'formula',
    emphasis: 'subtotal',
    get: (c) => (incomeChainReady(c) ? c.derived.income.preProvisionNetRevenue : null),
    formula: 'Total net revenue − total noninterest expense',
  },
  { id: 'provisionForCreditLosses', label: 'Provision for credit losses', kind: 'input', get: v('provisionForCreditLosses'), sign: -1, formula: 'Input (negative = reserve release)' },
  {
    id: 'incomeBeforeTaxes',
    label: 'Income before taxes',
    kind: 'formula',
    emphasis: 'subtotal',
    get: (c) => (incomeChainReady(c) ? c.derived.income.incomeBeforeTaxes : null),
    formula: 'PPNR − provision for credit losses',
  },
  {
    id: 'incomeTaxExpense',
    label: 'Income tax expense',
    kind: 'formula',
    get: (c) => (incomeChainReady(c) ? -c.derived.income.incomeTaxExpense : null),
    formula: 'Income before taxes × effective tax rate',
  },
  {
    id: 'netIncome',
    label: 'Net income',
    kind: 'formula',
    emphasis: 'total',
    get: (c) => (incomeChainReady(c) ? c.derived.income.netIncome : null),
    formula: 'Income before taxes − income tax expense',
  },
  { id: 'preferredDividends', label: 'Preferred dividends', kind: 'input', get: v('preferredDividends'), sign: -1, formula: 'Input' },
  {
    id: 'netIncomeToCommon',
    label: 'Net income applicable to common shareholders',
    kind: 'formula',
    emphasis: 'total',
    get: (c) => (incomeChainReady(c) ? c.derived.income.netIncomeToCommon : null),
    formula: 'Net income − preferred dividends',
  },

  {
    id: 'basicEps',
    label: 'Basic EPS (USD)',
    kind: 'formula',
    unit: 'EPS',
    get: (c) => (incomeChainReady(c) && !isNotTagged(c, 'basicWeightedAvgShares') ? c.derived.income.basicEps : null),
    formula: 'Net income to common ÷ basic weighted-average shares',
  },
  {
    id: 'dilutedEps',
    label: 'Diluted EPS (USD)',
    kind: 'formula',
    unit: 'EPS',
    get: (c) => (incomeChainReady(c) && !isNotTagged(c, 'dilutedWeightedAvgShares') ? c.derived.income.dilutedEps : null),
    formula: 'Net income to common ÷ diluted weighted-average shares',
  },
  { id: 'basicWeightedAvgShares', label: 'Basic weighted-average shares (m)', kind: 'input', unit: 'SHARES_M', get: v('basicWeightedAvgShares'), formula: 'Input' },
  { id: 'dilutedWeightedAvgShares', label: 'Diluted weighted-average shares (m)', kind: 'input', unit: 'SHARES_M', get: v('dilutedWeightedAvgShares'), formula: 'Input' },
];

const BALANCE_ROWS: RowTemplate[] = [
  { id: 'cashAndDueFromBanks', label: 'Cash and due from banks', kind: 'input', group: 'ASSETS', get: v('cashAndDueFromBanks') },
  { id: 'depositsWithBanks', label: 'Deposits with banks', kind: 'input', group: 'ASSETS', get: v('depositsWithBanks') },
  { id: 'tradingAssets', label: 'Trading assets', kind: 'input', group: 'ASSETS', get: v('tradingAssets') },
  { id: 'investmentSecurities', label: 'Investment securities', kind: 'input', group: 'ASSETS', get: v('investmentSecurities') },
  { id: 'loans', label: 'Loans', kind: 'input', group: 'ASSETS', get: v('loans') },
  { id: 'allowanceForCreditLosses', label: 'Allowance for credit losses', kind: 'input', group: 'ASSETS', sign: -1, get: v('allowanceForCreditLosses'), note: 'Contra-asset; deducted from loans.' },
  { id: 'premisesAndEquipment', label: 'Premises and equipment', kind: 'input', group: 'ASSETS', get: v('premisesAndEquipment') },
  { id: 'goodwill', label: 'Goodwill', kind: 'input', group: 'ASSETS', get: v('goodwill') },
  { id: 'intangibleAssets', label: 'Intangible assets', kind: 'input', group: 'ASSETS', get: v('intangibleAssets') },
  { id: 'otherAssets', label: 'Other assets', kind: 'input', group: 'ASSETS', get: v('otherAssets') },
  { id: 'totalAssets', label: 'Total assets', kind: 'formula', group: 'ASSETS', emphasis: 'total', get: (c) => c.derived.balance.totalAssets, formula: 'Sum of asset lines (allowance deducted)' },

  { id: 'deposits', label: 'Deposits', kind: 'input', group: 'LIABILITIES', get: v('deposits') },
  { id: 'federalFundsPurchased', label: 'Federal funds purchased', kind: 'input', group: 'LIABILITIES', get: v('federalFundsPurchased') },
  { id: 'repurchaseAgreements', label: 'Repurchase agreements', kind: 'input', group: 'LIABILITIES', get: v('repurchaseAgreements') },
  { id: 'shortTermBorrowings', label: 'Short-term borrowings', kind: 'input', group: 'LIABILITIES', get: v('shortTermBorrowings') },
  { id: 'longTermDebt', label: 'Long-term debt', kind: 'input', group: 'LIABILITIES', get: v('longTermDebt') },
  { id: 'otherLiabilities', label: 'Other liabilities', kind: 'input', group: 'LIABILITIES', get: v('otherLiabilities') },
  { id: 'totalLiabilities', label: 'Total liabilities', kind: 'formula', group: 'LIABILITIES', emphasis: 'total', get: (c) => c.derived.balance.totalLiabilities, formula: 'Sum of liability lines' },

  { id: 'preferredStock', label: 'Preferred stock', kind: 'input', group: 'EQUITY', get: v('preferredStock') },
  { id: 'commonStock', label: 'Common stock', kind: 'input', group: 'EQUITY', get: v('commonStock') },
  { id: 'additionalPaidInCapital', label: 'Additional paid-in capital', kind: 'input', group: 'EQUITY', get: v('additionalPaidInCapital') },
  { id: 'retainedEarnings', label: 'Retained earnings', kind: 'input', group: 'EQUITY', get: v('retainedEarnings') },
  { id: 'accumulatedOtherComprehensiveIncome', label: 'Accumulated other comprehensive income', kind: 'input', group: 'EQUITY', get: v('accumulatedOtherComprehensiveIncome') },
  { id: 'treasuryStock', label: 'Treasury stock', kind: 'input', group: 'EQUITY', get: v('treasuryStock') },
  { id: 'totalEquity', label: "Total shareholders' equity", kind: 'formula', group: 'EQUITY', emphasis: 'total', get: (c) => c.derived.balance.totalEquity, formula: 'Sum of equity lines' },
  { id: 'balanceCheck', label: 'Check: assets − liabilities − equity', kind: 'formula', group: 'EQUITY', emphasis: 'subtotal', get: (c) => c.derived.balance.imbalance, formula: 'Must equal 0 for a balanced sheet', note: 'A non-zero value indicates the balance sheet does not balance.' },
];

const CASHFLOW_ROWS: RowTemplate[] = [
  { id: 'cfNetIncome', label: 'Net income', kind: 'formula', group: 'OPERATING', get: (c) => (incomeChainReady(c) ? c.derived.income.netIncome : null), formula: 'From income statement' },
  { id: 'depreciationAndAmortisation', label: 'Depreciation and amortisation', kind: 'input', group: 'OPERATING', get: v('depreciationAndAmortisation') },
  { id: 'cfProvision', label: 'Provision for credit losses', kind: 'input', group: 'OPERATING', get: v('provisionForCreditLosses'), note: 'Added back; negative = reserve release reduces cash from operations.' },
  { id: 'stockBasedCompensation', label: 'Stock-based compensation', kind: 'input', group: 'OPERATING', get: v('stockBasedCompensation') },
  { id: 'changesInOperatingAssetsAndLiabilities', label: 'Change in operating assets & liabilities', kind: 'input', group: 'OPERATING', get: v('changesInOperatingAssetsAndLiabilities'), note: 'Bank classification: net movement in loans, deposits, borrowings and other operating items.' },
  {
    id: 'netCashOperating',
    label: 'Net cash provided by operating activities',
    kind: 'formula',
    group: 'OPERATING',
    emphasis: 'total',
    get: (c) =>
      incomeChainReady(c) &&
      !req('depreciationAndAmortisation', 'stockBasedCompensation', 'changesInOperatingAssetsAndLiabilities')(c)
        ? c.derived.cashflow.netCashOperating
        : null,
    formula: 'Sum of operating lines',
  },

  { id: 'securitiesPurchasesAndSales', label: 'Purchases & sales of investment securities', kind: 'input', group: 'INVESTING', get: v('securitiesPurchasesAndSales') },
  { id: 'capitalExpenditures', label: 'Capital expenditures', kind: 'input', group: 'INVESTING', get: v('capitalExpenditures') },
  {
    id: 'netCashInvesting',
    label: 'Net cash used in investing activities',
    kind: 'formula',
    group: 'INVESTING',
    emphasis: 'total',
    get: (c) => (req('securitiesPurchasesAndSales', 'capitalExpenditures')(c) ? null : c.derived.cashflow.netCashInvesting),
    formula: 'Sum of investing lines',
  },

  { id: 'dividendsPaid', label: 'Dividends paid', kind: 'input', group: 'FINANCING', get: v('dividendsPaid') },
  { id: 'shareRepurchases', label: 'Share repurchases', kind: 'input', group: 'FINANCING', get: v('shareRepurchases') },
  { id: 'debtIssuanceAndRepayments', label: 'Debt issuance & repayments', kind: 'input', group: 'FINANCING', get: v('debtIssuanceAndRepayments') },
  {
    id: 'netCashFinancing',
    label: 'Net cash used in financing activities',
    kind: 'formula',
    group: 'FINANCING',
    emphasis: 'total',
    get: (c) =>
      req('dividendsPaid', 'shareRepurchases', 'debtIssuanceAndRepayments')(c)
        ? null
        : c.derived.cashflow.netCashFinancing,
    formula: 'Sum of financing lines',
  },

  {
    id: 'netChangeInCash',
    label: 'Net change in cash',
    kind: 'formula',
    emphasis: 'total',
    get: (c) =>
      incomeChainReady(c) &&
      !req(
        'depreciationAndAmortisation',
        'stockBasedCompensation',
        'changesInOperatingAssetsAndLiabilities',
        'securitiesPurchasesAndSales',
        'capitalExpenditures',
        'dividendsPaid',
        'shareRepurchases',
        'debtIssuanceAndRepayments',
      )(c)
        ? c.derived.cashflow.netChangeInCash
        : null,
    formula: 'Operating + investing + financing',
    note: 'Ties to the period change in cash and due from banks plus deposits with banks.',
  },
];

export const ROW_TEMPLATES: Record<StatementType, RowTemplate[]> = {
  income: INCOME_ROWS,
  balance: BALANCE_ROWS,
  cashflow: CASHFLOW_ROWS,
};

/** Materialise statement rows with values for a single period. */
export function buildStatementRows(type: StatementType, ctx: RowContext): StatementRow[] {
  return ROW_TEMPLATES[type].map((t) => {
    const raw = t.get(ctx);
    const value = raw == null || !Number.isFinite(raw) ? null : raw * (t.sign ?? 1);
    return {
      id: t.id,
      label: t.label,
      kind: t.kind,
      emphasis: t.emphasis ?? 'normal',
      values: { [ctx.period]: value ?? undefined } as Partial<Record<FiscalPeriod, number>>,
      unit: t.unit,
      note: t.note,
      formula: t.formula,
      group: t.group,
      sign: t.sign,
    };
  });
}
