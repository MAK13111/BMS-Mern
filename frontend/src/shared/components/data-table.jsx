import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  SearchX,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cn, pluralize } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Skeleton } from '@/shared/ui/skeleton';
import { EmptyState } from './empty-state';
import { SearchBox } from './search-box';

const ALIGN = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

/** Reusable data table with local search, filters, sorting, pagination and row actions. */
export function DataTable({
  data = [],
  columns = [],
  rowKey = (row, idx) => row._id || row.id || String(idx),
  getSearchText,
  searchPlaceholder = 'Search…',
  searchable = false,
  filters = [],
  rowActions,
  actionsHeader = 'Actions',
  pageSize = 8,
  pagination = true,
  initialSort = null,
  emptyState,
  filteredEmptyState,
  rowClassName,
  toolbarEnd,
  loading = false,
  loadingRows = 4,
  compact = false,
  onRowClick,
  resetKey,
  className,
  caption,
  itemLabel = 'items',
}) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [filterValues, setFilterValues] = useState(() =>
    Object.fromEntries(filters.map((filter) => [filter.id, filter.options[0]?.value ?? 'all']))
  );

  useEffect(() => {
    setPage(1);
  }, [search, filterValues, resetKey]);

  const hasToolbar = searchable || filters.length > 0 || Boolean(toolbarEnd);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return data.filter((row) => {
      if (needle && getSearchText) {
        if (!getSearchText(row).toLowerCase().includes(needle)) return false;
      }
      for (const filter of filters) {
        const value = filterValues[filter.id] ?? 'all';
        if (value !== 'all' && !filter.predicate(row, value)) return false;
      }
      return true;
    });
  }, [data, filters, filterValues, getSearchText, search]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const column = columns.find((item) => (item.id || item.key) === sort.id);
    if (!column?.sortValue) return filtered;
    const getValue = column.sortValue;
    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const aValue = getValue(a);
      const bValue = getValue(b);
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return (aValue - bValue) * direction;
      }
      return String(aValue).localeCompare(String(bValue), 'en-IN', { numeric: true }) * direction;
    });
  }, [columns, filtered, sort]);

  const totalPages = pagination ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const visibleRows = pagination
    ? sorted.slice((safePage - 1) * pageSize, safePage * pageSize)
    : sorted;
  const firstRow = sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const lastRow = Math.min(safePage * pageSize, sorted.length);

  function toggleSort(column) {
    const colId = column.id || column.key;
    if (!column.sortValue) return;
    setSort((current) => {
      if (!current || current.id !== colId) return { id: colId, direction: 'asc' };
      if (current.direction === 'asc') return { id: colId, direction: 'desc' };
      return null;
    });
  }

  function clearFilters() {
    setSearch('');
    setFilterValues(
      Object.fromEntries(filters.map((filter) => [filter.id, filter.options[0]?.value ?? 'all']))
    );
  }

  const hasActiveFilters =
    search.trim().length > 0 ||
    filters.some((filter) => (filterValues[filter.id] ?? 'all') !== 'all');

  const cellPadding = compact ? 'px-4 py-2.5' : 'px-4 py-3.5';

  return (
    <div className={cn('w-full min-w-0', className)}>
      {hasToolbar ? (
        <div
          className={cn(
            'flex flex-col gap-2.5 border-b border-line sm:flex-row sm:items-center sm:justify-between',
            compact ? 'px-4 py-3' : 'px-4 py-3.5 sm:px-5'
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            {searchable ? (
              <SearchBox
                value={search}
                onChange={setSearch}
                placeholder={searchPlaceholder}
                size="sm"
                wrapperClassName="sm:max-w-[250px]"
                aria-label={searchPlaceholder}
              />
            ) : null}
            {filters.map((filter) => (
              <Select
                key={filter.id}
                value={filterValues[filter.id] ?? 'all'}
                onValueChange={(value) =>
                  setFilterValues((current) => ({ ...current, [filter.id]: value }))
                }
              >
                <SelectTrigger
                  size="sm"
                  className="w-full sm:w-[142px]"
                  aria-label={`Filter by ${filter.label}`}
                >
                  <SelectValue placeholder={filter.label} />
                </SelectTrigger>
                <SelectContent>
                  {filter.options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ))}
          </div>
          {toolbarEnd ? <div className="flex shrink-0 items-center gap-2">{toolbarEnd}</div> : null}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-1 px-4 py-3" aria-busy="true" aria-label="Loading table data">
          {Array.from({ length: loadingRows }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 py-3">
              <Skeleton className="size-9 shrink-0 rounded-[10px]" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-2/5" />
                <Skeleton className="h-2.5 w-1/4" />
              </div>
              <Skeleton className="hidden h-3 w-20 sm:block" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        hasActiveFilters && data.length > 0 ? (
          filteredEmptyState ?? (
            <EmptyState
              compact
              icon={SearchX}
              title="No matching results"
              description="Try a different search or clear the active filters."
              action={
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          )
        ) : (
          emptyState ?? (
            <EmptyState
              compact
              icon={Inbox}
              title={`No ${itemLabel} yet`}
              description="New records will appear here as soon as they are added."
            />
          )
        )
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left">
              {caption ? <caption className="sr-only">{caption}</caption> : null}
              <thead>
                <tr className="border-b border-line bg-surface-subtle">
                  {columns.map((column) => {
                    const colId = column.id || column.key;
                    const align = column.align ?? 'left';
                    const active = sort?.id === colId;
                    const direction = sort?.direction ?? 'asc';
                    const SortIcon = !active
                      ? ArrowUpDown
                      : direction === 'asc'
                        ? ArrowUp
                        : ArrowDown;
                    return (
                      <th
                        key={colId}
                        scope="col"
                        aria-sort={
                          active ? (direction === 'asc' ? 'ascending' : 'descending') : undefined
                        }
                        className={cn(
                          'whitespace-nowrap text-[10.5px] font-bold uppercase tracking-[0.09em] text-muted',
                          compact ? 'px-4 py-2.5' : 'px-4 py-3',
                          ALIGN[align],
                          column.headerClassName
                        )}
                      >
                        {column.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(column)}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md font-bold uppercase tracking-[0.09em] transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                              align === 'right' && 'flex-row-reverse',
                              active && 'text-ink'
                            )}
                            aria-label={`Sort by ${column.header}${active ? `, currently ${direction}ending` : ''}`}
                          >
                            {column.header}
                            <SortIcon
                              className={cn(
                                'size-3',
                                active ? 'text-brand-600' : 'text-muted'
                              )}
                              strokeWidth={2.4}
                              aria-hidden="true"
                            />
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    );
                  })}
                  {rowActions ? (
                    <th
                      scope="col"
                      className={cn(
                        'whitespace-nowrap text-right text-[10.5px] font-bold uppercase tracking-[0.09em] text-muted',
                        compact ? 'px-4 py-2.5' : 'px-4 py-3'
                      )}
                    >
                      <span className="sr-only">{actionsHeader}</span>
                      <span aria-hidden="true">{actionsHeader}</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => (
                  <tr
                    key={rowKey(row, index)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'border-b border-line/70 transition-colors last:border-b-0 hover:bg-surface-subtle',
                      onRowClick && 'cursor-pointer',
                      rowClassName?.(row)
                    )}
                  >
                    {columns.map((column) => {
                      const colId = column.id || column.key;
                      return (
                        <td
                          key={colId}
                          className={cn(
                            'text-[13px] text-ink-soft',
                            cellPadding,
                            ALIGN[column.align ?? 'left'],
                            column.className
                          )}
                        >
                          {column.cell
                            ? column.cell(row, index)
                            : column.render
                              ? column.render(row, index)
                              : row[colId]}
                        </td>
                      );
                    })}
                    {rowActions ? (
                      <td className={cn(cellPadding, 'text-right')}>
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => event.stopPropagation()}
                        >
                          {rowActions(row)}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination && sorted.length > 0 ? (
            <div
              className={cn(
                'flex flex-col-reverse items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row',
                compact && 'py-2.5'
              )}
            >
              <p className="tnum text-[11.5px] font-medium text-muted">
                Showing <span className="font-bold text-ink-soft">{firstRow}</span>–
                <span className="font-bold text-ink-soft">{lastRow}</span> of{' '}
                <span className="font-bold text-ink-soft">
                  {pluralize(sorted.length, itemLabel.replace(/s$/, '') || 'item', itemLabel)}
                </span>
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="iconSm"
                  onClick={() =>
                    setPage((current) => Math.max(1, Math.min(current, safePage) - 1))
                  }
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }).map((_, index) => {
                    const pageNumber = index + 1;
                    return (
                      <button
                        key={pageNumber}
                        type="button"
                        onClick={() => setPage(pageNumber)}
                        aria-label={`Page ${pageNumber}`}
                        aria-current={safePage === pageNumber ? 'page' : undefined}
                        className={cn(
                          'tnum size-8 rounded-[10px] text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40',
                          safePage === pageNumber
                            ? 'bg-ink text-white dark:bg-brand-600 dark:text-white'
                            : 'text-muted hover:bg-canvas hover:text-ink'
                        )}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="iconSm"
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, Math.min(current, safePage) + 1))
                  }
                  disabled={safePage >= totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
