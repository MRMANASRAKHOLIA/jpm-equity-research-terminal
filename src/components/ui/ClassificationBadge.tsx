import type { DataClassification } from '../../types';

const STYLES: Record<DataClassification, { label: string; className: string; title: string }> = {
  NOT_TAGGED: {
    label: 'NO DATA',
    className: 'border-terminal-red/60 text-terminal-red',
    title: 'No reported fact exists for this metric in the loaded source; shown as an em dash, never as a number.',
  },
  REPORTED_ACTUAL: {
    label: 'REPORTED',
    className: 'border-terminal-pos/60 text-terminal-pos',
    title: 'Imported value traceable to an official company/regulatory source.',
  },
  USER_ENTERED: {
    label: 'USER',
    className: 'border-terminal-blue/60 text-terminal-blue',
    title: 'Entered or imported by the user; not verified against a source.',
  },
  MODEL_CALCULATED: {
    label: 'CALC',
    className: 'border-terminal-border text-terminal-muted',
    title: 'Calculated by the model from other inputs using a documented formula.',
  },
  FORECAST: {
    label: 'FORECAST',
    className: 'border-terminal-blue/50 text-terminal-blue',
    title: 'Model forecast produced from editable assumptions.',
  },
  DEMONSTRATION: {
    label: 'DEMO',
    className: 'border-terminal-orange/70 text-terminal-orange demo-stripe',
    title: 'Synthetic demonstration value — not a reported company result.',
  },
};

export default function ClassificationBadge({
  classification,
  small = false,
}: {
  classification: DataClassification;
  small?: boolean;
}) {
  const s = STYLES[classification];
  return (
    <span
      title={s.title}
      className={`inline-block border px-1 num uppercase tracking-wider ${
        small ? 'text-[9px] py-0' : 'text-[9px] py-0.5'
      } ${s.className}`}
    >
      {s.label}
    </span>
  );
}

export function classificationOf(
  classification: DataClassification | undefined,
): { label: string; className: string } {
  if (!classification) return { label: '—', className: 'text-terminal-dim' };
  const s = STYLES[classification];
  return { label: s.label, className: s.className };
}
