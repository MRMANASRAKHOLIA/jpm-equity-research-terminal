/**
 * Official source library. Prioritises JPMorgan investor relations, SEC EDGAR
 * and Federal Reserve publications. Every imported record should be traceable
 * to one of these (or another user-declared) sources.
 */

import type { SourceRef } from '../types';

export interface SourceEntry {
  id: string;
  title: string;
  url: string;
  publisher: string;
  documentType: string;
  reportingDate?: string;
  publicationDate?: string;
  pageOrTable?: string;
  dataCategories: string[];
  notes?: string;
}

export const SOURCE_LIBRARY: SourceEntry[] = [
  {
    id: 'jpm-ir',
    title: 'JPMorgan Chase & Co. Investor Relations',
    url: 'https://www.jpmorganchase.com/ir',
    publisher: 'JPMorgan Chase & Co.',
    documentType: 'Investor relations hub',
    dataCategories: ['Overview', 'Governance', 'Filings links'],
    notes: 'Primary entry point for company-published financial information.',
  },
  {
    id: 'jpm-annual-report',
    title: 'JPMorgan Chase Annual Report',
    url: 'https://www.jpmorganchase.com/ir/annual-report',
    publisher: 'JPMorgan Chase & Co.',
    documentType: 'Annual report (10-K)',
    dataCategories: ['Income statement', 'Balance sheet', 'Cash flow', 'Segments', 'Credit', 'Capital'],
    notes: 'Audited consolidated financial statements and MD&A.',
  },
  {
    id: 'jpm-quarterly-earnings',
    title: 'JPMorgan Chase Quarterly Earnings',
    url: 'https://www.jpmorganchase.com/ir/quarterly-earnings',
    publisher: 'JPMorgan Chase & Co.',
    documentType: 'Quarterly earnings release + financial supplement',
    dataCategories: ['Net interest income', 'NIM', 'Loans', 'Deposits', 'Credit metrics', 'Capital ratios', 'Segments'],
    notes: 'Includes the quarterly financial supplement with detailed schedules.',
  },
  {
    id: 'sec-edgar',
    title: 'SEC EDGAR — JPMorgan Chase & Co. (CIK 19617)',
    url: 'https://www.sec.gov/edgar/browse/?CIK=19617&owner=exclude',
    publisher: 'U.S. Securities and Exchange Commission',
    documentType: 'Filings (10-K, 10-Q, 8-K)',
    dataCategories: ['All reported financial statements', 'Risk factors', 'Notes'],
    notes: 'Authoritative filed documents. Cite form type and filing date when importing.',
  },
  {
    id: 'federal-reserve',
    title: 'Federal Reserve',
    url: 'https://www.federalreserve.gov/',
    publisher: 'Board of Governors of the Federal Reserve System',
    documentType: 'Statistical releases & supervision data',
    dataCategories: ['Regulatory capital guidance', 'Yield curves', 'Banking data'],
    notes: 'Reference for regulatory requirements and rate environment.',
  },
  {
    id: 'ffiec',
    title: 'FFIEC / Regulatory Reports (call reports)',
    url: 'https://www.ffiec.gov/',
    publisher: 'Federal Financial Institutions Examination Council',
    documentType: 'Call report data',
    dataCategories: ['Peer bank data', 'Peer capital ratios'],
    notes: 'Useful for sourcing comparable-company regulatory ratios.',
  },
];

export function sourceById(id: string): SourceEntry | undefined {
  return SOURCE_LIBRARY.find((s) => s.id === id);
}

/** Build a SourceRef for imported records. */
export function toSourceRef(entry: SourceEntry, pageOrTable?: string): SourceRef {
  return {
    sourceName: entry.title,
    sourceUrl: entry.url,
    pageOrTable: pageOrTable ?? entry.pageOrTable,
    publicationDate: entry.publicationDate,
    retrievalDate: new Date().toISOString().slice(0, 10),
  };
}
