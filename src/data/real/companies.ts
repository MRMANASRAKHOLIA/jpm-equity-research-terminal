/**
 * SEC EDGAR company registry for the real-data pipeline.
 *
 * CIKs verified against the SEC official ticker registry
 * (https://www.sec.gov/files/company_tickers.json) on 2026-12-16.
 * NOTE: CIKs must be 10-digit zero-padded in the companyfacts URL.
 */

export interface SecCompany {
  ticker: string;
  /** 10-digit zero-padded CIK used by data.sec.gov. */
  cik: string;
  /** Entity name exactly as reported by EDGAR. */
  name: string;
  /** Presentation name for peer tables. */
  displayName: string;
}

export const SEC_COMPANIES: SecCompany[] = [
  { ticker: 'JPM', cik: '0000019617', name: 'JPMORGAN CHASE & CO', displayName: 'JPMorgan Chase & Co.' },
  { ticker: 'BAC', cik: '0000070858', name: 'BANK OF AMERICA CORP /DE/', displayName: 'Bank of America' },
  { ticker: 'C', cik: '0000831001', name: 'Citigroup Inc', displayName: 'Citigroup' },
  { ticker: 'WFC', cik: '0000072971', name: 'WELLS FARGO & COMPANY/MN', displayName: 'Wells Fargo' },
  { ticker: 'GS', cik: '0000886982', name: 'GOLDMAN SACHS GROUP INC', displayName: 'Goldman Sachs' },
  { ticker: 'MS', cik: '0000895421', name: 'MORGAN STANLEY', displayName: 'Morgan Stanley' },
];

/** The subject company of this terminal. */
export const SUBJECT_SEC: SecCompany = SEC_COMPANIES[0];

export const companyfactsUrl = (cik: string): string =>
  `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`;

/** Absolute EDGAR filing index URL for an accession number (e.g. 0000019617-26-000123). */
export const filingIndexUrl = (cik: string, accession: string): string =>
  `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replace(/-/g, '')}/${accession}-index.htm`;

/** SEC-declared user agent (SEC policy requires contact info in the UA). */
export const SEC_USER_AGENT = 'JRTerminalResearch/1.0 (admin@jrterminal.example)';
