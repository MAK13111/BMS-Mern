import { useCallback, useEffect, useState } from 'react';
import { Badge, DateRangePicker, Input, Select, Table } from '../../../../shared/index.js';
import auditApi from '../../api/auditApi.js';
import './AuditLogPage.css';

const ACTION_OPTIONS = [
  { value: '', label: 'All Action Categories' },
  { value: 'USER_INITIAL_SETUP', label: 'Initial Admin Setup' },
  { value: 'AUTH_LOGIN', label: 'Sign In' },
  { value: 'AUTH_LOGOUT', label: 'Sign Out' },
  { value: 'USER_CREATE', label: 'User Created' },
  { value: 'USER_UPDATE', label: 'User Updated' },
  { value: 'USER_ROLE_CHANGE', label: 'User Role Changed' },
  { value: 'USER_PASSWORD_RESET', label: 'Password Reset' },
  { value: 'USER_PERMISSIONS_UPDATE', label: 'Permissions Updated' },
  { value: 'USER_DELETE', label: 'User Deleted' },
];

function formatAuditTimestamp(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function resolveDateRange({ preset, startDate, endDate }) {
  const now = new Date();
  const toIsoDay = (d) => d.toISOString().slice(0, 10);

  if (preset === 'today') {
    const today = toIsoDay(now);
    return { startDate: today, endDate: today };
  }
  if (preset === 'yesterday') {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    const day = toIsoDay(d);
    return { startDate: day, endDate: day };
  }
  if (preset === 'this_week') {
    const start = new Date(now);
    start.setDate(start.getDate() - start.getDay());
    return { startDate: toIsoDay(start), endDate: toIsoDay(now) };
  }
  if (preset === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startDate: toIsoDay(start), endDate: toIsoDay(now) };
  }
  if (preset === 'custom') {
    return { startDate, endDate };
  }
  return { startDate: '', endDate: '' };
}

/**
 * Admin-only Audit Log viewer (FR-28, FR-23, DESIGN.md 6.11).
 */
function AuditLogPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState('');
  const [actionCategory, setActionCategory] = useState('');
  const [period, setPeriod] = useState({ preset: 'all_time', startDate: '', endDate: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const range = resolveDateRange(period);
      const res = await auditApi.list({
        search: search.trim(),
        actionCategory,
        startDate: range.startDate,
        endDate: range.endDate,
        page,
        limit,
      });
      setItems(res.data?.items || []);
      setTotal(res.data?.pagination?.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, actionCategory, period, page, limit]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 200);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  const columns = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      numeric: true,
      render: (row) => <span className="tabular-nums">{formatAuditTimestamp(row.createdAt)}</span>,
    },
    { key: 'actorUsername', header: 'Acting User' },
    {
      key: 'actionCategory',
      header: 'Action Category',
      render: (row) => (
        <Badge variant="primary" showDot={false}>
          {row.actionCategory}
        </Badge>
      ),
    },
    {
      key: 'targetId',
      header: 'Target ID',
      render: (row) => <span className="mono-text">{row.targetId || '—'}</span>,
    },
    { key: 'summary', header: 'Change Summary' },
  ];

  return (
    <div className="bms-audit-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Audit Log</h1>
          <p className="bms-page-header__sub">
            Immutable trail of sensitive and administrative store events.
          </p>
        </div>
      </div>

      <div className="bms-audit-filters">
        <Input
          label="Search"
          placeholder="Search summary, user, or target ID..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          label="Action Category"
          value={actionCategory}
          options={ACTION_OPTIONS}
          onChange={(val) => {
            setActionCategory(val);
            setPage(1);
          }}
        />
        <DateRangePicker
          value={period}
          onChange={(nextPeriod) => {
            setPeriod(nextPeriod);
            setPage(1);
          }}
        />
      </div>

      <Table
        columns={columns}
        data={items}
        dense
        loading={loading}
        error={error}
        onRetry={loadLogs}
        emptyTitle="No audit events match your filters"
        pagination={{
          page,
          pageSize: limit,
          total,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setLimit(nextSize);
            setPage(1);
          },
        }}
      />
    </div>
  );
}

export default AuditLogPage;
