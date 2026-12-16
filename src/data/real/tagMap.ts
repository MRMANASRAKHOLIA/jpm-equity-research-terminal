/**
 * XBRL tag map: app metricId → candidate us-gaap/dei tags (priority order).
 *
 * Every rule in this file was validated empirically against the actual
 * companyfacts JSON of all six universe companies (JPM, BAC, C, WFC, GS, MS)
 * for FY2021–FY2025 before being listed here. Metrics with no tag that
 * reliably exists across filings are deliberately absent — they are emitted
 * as NOT_TAGGED observations (value 0 + honest badge) rather than guessed.
 *
 * Identity rules (interest expense, preferred dividends, provision fallback,
 * balance-sheet residual lines) are applied in edgar.ts and are pure algebra
 * on reported values — each carries a disclosed formula.
 */

export type FactKind = 'duration' | 'instant';

export interface TagRule {
  /** PeriodInputs field this rule feeds. */
  metricId: string;
  kind: FactKind;
  /** Taxonomy the tags live in (default us-gaap; dei for cover-page facts). */
  taxonomy?: 'us-gaap' | 'dei';
  /**
   * Candidate tags in priority order. The first tag with a usable value for
   * the period wins. `sumTags` values are added when present.
   */
  tags: string[];
  /** Additional tags summed into the value when present (e.g. AFS + HTM). */
  sumTags?: string[];
  /**
   * Instant-only fallback: when NO primary tag has a fact for a period, the
   * value is built by summing these tags for that instant date. Used where
   * filers split one balance-sheet line across tags (e.g. JPM reports
   * intangible assets only as separate finite-lived and indefinite-lived
   * facts, while BAC/C/GS/MS tag the combined line directly).
   */
  fallbackSumTags?: string[];
  /** Native XBRL unit; converted to the app's unit by the extractor. */
  unit: 'USD' | 'shares' | 'ratio' | 'usdPerShare';
  /** Multiply by this after unit conversion (default 1). */
  sign?: number;
}

/** Annual duration facts (Jan 1 – Dec 31 flow periods). */
const dur = (metricId: string, tags: string[], unit: TagRule['unit'], sumTags?: string[]): TagRule => ({
  metricId,
  kind: 'duration',
  tags,
  unit,
  ...(sumTags ? { sumTags } : {}),
});

/** Instant facts at fiscal year end (balance-sheet dates). */
const ins = (metricId: string, tags: string[], unit: TagRule['unit'], sumTags?: string[], sign?: number): TagRule => ({
  metricId,
  kind: 'instant',
  tags,
  unit,
  ...(sumTags ? { sumTags } : {}),
  ...(sign != null ? { sign } : {}),
});

/**
 * Income statement (flows).
 * - interestExpense, preferredDividends: computed by identity in edgar.ts.
 * - Noninterest revenue components and compensation have NO standard us-gaap
 *   tag (banks file them with custom company tags, which the companyfacts API
 *   does not expose) → NOT_TAGGED; reported totals feed the engine instead.
 */
