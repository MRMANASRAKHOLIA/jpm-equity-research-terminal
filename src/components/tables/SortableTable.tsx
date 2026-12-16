import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export interface Column<T> {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  width?: string;
  /** Raw value used for sorting (defaults to rendered text). */
  value?: (row: T) => number | string | null | undefined;
  render?: (row: T) => ReactNode;
  tooltip?: (row: T) => string | undefined;
}

interface SortableTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  selectedKey?: string;
  dense?: boolean;
  footer?: ReactNode;
}

export default function SortableTable<T>({
  columns,
  rows,
  rowKey,
  defaultSort,
  emptyMessage = 'No data available.',
  onRowClick,
  selectedKey,
  dense = false,
  footer,
}: SortableTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(
    defaultSort ? { ...defaultSort } : null,
  );

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const getVal = col.value ?? ((r: T) => col.render?.(r) as number | string | null | undefined);
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, sort, columns]);

  const toggle = (key: string) => {
    setSort((s) => {
      if (s?.key !== key) return { key, dir: 'desc' };
      return { key, dir: s.dir === 'desc' ? 'asc' : 'desc' };
    });
  };

  return (
    <div className="overflow-auto max-h-[520px] border border-terminal-border">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className={`th ${c.align === 'left' ? 'text-left' : c.align === 'center' ? 'text-center' : 'text-right'} ${
                  c.sortable !== false ? 'cursor-pointer select-none hover:text-terminal-orange' : ''
                }`}
                style={{ width: c.width }}
                onClick={() => c.sortable !== false && toggle(c.key)}
                title={c.sortable !== false ? 'Click to sort' : undefined}
              >
                <span className="inline-flex items-center gap-1">
                  {c.label}
                  {c.sortable !== false &&
                    (sort?.key === c.key ? (
                      sort.dir === 'asc' ? (
                        <ArrowUp size={10} className="text-terminal-orange" />
                      ) : (
                        <ArrowDown size={10} className="text-terminal-orange" />
                      )
                    ) : (
                      <ArrowUpDown size={10} className="opacity-40" />
                    ))}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center text-[12px] text-terminal-dim">
                {emptyMessage}
              </td>
            </tr>
          )}
          {sorted.map((row) => {
            const key = rowKey(row);
            return (
              <tr
                key={key}
                onClick={() => onRowClick?.(row)}
                className={`${onRowClick ? 'cursor-pointer' : ''} ${
                  selectedKey === key ? 'bg-terminal-hover' : ''
                } hover:bg-terminal-hover`}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`td ${c.align === 'left' ? 'td-left' : ''} ${dense ? 'py-1' : ''}`}
                    title={c.tooltip?.(row)}
                  >
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '—')}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {footer && <tfoot>{footer}</tfoot>}
      </table>
    </div>
  );
}
