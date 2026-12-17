import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Input, Modal, Table, useToast } from '../../../../shared/index.js';
import partiesApi from '../../api/partiesApi.js';
import './PartiesPage.css';

const EMPTY_FORM = { name: '', phone: '', address: '', gstNumber: '' };

/**
 * Supplier Parties directory with safe editing (FR-17, FR-25, DESIGN.md 6.7).
 */
function PartiesPage({ isAdmin = false }) {
  const { notify } = useToast();
  const [parties, setParties] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadParties = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await partiesApi.listParties(search.trim());
      setParties(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadParties, 200);
    return () => clearTimeout(timer);
  }, [loadParties]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (party) => {
    setEditing(party);
    setForm({
      name: party.name,
      phone: party.phone || '',
      address: party.address || '',
      gstNumber: party.gstNumber || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Party name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await partiesApi.updateParty(editing.id, form);
        notify({ message: `Updated Party "${form.name.trim()}"`, variant: 'success' });
      } else {
        await partiesApi.createParty(form);
        notify({ message: `Added Party "${form.name.trim()}"`, variant: 'success' });
      }
      setModalOpen(false);
      await loadParties();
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
      await partiesApi.deleteParty(deleteTarget.id);
      notify({ message: `Deleted Party "${deleteTarget.name}"`, variant: 'success' });
      setDeleteTarget(null);
      await loadParties();
    } catch (err) {
      notify({ message: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'name', header: 'Party Name' },
    {
      key: 'phone',
      header: 'Phone',
      numeric: true,
      render: (row) => <span className="tabular-nums">{row.phone || '—'}</span>,
    },
    { key: 'address', header: 'Address', render: (row) => row.address || '—' },
    {
      key: 'gstNumber',
      header: 'GST #',
      render: (row) => <span className="mono-text">{row.gstNumber || '—'}</span>,
    },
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
            Edit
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
          <h1 className="bms-page-header__title">Parties (Suppliers)</h1>
          <p className="bms-page-header__sub">
            Manage supplier contact and GST details without altering historical purchase bills.
          </p>
        </div>
        <Button variant="primary" icon={<Plus size={16} />} onClick={openCreate}>
          Add Party
        </Button>
      </div>

      <div className="bms-parties-toolbar">
        <div className="bms-parties-search">
          <Input
            label="Search Parties"
            placeholder="Search by name, phone, or GST..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Table
        columns={columns}
        data={parties}
        loading={loading}
        error={error}
        onRetry={loadParties}
        emptyTitle="No supplier parties yet"
        emptyDescription="Add a supplier party to start recording purchases."
        emptyActionLabel="Add Party"
        onEmptyAction={openCreate}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Party — ${editing.name}` : 'Add Party'}
        size="sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="party-form" variant="primary" loading={saving}>
              {editing ? 'Save Changes' : 'Create Party'}
            </Button>
          </>
        }
      >
        <form id="party-form" className="bms-form-stack" onSubmit={handleSave}>
          <Input
            label="Party Name"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            error={formError}
          />
          <Input
            label="Contact Number"
            numeric
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <Input
            label="Address"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
          />
          <Input
            label="GST Number"
            value={form.gstNumber}
            onChange={(e) => setForm((p) => ({ ...p, gstNumber: e.target.value }))}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete Party "${deleteTarget?.name || ''}"?`}
        message="Parties referenced by existing purchase bills cannot be deleted."
        confirmLabel="Delete Party"
        loading={saving}
      />
    </div>
  );
}

export default PartiesPage;