export const DURATION_RULES: TagRule[] = [
  dur('interestIncome', ['InterestAndDividendIncomeOperating', 'InterestIncomeOperating'], 'USD'),
  dur('nii', ['InterestIncomeExpenseNet'], 'USD'),
  dur('noninterestIncomeTotal', ['NoninterestIncome'], 'USD'),
  dur('noninterestExpenseTotal', ['NoninterestExpense'], 'USD'),
  dur(
    'provisionForCreditLosses',
    ['ProvisionForLoanLeaseAndOtherLosses', 'ProvisionForLoanAndLeaseLosses'],
    'USD',
  ),
  dur('pretaxIncome', ['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'], 'USD'),
  dur('incomeTaxExpense', ['IncomeTaxExpenseBenefit'], 'USD'),
  dur('effectiveTaxRate', ['EffectiveIncomeTaxRateContinuingOperations'], 'ratio'),
  dur('netIncome', ['NetIncomeLoss', 'ProfitLoss'], 'USD'),
  dur('netIncomeToCommon', ['NetIncomeLossAvailableToCommonStockholdersBasic'], 'USD'),
  dur('occupancyExpense', ['OccupancyNet'], 'USD'),
  dur('technologyExpense', ['CommunicationsAndInformationTechnology'], 'USD'),
  dur('professionalServicesExpense', ['ProfessionalAndContractServicesExpense'], 'USD'),
  dur('otherNoninterestExpense', ['OtherNoninterestExpense'], 'USD'),
  dur('basicWeightedAvgShares', ['WeightedAverageNumberOfSharesOutstandingBasic'], 'shares'),
  dur('dilutedWeightedAvgShares', ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'shares'),
  dur('grossChargeOffs', ['FinancingReceivableExcludingAccruedInterestAllowanceForCreditLossWriteoff', 'AllowanceForLoanAndLeaseLossesWriteOffs'], 'USD'),
  dur('recoveries', ['FinancingReceivableExcludingAccruedInterestAllowanceForCreditLossRecovery'], 'USD'),
  dur('netChargeOffs', ['FinancingReceivableExcludingAccruedInterestAllowanceForCreditLossWriteoffAfterRecovery'], 'USD'),
  dur('dividendsPaid', ['PaymentsOfDividends'], 'USD'),
  dur('shareRepurchases', ['PaymentsForRepurchaseOfCommonStock'], 'USD'),
  dur('capitalExpenditures', ['PaymentsToAcquirePropertyPlantAndEquipment'], 'USD'),
  dur('depreciationAndAmortisation', ['DepreciationAmortizationAndAccretionNet'], 'USD'),
  dur('stockBasedCompensation', ['ShareBasedCompensation'], 'USD'),
  dur('preferredStockDividendsPaid', ['DividendsPreferredStock', 'PreferredStockDividends'], 'USD'),
  dur('dilutedEpsReported', ['EarningsPerShareDiluted'], 'usdPerShare'),
  dur('basicEpsReported', ['EarningsPerShareBasic'], 'usdPerShare'),
  dur('tier1Capital', ['TierOneRiskBasedCapital'], 'USD'),
  dur('tier1Ratio', ['TierOneRiskBasedCapitalToRiskWeightedAssets'], 'ratio'),
];

/**
 * Balance sheet (instant facts at Dec 31).
 * Residual lines (otherAssets, otherLiabilities) are computed as reported
 * total minus tagged components in edgar.ts so the sheet always ties.
 */
