import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Input, Modal, Table, useToast } from '../../../../shared/index.js';
import partiesApi from '../../api/partiesApi.js';
import '../PartiesPage/PartiesPage.css';

/**
 * Product Departments directory (FR-17, FR-25, DESIGN.md 6.7).
 */
function DepartmentsPage({ isAdmin = false }) {
  const { notify } = useToast();
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await partiesApi.listDepartments(search.trim());
      setDepartments(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadDepartments, 200);
    return () => clearTimeout(timer);
  }, [loadDepartments]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setName(dept.name);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Department name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await partiesApi.updateDepartment(editing.id, { name });
        notify({ message: `Renamed Department to "${name.trim()}"`, variant: 'success' });
      } else {
        await partiesApi.createDepartment({ name });
        notify({ message: `Added Department "${name.trim()}"`, variant: 'success' });
      }
      setModalOpen(false);
      await loadDepartments();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await partiesApi.deleteDepartment(deleteTarget.id);
      notify({ message: `Deleted Department "${deleteTarget.name}"`, variant: 'success' });
      setDeleteTarget(null);
      await loadDepartments();
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'name', header: 'Department Name' },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div style={{ display: 'inline-flex', gap: 'var(--space-2)' }}>
          <Button
            size="sm"
            variant="secondary"
            icon={<Pencil size={14} />}
            onClick={() => openEdit(row)}
          >
            Rename
          </Button>
          {isAdmin ? (
            <Button
              size="sm"
              variant="danger-outline"
              icon={<Trash2 size={14} />}
              onClick={() => setDeleteTarget(row)}
            >
              Delete
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="bms-parties-page">
      <div className="bms-page-header">
        <div>
          <h1 className="bms-page-header__title">Departments</h1>
          <p className="bms-page-header__sub">
            Organize purchased items into unique product categories.
          </p>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={openCreate}>
          Add Department
        </Button>
      </div>

      <div className="bms-parties-toolbar">
        <div className="bms-parties-search">
          <Input
            label="Search Departments"
            placeholder="Search department name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Table
        columns={columns}
        data={departments}
        loading={loading}
        error={error}
        onRetry={loadDepartments}
        emptyTitle="No departments yet"
        emptyDescription="Add a product department to categorize inventory."
        emptyActionLabel="Add Department"
        onEmptyAction={openCreate}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Rename Department — ${editing.name}` : 'Add Department'}
        size="sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="dept-form" variant="primary" loading={saving}>
              {editing ? 'Save Name' : 'Create Department'}
            </Button>
          </>
        }
      >
        <form id="dept-form" className="bms-form-stack" onSubmit={handleSave}>
          <Input
            label="Department Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={formError}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete Department "${deleteTarget?.name || ''}"?`}
        message="Departments referenced by existing items or bills cannot be deleted."
        confirmLabel="Delete Department"
        loading={saving}
      />
    </div>
  );
}

export default DepartmentsPage;
