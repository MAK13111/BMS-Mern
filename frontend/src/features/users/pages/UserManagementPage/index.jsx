import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Plus, Trash2, UserCheck, UserX } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  Modal,
  Select,
  Table,
  useToast,
} from '../../../../shared/index.js';
import usersApi from '../../api/usersApi.js';
import './UserManagementPage.css';

/**
 * Admin-only User Management page (FR-03, FR-23, DESIGN.md 6.11).
 */
function UserManagementPage({ currentUserId = '' }) {
  const { notify } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ username: '', password: '', role: 'User' });
  const [createError, setCreateError] = useState('');
  const [saving, setSaving] = useState(false);

  const [passwordTarget, setPasswordTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await usersApi.list();
      setUsers(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const activeCount = users.filter((u) => u.isActive).length;

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (createForm.username.trim().length < 2) {
      setCreateError('Username must be at least 2 characters.');
      return;
    }
    if (createForm.password.length < 6) {
      setCreateError('Password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      await usersApi.create(createForm);
      notify({ message: `User "${createForm.username.trim()}" created`, variant: 'success' });
      setCreateOpen(false);
      setCreateForm({ username: '', password: '', role: 'User' });
      await loadUsers();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (target) => {
    try {
      await usersApi.update(target.id, { isActive: !target.isActive });
      notify({
        message: `${target.username} ${target.isActive ? 'deactivated' : 'activated'}`,
        variant: 'success',
      });
      await loadUsers();
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!passwordTarget) return;
    if (newPassword.length < 6) {
      notify({ message: 'Password must be at least 6 characters', variant: 'error' });
      return;
    }
    setSaving(true);
    try {
      await usersApi.resetPassword(passwordTarget.id, { password: newPassword });
      notify({ message: `Password reset for ${passwordTarget.username}`, variant: 'success' });
      setPasswordTarget(null);
      setNewPassword('');
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await usersApi.remove(deleteTarget.id);
      notify({ message: `Deleted user "${deleteTarget.username}"`, variant: 'success' });
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'username', header: 'Username' },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <Badge variant={row.role === 'Admin' ? 'Admin' : 'Staff'} showDot={false}>
          {row.role === 'Admin' ? 'Admin' : 'Staff'}
        </Badge>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.isActive ? 'success' : 'neutral'}>
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => {
        const isSelf = row.id === currentUserId;
        const isLastActive = row.isActive && activeCount <= 1;
        const isLastUser = users.length <= 1;
        const disableDeactivate = isSelf || isLastActive;
        const disableDelete = isSelf || isLastUser || isLastActive;

        return (
          <div className="bms-users-actions">
            <Button
              size="sm"
              variant="secondary"
              icon={<KeyRound size={14} />}
              onClick={() => {
                setPasswordTarget(row);
                setNewPassword('');
              }}
            >
              Reset Password
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={disableDeactivate}
              title={
                isSelf
                  ? 'Cannot deactivate currently signed-in account'
                  : isLastActive
                    ? 'Cannot deactivate the last active user'
                    : undefined
              }
              icon={row.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
              onClick={() => handleToggleActive(row)}
            >
              {row.isActive ? 'Deactivate' : 'Activate'}
            </Button>
            <Button
              size="sm"
              variant="danger-outline"
              disabled={disableDelete}
              title={
                isSelf
                  ? 'Cannot delete currently signed-in account'
                  : isLastUser
                    ? 'Cannot delete the last remaining user'
                    : undefined
              }
              icon={<Trash2 size={14} />}
              onClick={() => setDeleteTarget(row)}
            >
              Delete
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="bms-users-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">User Management</h1>
          <p className="bms-page-header__sub">
            Create Staff or Admin accounts, manage active status, and reset passwords.
          </p>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
          Add Staff / Admin
        </Button>
      </div>

      <Table
        columns={columns}
        data={users}
        loading={loading}
        error={error}
        onRetry={loadUsers}
        emptyTitle="No user accounts found"
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Staff / Admin"
        size="sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="create-user-form" variant="primary" loading={saving}>
              Create User
            </Button>
          </>
        }
      >
        <form id="create-user-form" className="bms-form-stack" onSubmit={handleCreate}>
          <Input
            label="Username"
            required
            value={createForm.username}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, username: e.target.value }))}
          />
          <Select
            label="Role"
            required
            value={createForm.role}
            onChange={(role) => setCreateForm((prev) => ({ ...prev, role }))}
            options={[
              { value: 'User', label: 'Staff (User)' },
              { value: 'Admin', label: 'Shop Owner (Admin)' },
            ]}
          />
          <Input
            label="Password"
            type="password"
            required
            hint="Minimum 6 characters"
            value={createForm.password}
            onChange={(e) => setCreateForm((prev) => ({ ...prev, password: e.target.value }))}
            error={createError}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(passwordTarget)}
        onClose={() => setPasswordTarget(null)}
        title={`Reset Password — ${passwordTarget?.username || ''}`}
        size="sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPasswordTarget(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="reset-password-form" variant="primary" loading={saving}>
              Save Password
            </Button>
          </>
        }
      >
        <form id="reset-password-form" className="bms-form-stack" onSubmit={handleResetPassword}>
          <Input
            label="New Password"
            type="password"
            required
            hint="Minimum 6 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete user "${deleteTarget?.username || ''}"?`}
        message="This account will be permanently removed and can no longer sign in."
        confirmLabel="Delete User"
        loading={saving}
      />
    </div>
  );
}

export default UserManagementPage;
