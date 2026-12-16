import { Suspense, useEffect, useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import TopBar from './TopBar';
import Sidebar, { NAV_ITEMS } from './Sidebar';
import CommandBar from '../terminal/CommandBar';
import DemoBanner from '../DemoBanner';
import ErrorBoundary from '../ui/ErrorBoundary';

function ModuleLoader() {
  return (
    <div className="p-6">
      <div className="num text-[11px] uppercase tracking-wider text-terminal-dim">
        Loading module…
      </div>
    </div>
  );
}

export default function AppShell() {
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <TopBar onOpenCommand={() => setCommandOpen(true)} />
      {/* Compact horizontal navigation for tablet/mobile widths */}
      <nav className="md:hidden flex overflow-x-auto border-b border-terminal-border bg-terminal-bg2 shrink-0 no-print">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `px-2.5 py-2 text-[10px] uppercase tracking-wide whitespace-nowrap border-b-2 ${
                isActive
                  ? 'border-terminal-orange text-terminal-orange'
                  : 'border-transparent text-terminal-muted'
              }`
            }
          >
            {item.index} {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="flex flex-1 min-h-0">
        <div className="hidden md:flex h-full">
          <Sidebar />
        </div>
        <main className="flex-1 min-w-0 overflow-y-auto">
          <DemoBanner />
          <ErrorBoundary>
            <Suspense fallback={<ModuleLoader />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      <CommandBar open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}
