import { useEffect, useState } from 'react';
import { InfoDot } from './Tooltip';

interface AssumptionInputProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  definition: string;
  /** Suffix shown inside the input: '%', 'x', 'm', 'USD'. */
  unit?: '%' | 'x' | 'm' | 'USD' | '';
  /** When true, value is stored as a decimal but displayed as a percentage. */
  percent?: boolean;
  step?: number;
  min?: number;
  max?: number;
}

/**
 * Editable assumption control. Accepts percentages as plain numbers (e.g. 4.5
 * for 4.5%), validates ranges and surfaces invalid input instead of writing
 * NaN into the model.
 */
export default function AssumptionInput({
  label,
  value,
  onChange,
  definition,
  unit = '',
  percent = false,
  step = 0.1,
  min = -100,
  max = 10_000,
}: AssumptionInputProps) {
  const displayValue = percent ? +(value * 100).toFixed(4) : value;
  const [text, setText] = useState(String(displayValue));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText(String(percent ? +(value * 100).toFixed(4) : value));
    setInvalid(false);
  }, [value, percent]);

  const commit = (raw: string) => {
    setText(raw);
    const n = Number(raw.replace(/[%,$\s]/g, ''));
    if (!Number.isFinite(n)) {
      setInvalid(true);
      return;
    }
    if (n < min || n > max) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(percent ? n / 100 : n);
  };

  return (
    <label className="flex items-center justify-between gap-2 py-1.5 border-b border-terminal-border/60 last:border-0">
      <span className="flex items-center min-w-0">
        <span className="text-[11px] text-terminal-muted truncate">{label}</span>
        <InfoDot content={definition} />
      </span>
      <span className="flex items-center shrink-0">
        <input
          className={`input w-24 text-right ${invalid ? 'border-terminal-neg text-terminal-neg' : ''}`}
          value={text}
          onChange={(e) => commit(e.target.value)}
          inputMode="decimal"
          aria-label={label}
          title={invalid ? 'Value out of range or not a number' : definition}
        />
        <span className="num text-[10px] text-terminal-dim w-6 ml-1">
          {unit === '%' ? '%' : unit === 'x' ? 'x' : unit}
        </span>
      </span>
    </label>
  );
}
