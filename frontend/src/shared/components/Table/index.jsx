import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '../Button/index.jsx';
import EmptyState from '../EmptyState/index.jsx';
import Skeleton from '../Skeleton/index.jsx';
import './Table.css';

/**
 * Reusable Data Table with sticky header, sorting, loading skeletons, empty/error states,
 * dense row mode, and pagination bar.
 */
function Table({
  columns = [],
  data = [],
  rowKey = 'id',
  dense = false,
  loading = false,
  error = '',
  onRetry = null,
  emptyTitle = 'No data available',
  emptyDescription = '',
  emptyActionLabel = '',
  onEmptyAction = null,
  sortBy = '',
  sortDir = 'asc',
  onSort = null,
  pagination = null,
  skeletonRows = 6,
  className = '',
}) {
  const resolveKey = (row, idx) =>
    typeof rowKey === 'function' ? rowKey(row, idx) : (row?.[rowKey] ?? idx);

  const renderSortIcon = (colKey) => {
    if (sortBy !== colKey) return <ArrowUpDown size={13} aria-hidden="true" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={13} aria-hidden="true" />
    ) : (
      <ArrowDown size={13} aria-hidden="true" />
    );
  };

  return (
    <div className={['bms-table-shell', className].filter(Boolean).join(' ')}>
      {error ? (
        <div className="bms-table-error" role="alert">
          <span>{error}</span>
          {onRetry ? (
            <Button size="sm" variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="bms-table-scroll">
        <table className={['bms-table', dense ? 'bms-table--dense' : ''].filter(Boolean).join(' ')}>
          <thead>
            <tr>
              {columns.map((col) => {
                const isSorted = sortBy === col.key;
                const ariaSort = col.sortable
                  ? isSorted
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined;

                return (
                  <th
                    key={col.key}
                    aria-sort={ariaSort}
                    className={col.align === 'right' ? 'bms-table__cell--right' : ''}
                    style={{ width: col.width }}
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        className="bms-table__sort-btn"
                        onClick={() => onSort(col.key)}
                      >
                        <span>{col.header}</span>
                        {renderSortIcon(col.key)}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`}>
                  {columns.map((col) => (
                    <td key={col.key}>
                      <Skeleton height="14px" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={Math.max(columns.length, 1)}>
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    actionLabel={emptyActionLabel}
                    onAction={onEmptyAction}
                  />
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr key={resolveKey(row, idx)}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={[
                        col.align === 'right' ? 'bms-table__cell--right' : '',
                        col.numeric ? 'tabular-nums' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {col.render ? col.render(row, idx) : row?.[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination ? (
        <div className="bms-table__footer">
          <div className="bms-table__pager">
            <span>Rows per page:</span>
            <select
              aria-label="Rows per page"
              className="bms-table__page-size"
              value={pagination.pageSize}
              onChange={(e) => pagination.onPageSizeChange?.(Number(e.target.value))}
            >
              {(pagination.pageSizeOptions || [10, 25, 50, 100]).map((sizeOpt) => (
                <option key={sizeOpt} value={sizeOpt}>
                  {sizeOpt}
                </option>
              ))}
            </select>
          </div>

          <div className="bms-table__pager tabular-nums">
            <span>
              Page {pagination.page} of {Math.max(1, Math.ceil(pagination.total / pagination.pageSize))} (
              {pagination.total} total)
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange?.(pagination.page - 1)}
              aria-label="Previous page"
              icon={<ChevronLeft size={14} />}
            >
              Prev
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={pagination.page * pagination.pageSize >= pagination.total}
              onClick={() => pagination.onPageChange?.(pagination.page + 1)}
              aria-label="Next page"
              icon={<ChevronRight size={14} />}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default Table;
