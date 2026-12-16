import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Table2,
  Landmark,
  AlertTriangle,
  Scale,
  TrendingUp,
  Calculator,
  GitFork,
  GitBranch,
  Users,
  FileText,
  Database,
  Settings,
} from 'lucide-react';

export interface NavItem {
  index: string;
  label: string;
  path: string;
  icon: React.ReactNode;
}

export const NAV_ITEMS: NavItem[] = [
  { index: '01', label: 'Overview', path: '/', icon: <LayoutDashboard size={14} /> },
  { index: '02', label: 'Financial Statements', path: '/statements', icon: <Table2 size={14} /> },
  { index: '03', label: 'Banking Analysis', path: '/banking', icon: <Landmark size={14} /> },
  { index: '04', label: 'Credit Risk', path: '/credit', icon: <AlertTriangle size={14} /> },
  { index: '05', label: 'Capital & Liquidity', path: '/capital', icon: <Scale size={14} /> },
  { index: '06', label: 'Forecast Model', path: '/forecast', icon: <TrendingUp size={14} /> },
  { index: '07', label: 'Valuation', path: '/valuation', icon: <Calculator size={14} /> },
  { index: '07B', label: 'DCF Model', path: '/dcf', icon: <GitFork size={14} /> },
  { index: '08', label: 'Scenario Analysis', path: '/scenarios', icon: <GitBranch size={14} /> },
  { index: '09', label: 'Comparable Companies', path: '/peers', icon: <Users size={14} /> },
  { index: '10', label: 'Research Report', path: '/research', icon: <FileText size={14} /> },
  { index: '11', label: 'Data Sources', path: '/sources', icon: <Database size={14} /> },
  { index: '12', label: 'Settings', path: '/settings', icon: <Settings size={14} /> },
];

export default function Sidebar() {
  return (
    <nav className="w-[196px] shrink-0 border-r border-terminal-border bg-terminal-bg2 h-full overflow-y-auto no-print">
      <div className="px-3 py-2 border-b border-terminal-border">
        <div className="label-xs">Navigation</div>
      </div>
      <ul>
        {NAV_ITEMS.map((item) => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2 text-[11.5px] uppercase tracking-wide border-l-2 transition-colors ${
                  isActive
                    ? 'border-terminal-orange text-terminal-orange bg-terminal-hover'
                    : 'border-transparent text-terminal-muted hover:text-terminal-text hover:bg-terminal-hover'
                }`
              }
            >
              <span className="num text-[10px] w-5 opacity-70">{item.index}</span>
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="px-3 py-3 mt-2 border-t border-terminal-border">
        <p className="text-[10px] leading-relaxed text-terminal-dim">
          Independent student research platform. Not affiliated with JPMorgan Chase &amp; Co.
        </p>
      </div>
    </nav>
  );
}
