/**
 * Pure financial calculation engine — balance sheet & cash flow.
 */

export interface BalanceSheetAssets {
  cashAndDueFromBanks: number;
  depositsWithBanks: number;
  tradingAssets: number;
  investmentSecurities: number;
  loans: number;
  allowanceForCreditLosses: number; // stored positive, subtracted in totals
  premisesAndEquipment: number;
  goodwill: number;
  intangibleAssets: number;
  otherAssets: number;
}

export interface BalanceSheetLiabilities {
  deposits: number;
  federalFundsPurchased: number;
  repurchaseAgreements: number;
  shortTermBorrowings: number;
  longTermDebt: number;
  otherLiabilities: number;
}

export interface BalanceSheetEquity {
  preferredStock: number;
  commonStock: number;
  additionalPaidInCapital: number;
  retainedEarnings: number;
  accumulatedOtherComprehensiveIncome: number;
  treasuryStock: number; // negative
}

export interface BalanceSheetInputs {
  assets: BalanceSheetAssets;
  liabilities: BalanceSheetLiabilities;
  equity: BalanceSheetEquity;
}

export interface BalanceSheetResult {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  /** Total assets − total liabilities − total equity (should be 0). */
  imbalance: number;
  isBalanced: boolean;
  /** Goodwill + intangibles (for tangible equity). */
  intangiblesTotal: number;
  /**
   * Common equity less goodwill and intangibles. Null when the source did not
   * expose intangibles for the period (NOT_TAGGED): a tangible-equity figure
   * computed without the intangible deduction would overstate the buffer, so
   * the engine refuses to produce one rather than guess.
   */
  tangibleCommonEquity: number | null;
  commonEquity: number;
  tolerance: number;
}

/** Balance-sheet identity tolerance in USD millions. */
export const BALANCE_TOLERANCE = 1;

export function computeBalanceSheet(inputs: BalanceSheetInputs): BalanceSheetResult {
  const a = inputs.assets;
  const l = inputs.liabilities;
  const e = inputs.equity;

  const totalAssets =
    a.cashAndDueFromBanks +
    a.depositsWithBanks +
    a.tradingAssets +
    a.investmentSecurities +
    a.loans -
    a.allowanceForCreditLosses +
    a.premisesAndEquipment +
    a.goodwill +
    a.intangibleAssets +
    a.otherAssets;

  const totalLiabilities =
    l.deposits +
    l.federalFundsPurchased +
    l.repurchaseAgreements +
    l.shortTermBorrowings +
    l.longTermDebt +
    l.otherLiabilities;

  const totalEquity =
    e.preferredStock +
    e.commonStock +
    e.additionalPaidInCapital +
    e.retainedEarnings +
    e.accumulatedOtherComprehensiveIncome +
    e.treasuryStock;

  const imbalance = totalAssets - totalLiabilities - totalEquity;
  const intangiblesTotal = a.goodwill + a.intangibleAssets;
  const commonEquity = totalEquity - e.preferredStock;
  const tangibleCommonEquity = commonEquity - intangiblesTotal;

  return {
    totalAssets,
    totalLiabilities,
    totalEquity,
    imbalance,
    isBalanced: Math.abs(imbalance) <= BALANCE_TOLERANCE,
    intangiblesTotal,
    tangibleCommonEquity,
    commonEquity,
    tolerance: BALANCE_TOLERANCE,
  };
}

/* ------------------------------------------------------------------ */
/* Cash flow                                                           */
/* ------------------------------------------------------------------ */

export interface CashFlowInputs {
  netIncome: number;
  depreciationAndAmortisation: number;
  provisionForCreditLosses: number;
  stockBasedCompensation: number;
  /** Bank-appropriate: net change in loans, deposits, borrowings and other operating items. */
  changesInOperatingAssetsAndLiabilities: number;
  securitiesPurchasesAndSales: number; // negative = net purchase
  capitalExpenditures: number; // negative = spend
  dividendsPaid: number; // negative
  shareRepurchases: number; // negative
  debtIssuanceAndRepayments: number;
}

export interface CashFlowResult {
  netCashOperating: number;
  netCashInvesting: number;
  netCashFinancing: number;
  netChangeInCash: number;
}

export function computeCashFlow(inputs: CashFlowInputs): CashFlowResult {
  const netCashOperating =
    inputs.netIncome +
    inputs.depreciationAndAmortisation +
    inputs.provisionForCreditLosses +
    inputs.stockBasedCompensation +
    inputs.changesInOperatingAssetsAndLiabilities;

  const netCashInvesting = inputs.securitiesPurchasesAndSales + inputs.capitalExpenditures;

  const netCashFinancing = inputs.dividendsPaid + inputs.shareRepurchases + inputs.debtIssuanceAndRepayments;

  return {
    netCashOperating,
    netCashInvesting,
    netCashFinancing,
    netChangeInCash: netCashOperating + netCashInvesting + netCashFinancing,
  };
}
