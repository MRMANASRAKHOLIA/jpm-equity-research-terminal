import { AlertTriangle, X } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useModel } from '../store/useModel';
import { DEMO_DATA_NOTICE } from '../data/demo/demoData';

/**
 * Persistent DEMO DATA indicator shown whenever demonstration values are on
 * screen. Can be dismissed for the session, but settings can restore it.
 */
export default function DemoBanner() {
  const show = useStore((s) => s.settings.showDemoBanner);
  const dataSource = useStore((s) => s.dataSource);
  const updateSettings = useStore((s) => s.updateSettings);
  const model = useModel();

  const demoPeriods = model.order.filter((p) => model.resolved[p]?.isDemo);
  const imported = useStore((s) => s.observations.length);

  // SEC mode never contains demonstration values, so no demo warning.
  if (dataSource === 'SEC') return null;
  if (!show || (demoPeriods.length === 0 && imported > 0)) return null;

  return (
    <div className="sticky top-0 z-30 flex items-start gap-2 px-4 py-1.5 border-b border-terminal-orange/50 bg-[#1a1204] demo-stripe no-print">
      <AlertTriangle size={13} className="text-terminal-orange mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <span className="num text-[10px] font-semibold tracking-widest text-terminal-orange mr-2">
          DEMO DATA
        </span>
        <span className="text-[11px] text-terminal-muted">{DEMO_DATA_NOTICE}</span>
      </div>
      <button
        className="text-terminal-dim hover:text-terminal-orange shrink-0"
        onClick={() => updateSettings({ showDemoBanner: false })}
        aria-label="Dismiss demo banner"
      >
        <X size={13} />
      </button>
    </div>
  );
}
