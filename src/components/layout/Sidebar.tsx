import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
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
  type LucideIcon,
} from 'lucide-react';
import { useStore } from '../../store/useStore';

export interface NavItem {
  index: string;
  label: string;
  path: string;
  icon: ReactNode;
}

interface NavEntry extends NavItem {
  Icon: LucideIcon;
}

const raw: Array<Omit<NavEntry, 'icon'>> = [
  { index: '01', label: 'Overview', path: '/', Icon: LayoutDashboard },
  { index: '02', label: 'Financial Statements', path: '/statements', Icon: Table2 },
  { index: '03', label: 'Banking Analysis', path: '/banking', Icon: Landmark },
  { index: '04', label: 'Credit Risk', path: '/credit', Icon: AlertTriangle },
  { index: '05', label: 'Capital & Liquidity', path: '/capital', Icon: Scale },
  { index: '06', label: 'Forecast Model', path: '/forecast', Icon: TrendingUp },
  { index: '07', label: 'Valuation', path: '/valuation', Icon: Calculator },
  { index: '07B', label: 'DCF Model', path: '/dcf', Icon: GitFork },
  { index: '08', label: 'Scenario Analysis', path: '/scenarios', Icon: GitBranch },
  { index: '09', label: 'Comparable Companies', path: '/peers', Icon: Users },
  { index: '10', label: 'Research Report', path: '/research', Icon: FileText },
  { index: '11', label: 'Data Sources', path: '/sources', Icon: Database },
  { index: '12', label: 'Settings', path: '/settings', Icon: Settings },
];

const GROUPS: Array<{ title: string; entries: typeof raw }> = [
  { title: 'Company', entries: raw.slice(0, 3) },
  { title: 'Risk & capital', entries: raw.slice(3, 5) },
  { title: 'Modelling', entries: raw.slice(5, 9) },
  { title: 'Output', entries: raw.slice(9, 12) },
  { title: 'System', entries: raw.slice(12) },
];

/** Full navigation list — also consumed by the compact mobile bar. */
export const NAV_ITEMS: NavItem[] = raw.map(({ index, label, path, Icon }) => ({
  index,
  label,
  path,
  icon: <Icon size={14} />,
}));

export default function Sidebar() {
  const dataSource = useStore((s) => s.dataSource);
  const secCount = useStore((s) => s.secObservations.length);
  const obsCount = useStore((s) => s.observations.length);
  const records = dataSource === 'SEC' ? secCount : obsCount;

  return (
    <nav className="flex h-full w-[208px] shrink-0 flex-col border-r border-terminal-border bg-terminal-bg2 no-print">
      <div className="flex items-center justify-between border-b border-terminal-border px-3.5 py-2.5">
        <span className="label-xs">Navigation</span>
        <span className="num text-[9px] text-terminal-dim">{raw.length} modules</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {GROUPS.map((group) => (
          <div key={group.title} className="mb-1.5">
            <div className="px-3.5 pb-1 pt-2 text-[8.5px] font-semibold uppercase tracking-[0.24em] text-terminal-dim/80">
              {group.title}
            </div>
            <ul>
              {group.entries.map(({ index, label, path, Icon }) => (
                <li key={path}>
                  <NavLink
                    to={path}
                    end={path === '/'}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-2.5 border-l-2 py-[7px] pl-3 pr-2.5 text-[11.5px] uppercase tracking-[0.06em] transition-all ${
                        isActive
                          ? 'border-terminal-orange bg-terminal-hover text-terminal-orange'
                          : 'border-transparent text-terminal-muted hover:border-terminal-edge hover:bg-terminal-hover/60 hover:text-terminal-text'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`absolute inset-y-0 left-0 w-[2px] opacity-0 transition-opacity ${
                            isActive ? 'opacity-100' : 'group-hover:opacity-40'
                          }`}
                          style={{
                            background: 'linear-gradient(180deg, rgba(255,153,0,0.75), rgba(255,153,0,0.08))',
                          }}
                          aria-hidden
                        />
                        <span
                          className={`num w-[22px] shrink-0 text-[9.5px] tracking-normal ${
                            isActive ? 'text-terminal-orange' : 'text-terminal-dim'
                          }`}
                        >
                          {index}
                        </span>
                        <span
                          className={`shrink-0 ${isActive ? 'text-terminal-orange' : 'text-terminal-dim group-hover:text-terminal-muted'}`}
                          aria-hidden
                        >
                          <Icon size={13} />
                        </span>
                        <span className="truncate">{label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-terminal-border px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${records > 0 ? 'bg-terminal-pos' : 'bg-terminal-orange'}`}
            aria-hidden
          />
          <span className="num text-[9.5px] uppercase tracking-[0.14em] text-terminal-dim">
            {dataSource === 'SEC' ? 'SEC EDGAR' : 'Demo dataset'} · {records} rec.
          </span>
        </div>
        <p className="mt-2 text-[9.5px] leading-relaxed text-terminal-dim/90">
          Independent student research platform. Not affiliated with JPMorgan Chase &amp; Co.
        </p>
      </div>
    </nav>
  );
}
