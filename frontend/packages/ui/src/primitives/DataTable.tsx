import type { ReactNode } from 'react';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  /** When set, header exposes aria-sort (ascending/descending/none). */
  sortDirection?: 'ascending' | 'descending' | 'none';
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  caption?: string;
  /** Skeleton rows while loading (never a blank table). */
  loading?: boolean;
  loadingRows?: number;
  emptyTitle?: string;
  emptyAction?: ReactNode;
}

/** Zoho-discipline data table (DESIGN.md §4B): sticky header, hover rows, empty state. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  loading = false,
  loadingRows = 4,
  emptyTitle = 'कोई डेटा नहीं मिला',
  emptyAction,
}: DataTableProps<T>) {
  return (
    <div className="ns-table-wrap">
      <table className="ns-table">
        {caption ? <caption className="ns-field-hint" style={{ textAlign: 'left', padding: '10px 14px 0' }}>{caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={col.align === 'right' ? 'ns-num' : undefined}
                aria-sort={col.sortDirection}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: loadingRows }).map((_, i) => (
              <tr key={`skeleton-${i}`} aria-hidden="true">
                {columns.map((col) => (
                  <td key={col.key}>
                    <span style={{ display: 'block', height: 14, borderRadius: 6, background: 'var(--chip-bg)' }} />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td className="ns-table-empty" colSpan={columns.length}>
                <p style={{ margin: '0 0 12px' }}>{emptyTitle}</p>
                {emptyAction}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((col) => (
                  <td key={col.key} className={col.align === 'right' ? 'ns-num' : undefined}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