export const INSTANT_RULES: TagRule[] = [
  ins('assets', ['Assets'], 'USD'),
  ins('liabilities', ['Liabilities'], 'USD'),
  ins('stockholdersEquity', ['StockholdersEquity'], 'USD'),
  ins('cashAndDueFromBanks', ['CashAndDueFromBanks'], 'USD'),
  ins('depositsWithBanks', ['InterestBearingDepositsInBanks'], 'USD'),
  ins('tradingAssets', ['TradingSecurities', 'FinancialInstrumentsOwnedAtFairValue'], 'USD'),
  ins(
    'investmentSecurities',
    ['DebtSecuritiesAvailableForSaleExcludingAccruedInterest'],
    'USD',
    ['DebtSecuritiesHeldToMaturityExcludingAccruedInterestBeforeAllowanceForCreditLoss'],
  ),
  ins('loans', ['FinancingReceivableExcludingAccruedInterestBeforeAllowanceForCreditLoss'], 'USD'),
  ins('allowanceForCreditLosses', ['FinancingReceivableAllowanceForCreditLossExcludingAccruedInterest'], 'USD'),
  ins('premisesAndEquipment', ['PropertyPlantAndEquipmentNet'], 'USD'),
  ins('goodwill', ['Goodwill'], 'USD'),
  // Combined net line where filers tag it directly (BAC, C, GS, MS — verified
  // FY2021–FY2025). JPM and WFC tag no combined line in companyfacts: JPM
  // splits finite-lived and indefinite-lived (sum validated against the
  // filing's gross-carrying-value less accumulated-amortisation note), WFC
  // only through FY2022. Periods with neither → honest NOT_TAGGED.
  {
    metricId: 'intangibleAssets',
    kind: 'instant',
    tags: ['IntangibleAssetsNetExcludingGoodwill'],
    fallbackSumTags: ['FiniteLivedIntangibleAssetsNet', 'IndefiniteLivedIntangibleAssetsExcludingGoodwill'],
    unit: 'USD',
  },
  ins('deposits', ['Deposits'], 'USD'),
  // Deposit split by rate sensitivity: domestic + foreign components (ties
  // exactly to reported Deposits for JPM/BAC/C FY2021–FY2025; WFC/GS/MS do
  // not tag the split → NOT_TAGGED for those filers).
  ins(
    'interestBearingDeposits',
    ['InterestBearingDepositLiabilitiesDomestic'],
    'USD',
    ['InterestBearingDepositLiabilitiesForeign'],
  ),
  ins(
    'noninterestBearingDeposits',
    ['NoninterestBearingDepositLiabilitiesDomestic'],
    'USD',
    ['NoninterestBearingDepositLiabilitiesForeign'],
  ),
  ins('federalFundsPurchased', ['FederalFundsPurchasedAndSecuritiesSoldUnderAgreementsToRepurchase'], 'USD'),
  ins('repurchaseAgreements', ['RepurchaseAgreements'], 'USD'),
  ins('shortTermBorrowings', ['ShortTermBorrowings'], 'USD'),
  ins('longTermDebt', ['LongTermDebt', 'LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities'], 'USD'),
  ins('preferredStock', ['PreferredStockValue', 'PreferredStockIncludingAdditionalPaidInCapitalNetOfDiscount'], 'USD'),
  ins('commonStock', ['CommonStockValue'], 'USD'),
  ins('additionalPaidInCapital', ['AdditionalPaidInCapital', 'AdditionalPaidInCapitalCommonStock'], 'USD'),
  ins('retainedEarnings', ['RetainedEarningsAccumulatedDeficit'], 'USD'),
  ins('accumulatedOtherComprehensiveIncome', ['AccumulatedOtherComprehensiveIncomeLossNetOfTax'], 'USD'),
  // Treasury stock is a contra-equity line. The companyfacts API returns the
  // magnitude as a positive number for all universe filers (verified against
  // JPM/C/WFC/GS/MS FY2021–FY2025), while the engine stores it negative —
  // applying sign −1 here makes reported equity = sum of components exactly.
  ins('treasuryStock', ['TreasuryStockValue', 'TreasuryStockCommonValue'], 'USD', undefined, -1),
  ins('commonSharesOutstanding', ['CommonStockSharesOutstanding'], 'shares'),
];

/** dei facts are cover-page shares outstanding (instant facts, no duration). */
export const DEI_RULES: TagRule[] = [
  {
    metricId: 'commonSharesOutstanding',
    kind: 'instant',
    taxonomy: 'dei',
    tags: ['EntityCommonStockSharesOutstanding'],
    unit: 'shares',
  },
];

/**
 * Metrics that exist in PeriodInputs but have no reliable XBRL source.
 * The extractor emits these as NOT_TAGGED observations (value 0) so that
 * demonstration values can never silently persist under real data.
 */
export const UNTAGGED_METRICS: string[] = [
  // Noninterest revenue components — custom company tags, not in companyfacts.
  'investmentBankingRevenue',
  'marketsRevenue',
  'assetManagementRevenue',
  'fiduciaryAndOtherRevenue',
  // Compensation — no standard us-gaap tag for banks' compensation line.
  'compensationExpense',
  // Cash-flow items banks report in custom tags / cash-flow-statement detail.
  'changesInOperatingAssetsAndLiabilities',
  'securitiesPurchasesAndSales',
  'debtIssuanceAndRepayments',
  // Averages and regulatory figures not exposed in consolidated XBRL.
  'averageInterestEarningAssets',
  'averageInterestBearingLiabilities',
  'averageLoans',
  'averageDeposits',
  'nonperformingLoans',
  'nonperformingAssets',
  'cet1Capital',
  'totalCapital',
  'riskWeightedAssets',
  'leverageExposure',
  'liquidityCoverageRatio',
];
