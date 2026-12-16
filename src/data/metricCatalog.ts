/**
 * Central metric catalog: metric id → label, unit, basis, category and a
 * plain-language definition used for tooltips and import mapping.
 * Metric ids match PeriodInputs field names where they feed statements.
 */

import type { ReportingBasis, Unit } from '../types';

export type MetricCategory =
  | 'INCOME'
  | 'BALANCE'
  | 'CASHFLOW'
  | 'BANKING'
  | 'CREDIT'
  | 'CAPITAL'
  | 'SEGMENT'
  | 'MARKET';

export interface MetricDef {
  id: string;
  label: string;
  unit: Unit;
  basis: ReportingBasis;
  category: MetricCategory;
  definition: string;
  /** True when the value feeds a financial statement line. */
  statementField?: boolean;
}

const m = (
  id: string,
  label: string,
  unit: Unit,
  category: MetricCategory,
  definition: string,
  statementField = false,
  basis: ReportingBasis = 'GAAP',
): MetricDef => ({ id, label, unit, basis, category, definition, statementField });

export const METRIC_CATALOG: MetricDef[] = [
  /* Income statement */
  m('interestIncome', 'Interest income', 'USD_M', 'INCOME', 'Total interest earned on loans, securities and other interest-earning assets before expense.', true),
  m('interestExpense', 'Interest expense', 'USD_M', 'INCOME', 'Interest paid on deposits and borrowings — the cost of funding.', true),
  m('investmentBankingRevenue', 'Investment banking revenue', 'USD_M', 'INCOME', 'Fees from underwriting and advisory engagements.', true),
  m('marketsRevenue', 'Markets revenue', 'USD_M', 'INCOME', 'Revenue from sales and trading activities (principal and agency).', true),
  m('assetManagementRevenue', 'Asset management revenue', 'USD_M', 'INCOME', 'Management fees, performance fees and other asset-management revenue.', true),
  m('fiduciaryAndOtherRevenue', 'Fiduciary & other noninterest revenue', 'USD_M', 'INCOME', 'Fiduciary, brokerage, card and other fee revenue.', true),
  m('compensationExpense', 'Compensation expense', 'USD_M', 'INCOME', 'Salaries, bonuses, benefits and stock-based compensation.', true),
  m('occupancyExpense', 'Occupancy expense', 'USD_M', 'INCOME', 'Premises, equipment leases and related occupancy costs.', true),
  m('technologyExpense', 'Technology expense', 'USD_M', 'INCOME', 'Technology, software and communications costs.', true),
  m('professionalServicesExpense', 'Professional services expense', 'USD_M', 'INCOME', 'Legal, consulting and other professional fees.', true),
  m('otherNoninterestExpense', 'Other noninterest expense', 'USD_M', 'INCOME', 'Remaining operating expense including FDIC assessments and marketing.', true),
  m('provisionForCreditLosses', 'Provision for credit losses', 'USD_M', 'INCOME', 'Expense recognised for expected credit losses (negative = reserve release).', true),
  m('effectiveTaxRate', 'Effective tax rate', 'RATIO_PCT', 'INCOME', 'Income tax expense as a percentage of income before taxes.', true),
  m('preferredDividends', 'Preferred dividends', 'USD_M', 'INCOME', 'Dividends payable to preferred shareholders before income available to common.', true),
  m('basicWeightedAvgShares', 'Basic weighted-average shares', 'SHARES_M', 'INCOME', 'Weighted-average common shares outstanding — basic basis (millions).', true),
  m('dilutedWeightedAvgShares', 'Diluted weighted-average shares', 'SHARES_M', 'INCOME', 'Weighted-average shares including dilutive awards (millions).', true),

  /* Balance sheet */
  m('cashAndDueFromBanks', 'Cash and due from banks', 'USD_M', 'BALANCE', 'Cash and balances due from other banks (non-interest earning reserve).', true),
  m('depositsWithBanks', 'Deposits with banks', 'USD_M', 'BALANCE', 'Interest-bearing balances placed with other financial institutions.', true),
  m('tradingAssets', 'Trading assets', 'USD_M', 'BALANCE', 'Assets held for trading at fair value.', true),
  m('investmentSecurities', 'Investment securities', 'USD_M', 'BALANCE', 'Available-for-sale and held-to-maturity securities.', true),
  m('loans', 'Loans', 'USD_M', 'BALANCE', 'Total loans, net of unearned income (before allowance).', true),
  m('allowanceForCreditLosses', 'Allowance for credit losses', 'USD_M', 'BALANCE', 'Contra-asset reserve for expected credit losses (displayed as a deduction).', true),
  m('premisesAndEquipment', 'Premises and equipment', 'USD_M', 'BALANCE', 'Owned and leased property, net of depreciation.', true),
  m('goodwill', 'Goodwill', 'USD_M', 'BALANCE', 'Goodwill arising from acquisitions; excluded from tangible common equity.', true),
  m('intangibleAssets', 'Intangible assets', 'USD_M', 'BALANCE', 'Core deposit and other intangibles, net.', true),
  m('otherAssets', 'Other assets', 'USD_M', 'BALANCE', 'Remaining assets including derivatives and accrued interest receivable.', true),
  m('deposits', 'Deposits', 'USD_M', 'BALANCE', 'Total customer deposits (interest-bearing and noninterest-bearing).', true),
  m('federalFundsPurchased', 'Federal funds purchased', 'USD_M', 'BALANCE', 'Short-term secured and unsecured wholesale funding.', true),
  m('repurchaseAgreements', 'Repurchase agreements', 'USD_M', 'BALANCE', 'Repo funding collateralised by securities.', true),
  m('shortTermBorrowings', 'Short-term borrowings', 'USD_M', 'BALANCE', 'Other short-term funding including commercial paper.', true),
  m('longTermDebt', 'Long-term debt', 'USD_M', 'BALANCE', 'Senior and subordinated long-term debt outstanding.', true),
  m('otherLiabilities', 'Other liabilities', 'USD_M', 'BALANCE', 'Remaining liabilities including accrued expenses and operating leases.', true),
  m('preferredStock', 'Preferred stock', 'USD_M', 'BALANCE', 'Preferred equity; excluded from common book value.', true),
  m('commonStock', 'Common stock', 'USD_M', 'BALANCE', 'Common shares at par value.', true),
  m('additionalPaidInCapital', 'Additional paid-in capital', 'USD_M', 'BALANCE', 'Capital contributed in excess of par value.', true),
  m('retainedEarnings', 'Retained earnings', 'USD_M', 'BALANCE', 'Cumulative retained earnings.', true),
  m('accumulatedOtherComprehensiveIncome', 'Accumulated other comprehensive income', 'USD_M', 'BALANCE', 'Cumulative AOCI including unrealised securities gains/losses.', true),
  m('treasuryStock', 'Treasury stock', 'USD_M', 'BALANCE', 'Cost of repurchased shares (negative, reduces equity).', true),

  /* Cash flow */
  m('depreciationAndAmortisation', 'Depreciation and amortisation', 'USD_M', 'CASHFLOW', 'Non-cash D&A added back to net income.', true),
  m('stockBasedCompensation', 'Stock-based compensation', 'USD_M', 'CASHFLOW', 'Non-cash share-based payment expense added back.', true),
  m('changesInOperatingAssetsAndLiabilities', 'Change in operating assets & liabilities', 'USD_M', 'CASHFLOW', 'Net cash effect of movements in loans, deposits, borrowings and other operating items (bank classification).', true),
  m('securitiesPurchasesAndSales', 'Securities purchases & sales', 'USD_M', 'CASHFLOW', 'Net cash used in investment securities activity (investing).', true),
  m('capitalExpenditures', 'Capital expenditures', 'USD_M', 'CASHFLOW', 'Net cash used to purchase premises and equipment (investing).', true),
  m('dividendsPaid', 'Dividends paid', 'USD_M', 'CASHFLOW', 'Common and preferred dividends paid (financing, negative).', true),
  m('shareRepurchases', 'Share repurchases', 'USD_M', 'CASHFLOW', 'Net cash used to repurchase common shares (financing, negative).', true),
  m('debtIssuanceAndRepayments', 'Debt issuance & repayments', 'USD_M', 'CASHFLOW', 'Net cash from issuing or repaying long-term debt (financing).', true),

  /* Banking averages / mix */
  m('averageInterestEarningAssets', 'Average interest-earning assets', 'USD_M', 'BANKING', 'Period-average balance of interest-earning assets; denominator for net yield.', true),
  m('averageInterestBearingLiabilities', 'Average interest-bearing liabilities', 'USD_M', 'BANKING', 'Period-average interest-bearing funding; denominator for funding cost.', true),
  m('averageLoans', 'Average loans', 'USD_M', 'BANKING', 'Period-average total loans; denominator for charge-off and provision rates.', true),
  m('averageDeposits', 'Average deposits', 'USD_M', 'BANKING', 'Period-average total deposits.', true),
  m('interestBearingDeposits', 'Interest-bearing deposits', 'USD_M', 'BANKING', 'Deposit balances that pay interest.', true),
  m('noninterestBearingDeposits', 'Noninterest-bearing deposits', 'USD_M', 'BANKING', 'Deposit balances that pay no interest (low-cost funding).', true),

  /* Credit */
  m('nonperformingLoans', 'Nonperforming loans', 'USD_M', 'CREDIT', 'Loans on nonaccrual status or 90+ days past due still accruing.', true),
  m('nonperformingAssets', 'Nonperforming assets', 'USD_M', 'CREDIT', 'Nonperforming loans plus other real estate owned.', true),
  m('grossChargeOffs', 'Gross charge-offs', 'USD_M', 'CREDIT', 'Loans written off as uncollectible during the period.', true),
  m('recoveries', 'Recoveries', 'USD_M', 'CREDIT', 'Cash recovered on previously charged-off loans.', true),

  /* Capital */
  m('cet1Capital', 'CET1 capital', 'USD_M', 'CAPITAL', 'Common Equity Tier 1 capital under the relevant regulatory framework.', true),
  m('tier1Capital', 'Tier 1 capital', 'USD_M', 'CAPITAL', 'CET1 plus additional Tier 1 instruments.', true),
  m('totalCapital', 'Total capital', 'USD_M', 'CAPITAL', 'Tier 1 plus Tier 2 capital.', true),
  m('riskWeightedAssets', 'Risk-weighted assets', 'USD_M', 'CAPITAL', 'Denominator for regulatory capital ratios.', true),
  m('leverageExposure', 'Total leverage exposure', 'USD_M', 'CAPITAL', 'Exposure measure for the supplementary leverage ratio.', true),
  m('liquidityCoverageRatio', 'Liquidity coverage ratio', 'RATIO_PCT', 'CAPITAL', 'High-quality liquid assets over 30-day net cash outflows (reported %).', true, 'REGULATORY'),
  m('commonSharesOutstanding', 'Common shares outstanding', 'SHARES_M', 'CAPITAL', 'Period-end common shares outstanding (millions).', true),

  /* Derived ratios (observation-level, e.g. imported or manual) */
  m('cet1Ratio', 'CET1 ratio', 'RATIO_PCT', 'CAPITAL', 'CET1 capital ÷ risk-weighted assets.', false, 'REGULATORY'),
  m('roe', 'Return on equity (ROE)', 'RATIO_PCT', 'BANKING', 'Net income available to common ÷ average common equity.', false),
  m('rotce', 'Return on tangible common equity (ROTCE)', 'RATIO_PCT', 'BANKING', 'Net income available to common ÷ average tangible common equity.', false),
  m('netInterestMargin', 'Net interest margin', 'RATIO_PCT', 'BANKING', 'Annualised net interest income ÷ average interest-earning assets.', false),
  m('efficiencyRatio', 'Efficiency ratio', 'RATIO_PCT', 'BANKING', 'Total noninterest expense ÷ total net revenue (lower is better).', false),
  m('ncoRate', 'Net charge-off rate', 'RATIO_PCT', 'CREDIT', 'Annualised net charge-offs ÷ average loans.', false),
  m('nplRatio', 'NPL ratio', 'RATIO_PCT', 'CREDIT', 'Nonperforming loans ÷ total loans.', false),
  m('tbvps', 'Tangible book value per share', 'EPS', 'CAPITAL', 'Tangible common equity ÷ common shares outstanding.', false),
  m('marketPrice', 'Market price', 'EPS', 'MARKET', 'Latest market price per share (user-entered; no live feed connected).', false, 'N/A'),
];

export const METRIC_BY_ID: Record<string, MetricDef> = Object.fromEntries(
  METRIC_CATALOG.map((d) => [d.id, d]),
);

export function metricLabel(id: string): string {
  return METRIC_BY_ID[id]?.label ?? id;
}

export function metricsByCategory(category: MetricCategory): MetricDef[] {
  return METRIC_CATALOG.filter((d) => d.category === category);
}
