import { Suspense, useEffect, useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import TopBar from './TopBar';
import Sidebar, { NAV_ITEMS } from './Sidebar';
import CommandBar from '../terminal/CommandBar';
import DemoBanner from '../DemoBanner';
import ErrorBoundary from '../ui/ErrorBoundary';

/** Skeleton shown while a lazily-imported module chunk streams in. */
function ModuleLoader() {
  return (
    <div className="animate-fade-in p-4" role="status" aria-label="Loading module">
      <div className="flex items-center gap-2.5">
        <span className="rail h-4" aria-hidden />
        <span className="skeleton h-3 w-40" />
        <span className="skeleton h-2.5 w-24" />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="panel p-3">
            <div className="skeleton h-2 w-20" />
            <div className="skeleton mt-2.5 h-5 w-28" />
            <div className="skeleton mt-2 h-2 w-16" />
          </div>
        ))}
      </div>
      <div className="panel mt-3 p-3">
        <div className="skeleton h-2.5 w-32" />
        <div className="mt-3 space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton h-2.5" style={{ width: `${92 - i * 7}%` }} />
          ))}
        </div>
      </div>
      <span className="sr-only">Loading module…</span>
    </div>
  );
}

export default function AppShell() {
  const [commandOpen, setCommandOpen] = useState(false);
  const location = useLocation();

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
    <div className="flex h-screen flex-col overflow-hidden bg-terminal-bg">
      <TopBar onOpenCommand={() => setCommandOpen(true)} />

      {/* Compact horizontal navigation below the md breakpoint */}
      <nav
        className="flex shrink-0 overflow-x-auto border-b border-terminal-border bg-terminal-bg2 md:hidden no-print"
        aria-label="Modules"
      >
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-[10px] uppercase tracking-wider transition-colors ${
                isActive
                  ? 'border-terminal-orange text-terminal-orange'
                  : 'border-transparent text-terminal-muted hover:text-terminal-text'
              }`
            }
          >
            <span className="num text-[9px] opacity-70">{item.index}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="flex min-h-0 flex-1">
        <div className="hidden h-full md:flex">
          <Sidebar />
        </div>
        <main className="min-w-0 flex-1 overflow-y-auto">
          <DemoBanner />
          <ErrorBoundary>
            <div key={location.pathname} className="page-enter">
              <Suspense fallback={<ModuleLoader />}>
                <Outlet />
              </Suspense>
            </div>
          </ErrorBoundary>
        </main>
      </div>

      <CommandBar open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}
