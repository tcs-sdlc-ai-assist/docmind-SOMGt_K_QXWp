'use client';

import { useState, useMemo, useCallback, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SearchBar } from '@/components/ui/SearchBar';
import { Button } from '@/components/ui/Button';

type SortDirection = 'ascending' | 'descending' | 'none';

interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  emptyMessage?: string;
  searchable?: boolean;
  pagination?: { pageSize: number };
  error?: string;
  onRetry?: () => void;
  className?: string;
}

function getNestedValue(obj: unknown, key: string): unknown {
  const keys = key.split('.');
  let current: unknown = obj;
  for (const k of keys) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[k];
  }
  return current;
}

export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  loading = false,
  emptyMessage = 'No data available.',
  searchable = false,
  pagination,
  error,
  onRetry,
  className,
}: DataTableProps<T>): JSX.Element {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>('none');
  const [currentPage, setCurrentPage] = useState(1);

  const handleSort = useCallback(
    (key: string) => {
      if (sortKey === key) {
        if (sortDir === 'ascending') {
          setSortDir('descending');
        } else if (sortDir === 'descending') {
          setSortKey(null);
          setSortDir('none');
        } else {
          setSortDir('ascending');
        }
      } else {
        setSortKey(key);
        setSortDir('ascending');
      }
      setCurrentPage(1);
    },
    [sortKey, sortDir]
  );

  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return data;
    const q = searchQuery.toLowerCase();
    return data.filter((row) =>
      columns.some((col) => {
        const val = getNestedValue(row, col.key);
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      })
    );
  }, [data, searchQuery, columns]);

  const sortedData = useMemo(() => {
    if (!sortKey || sortDir === 'none') return filteredData;
    return [...filteredData].sort((a, b) => {
      const aVal = getNestedValue(a, sortKey);
      const bVal = getNestedValue(b, sortKey);
      const aStr = aVal !== null && aVal !== undefined ? String(aVal) : '';
      const bStr = bVal !== null && bVal !== undefined ? String(bVal) : '';
      const cmp = aStr.localeCompare(bStr, undefined, { numeric: true, sensitivity: 'base' });
      return sortDir === 'ascending' ? cmp : -cmp;
    });
  }, [filteredData, sortKey, sortDir]);

  const pageSize = pagination?.pageSize ?? sortedData.length;
  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, sortedData.length);
  const pageData = pagination ? sortedData.slice(startIndex, endIndex) : sortedData;

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const getSortAriaSort = (key: string): 'ascending' | 'descending' | 'none' => {
    if (sortKey === key) return sortDir;
    return 'none';
  };

  if (error) {
    return (
      <div className={cn('flex flex-col items-center justify-center py-12 text-center', className)}>
        <svg
          className="mx-auto mb-4 h-12 w-12 text-error-500"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
          />
        </svg>
        <h3 className="text-lg font-semibold text-gray-900">Something went wrong</h3>
        <p className="mt-1 text-sm text-gray-500">{error}</p>
        {onRetry && (
          <div className="mt-4">
            <Button variant="primary" onClick={onRetry}>
              Retry
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      {searchable && (
        <div className="mb-4">
          <SearchBar
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Search table…"
          />
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={col.sortable ? getSortAriaSort(col.key) : undefined}
                  className={cn(
                    'px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500',
                    col.sortable && 'cursor-pointer select-none hover:text-gray-700'
                  )}
                  onClick={col.sortable ? () => handleSort(col.key) : undefined}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {col.sortable && (
                      <span className="inline-flex flex-col" aria-hidden="true">
                        <svg
                          className={cn(
                            'h-3 w-3 -mb-0.5',
                            sortKey === col.key && sortDir === 'ascending'
                              ? 'text-primary-600'
                              : 'text-gray-300'
                          )}
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                        </svg>
                        <svg
                          className={cn(
                            'h-3 w-3 -mt-0.5',
                            sortKey === col.key && sortDir === 'descending'
                              ? 'text-primary-600'
                              : 'text-gray-300'
                          )}
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </span>
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading &&
              Array.from({ length: pagination?.pageSize ?? 5 }).map((_, i) => (
                <tr key={`skeleton-${i}`}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <div className="h-4 animate-pulse rounded bg-gray-200" />
                    </td>
                  ))}
                </tr>
              ))}

            {!loading &&
              pageData.map((row, rowIndex) => (
                <tr
                  key={(row as Record<string, unknown>).id ? String((row as Record<string, unknown>).id) : rowIndex}
                  className="transition-colors hover:bg-gray-50"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                      {col.render
                        ? col.render(row)
                        : String(getNestedValue(row, col.key) ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>

        {!loading && data.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <svg
              className="mx-auto mb-3 h-10 w-10 text-gray-300"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m6 4.125l2.25 2.25m0 0l2.25 2.25M12 11.625l2.25-2.25M12 11.625l-2.25 2.25M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"
              />
            </svg>
            <p className="text-sm text-gray-500">{emptyMessage}</p>
          </div>
        )}

        {!loading && data.length > 0 && filteredData.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <svg
              className="mx-auto mb-3 h-10 w-10 text-gray-300"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
            <p className="text-sm text-gray-500">No results match your search.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="mt-2 text-sm font-medium text-primary-600 hover:text-primary-700 focus:outline-none focus:underline"
            >
              Clear search
            </button>
          </div>
        )}
      </div>

      {pagination && !loading && sortedData.length > 0 && (
        <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
          <span>
            Showing {startIndex + 1}-{endIndex} of {sortedData.length}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-sm font-medium">
              Page {safePage} of {totalPages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
