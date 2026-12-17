import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, EmptyState, Input, Skeleton, useToast } from '../../../../shared/index.js';
import usersApi from '../../api/usersApi.js';
import './StaffPermissionsPage.css';

const PERMISSION_ITEMS = [
  {
    key: 'canViewCostPrice',
    label: 'View Purchase Cost Prices',
    description: 'Allows toggling cost-price visibility on POS New Sale and Stock Valuation.',
  },
  {
    key: 'canEditSaleBills',
    label: 'Edit Existing Sale Bills',
    description: 'Allows updating bill date, customer info, discounts, and line prices (FR-12).',
  },
  {
    key: 'canRecordBorrowPayments',
    label: 'Record Borrow Payments',
    description: 'Allows recording credit payables and receivables settlements (FR-15).',
  },
  {
    key: 'canManageVouchers',
    label: 'Create & Edit Accounting Vouchers',
    description: 'Allows creating and editing Payment, Receipt, Contra, and Journal vouchers (FR-20).',
  },
  {
    key: 'canViewProfitReport',
    label: 'View Profit Report',
    description: 'Allows accessing profit KPIs and Profit Report (FR-19).',
  },
  {
    key: 'canViewBalanceSheet',
    label: 'View Balance Sheet & P&L',
    description: 'Allows viewing owner financial statements (FR-20).',
  },
  {
    key: 'canExportReports',
    label: 'Export Reports & Statements',
    description: 'Allows exporting permitted reports and accounting statements (FR-27).',
  },
];

/**
 * Admin-only granular per-Staff permissions configuration (FR-29, DESIGN.md 6.11).
 */
function StaffPermissionsPage() {
  const { notify } = useToast();
  const [staffUsers, setStaffUsers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await usersApi.list();
      const staff = (res.data || []).filter((u) => u.role === 'User');
      setStaffUsers(staff);
      if (staff.length > 0) {
        const first = staff[0];
        setSelectedId(first.id);
        setDraft({ ...first.permissions });
      }
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleSelectStaff = (user) => {
    setSelectedId(user.id);
    setDraft({ ...user.permissions });
  };

  const handleSave = async () => {
    if (!selectedId || !draft) return;
    setSaving(true);
    try {
      const res = await usersApi.updatePermissions(selectedId, draft);
      setStaffUsers((prev) => prev.map((u) => (u.id === selectedId ? res.data : u)));
      notify({ message: 'Staff permissions updated', variant: 'success' });
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const selectedStaff = staffUsers.find((u) => u.id === selectedId);

  return (
    <div className="bms-users-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Staff Permissions</h1>
          <p className="bms-page-header__sub">
            Configure module visibility and discount limits for individual Staff accounts.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bms-perms-card">
          <Skeleton count={5} height="20px" />
        </div>
      ) : staffUsers.length === 0 ? (
        <div className="bms-perms-card">
          <EmptyState
            title="No Staff accounts yet"
            description="Create a Staff (User) account under User Management to configure granular permissions."
          />
        </div>
      ) : (
        <div className="bms-perms-layout">
          <div className="bms-perms-card">
            <div className="bms-perms-list">
              {staffUsers.map((staff) => (
                <button
                  key={staff.id}
                  type="button"
                  className={[
                    'bms-perms-user-btn',
                    staff.id === selectedId ? 'bms-perms-user-btn--active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => handleSelectStaff(staff)}
                >
                  <span>{staff.username}</span>
                  <Badge variant={staff.isActive ? 'success' : 'neutral'} showDot={false}>
                    {staff.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </button>
              ))}
            </div>
          </div>

          <div className="bms-perms-card">
            {selectedStaff && draft ? (
              <div className="bms-perms-matrix">
                {PERMISSION_ITEMS.map((item) => (
                  <label key={item.key} className="bms-perms-row">
                    <div>
                      <div className="bms-perms-row__title">{item.label}</div>
                      <div className="bms-perms-row__desc">{item.description}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(draft[item.key])}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                    />
                  </label>
                ))}

                <div className="bms-perms-row">
                  <div>
                    <div className="bms-perms-row__title">Max Discount Limit (%)</div>
                    <div className="bms-perms-row__desc">
                      Maximum bill-level discount percentage this Staff user may apply.
                    </div>
                  </div>
                  <div style={{ width: '120px' }}>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      numeric
                      suffix="%"
                      aria-label="Max Discount Limit (%)"
                      value={draft.maxDiscountPct ?? 10}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          maxDiscountPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        }))
                      }
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button variant="primary" onClick={handleSave} loading={saving}>
                    Save Permissions
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffPermissionsPage;
