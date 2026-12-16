import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CornerDownLeft } from 'lucide-react';

export interface Command {
  keywords: string[];
  label: string;
  description: string;
  path: string;
  section: string;
}

export const COMMANDS: Command[] = [
  { keywords: ['jpm', 'jpmorgan', 'overview', 'home'], label: 'JPM OVERVIEW', description: 'Company overview dashboard', path: '/', section: 'Company' },
  { keywords: ['jpm is', 'income', 'jpm income statement', 'pnl', 'p&l'], label: 'JPM IS', description: 'Income statement', path: '/statements?tab=income', section: 'Statements' },
  { keywords: ['jpm bs', 'balance sheet', 'jpm balance'], label: 'JPM BS', description: 'Balance sheet', path: '/statements?tab=balance', section: 'Statements' },
  { keywords: ['jpm cf', 'cash flow'], label: 'JPM CF', description: 'Cash flow statement', path: '/statements?tab=cashflow', section: 'Statements' },
  { keywords: ['jpm nii', 'net interest income', 'jpm interest income'], label: 'JPM NII', description: 'Net interest income analysis', path: '/banking?section=nii', section: 'Banking' },
  { keywords: ['jpm nim', 'net interest margin', 'net yield'], label: 'JPM NIM', description: 'Net interest margin / net yield', path: '/banking?section=nim', section: 'Banking' },
  { keywords: ['jpm loans', 'loan analysis'], label: 'JPM LOANS', description: 'Loan portfolio analysis', path: '/banking?section=loans', section: 'Banking' },
  { keywords: ['jpm deposits', 'deposit analysis'], label: 'JPM DEPOSITS', description: 'Deposit analysis', path: '/banking?section=deposits', section: 'Banking' },
  { keywords: ['jpm segments', 'segment analysis'], label: 'JPM SEGMENTS', description: 'Segment analysis (managed basis)', path: '/banking?section=segments', section: 'Banking' },
  { keywords: ['jpm banking', 'banking analysis'], label: 'JPM BANKING', description: 'Banking analysis hub', path: '/banking', section: 'Banking' },
  { keywords: ['jpm credit', 'credit risk', 'npl', 'charge-offs'], label: 'JPM CREDIT', description: 'Credit risk module', path: '/credit', section: 'Risk' },
  { keywords: ['jpm capital', 'cet1', 'rwa'], label: 'JPM CAPITAL', description: 'Capital & liquidity', path: '/capital', section: 'Risk' },
  { keywords: ['jpm liquidity', 'lcr', 'leverage ratio'], label: 'JPM LIQUIDITY', description: 'Liquidity metrics', path: '/capital?section=liquidity', section: 'Risk' },
  { keywords: ['jpm forecast', 'model', 'projections', 'assumptions'], label: 'JPM FORECAST', description: 'Financial forecast engine', path: '/forecast', section: 'Model' },
  { keywords: ['jpm valuation', 'ddm', 'residual income', 'intrinsic value'], label: 'JPM VALUATION', description: 'Valuation module', path: '/valuation', section: 'Model' },
  { keywords: ['dcf', 'jpm dcf', 'fcff', 'wacc', 'discounted cash flow', 'enterprise value'], label: 'JPM DCF', description: 'Supplementary DCF (FCFF/WACC) module', path: '/dcf', section: 'Model' },
  { keywords: ['jpm scenarios', 'bull', 'bear', 'sensitivity'], label: 'JPM SCENARIOS', description: 'Scenario analysis', path: '/scenarios', section: 'Model' },
  { keywords: ['jpm peers', 'comparables', 'peer comparison'], label: 'JPM PEERS', description: 'Comparable companies', path: '/peers', section: 'Market' },
  { keywords: ['jpm report', 'research report', 'write'], label: 'JPM REPORT', description: 'Research report workspace', path: '/research', section: 'Output' },
  { keywords: ['jpm sources', 'data sources', 'provenance'], label: 'JPM SOURCES', description: 'Data source library', path: '/sources', section: 'Data' },
  { keywords: ['jpm settings', 'preferences', 'import', 'export'], label: 'JPM SETTINGS', description: 'Settings & data management', path: '/settings', section: 'Data' },
];

function score(cmd: Command, q: string): number {
  const query = q.toLowerCase().trim();
  if (!query) return 0;
  const haystack = [cmd.label.toLowerCase(), cmd.description.toLowerCase(), ...cmd.keywords.map((k) => k.toLowerCase())];
  if (haystack.some((h) => h === query)) return 100;
  if (cmd.label.toLowerCase().startsWith(query)) return 80;
  if (haystack.some((h) => h.startsWith(query))) return 60;
  if (haystack.some((h) => h.includes(query))) return 40;
  // token match
  const tokens = query.split(/\s+/);
  if (tokens.every((t) => haystack.some((h) => h.includes(t)))) return 20;
  return -1;
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CommandBar({ open, onClose }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    if (!query.trim()) return COMMANDS.slice(0, 8);
    return COMMANDS.map((c) => ({ c, s: score(c, query) }))
      .filter((r) => r.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map((r) => r.c);
  }, [query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  const run = (cmd: Command) => {
    onClose();
    navigate(cmd.path);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[cursor]) run(results[cursor]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-[12vh] px-4 no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl panel shadow-2xl">
        <div className="flex items-center gap-2 px-3 border-b border-terminal-border">
          <Search size={14} className="text-terminal-orange" />
          <input
            ref={inputRef}
            className="flex-1 bg-transparent py-3 text-[14px] num text-terminal-text outline-none placeholder:text-terminal-dim"
            placeholder="Type a command: JPM IS, JPM VALUATION, JPM PEERS…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Command search"
          />
          <span className="num text-[10px] text-terminal-dim border border-terminal-border px-1.5 py-0.5">
            ESC
          </span>
        </div>
        <ul className="max-h-80 overflow-y-auto">
          {results.length === 0 && (
            <li className="px-3 py-6 text-center text-[12px] text-terminal-dim">
              No command matches “{query}”. Try JPM, JPM IS, JPM CREDIT, JPM VALUATION…
            </li>
          )}
          {results.map((cmd, i) => (
            <li key={cmd.label}>
              <button
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left border-l-2 ${
                  i === cursor
                    ? 'border-terminal-orange bg-terminal-hover'
                    : 'border-transparent hover:bg-terminal-hover'
                }`}
                onMouseEnter={() => setCursor(i)}
                onClick={() => run(cmd)}
              >
                <span className="num text-[12px] text-terminal-orange w-40 shrink-0">{cmd.label}</span>
                <span className="text-[12px] text-terminal-muted truncate">{cmd.description}</span>
                <span className="ml-auto text-[10px] uppercase text-terminal-dim hidden sm:block">{cmd.section}</span>
                {i === cursor && <CornerDownLeft size={12} className="text-terminal-dim" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="px-3 py-2 border-t border-terminal-border flex items-center justify-between">
          <span className="text-[10px] text-terminal-dim">
            ↑↓ to navigate · Enter to run · Ctrl/⌘K to toggle
          </span>
          <span className="num text-[10px] text-terminal-dim">{results.length} results</span>
        </div>
      </div>
    </div>
  );
}
