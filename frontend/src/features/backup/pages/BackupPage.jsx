import { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Download, Plus, RotateCcw } from 'lucide-react';
import { ConfirmDialog } from '@/shared/components/confirm-dialog';
import { DataTable } from '@/shared/components/data-table';
import { PageHeader } from '@/shared/components/page-header';
import { StatusChip } from '@/shared/components/status-chip';
import { formatDate } from '@/shared/lib/utils';
import { useToast } from '@/shared/toast/ToastProvider.jsx';
import { Button } from '@/shared/ui/button';
import backupApi from '../api/backupApi.js';

export function BackupPage() {
  const { toast } = useToast();
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [restoring, setRestoring] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await backupApi.list();
      setBackups(res.data || []);
    } catch (err) {
      toast({ title: err.message || 'Failed to load backups', variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function createBackup() {
    setCreating(true);
    try {
      const res = await backupApi.create();
      toast({ title: `Saved backup ${res.data?.fileName}`, variant: 'success' });
      await load();
    } catch (err) {
      toast({ title: err.message || 'Could not create backup', variant: 'error' });
    } finally {
      setCreating(false);
    }
  }

  async function handleDownload(row) {
    try {
      const res = await backupApi.download(row.id);
      const blob = new Blob([res.data?.content || '{}'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.data?.fileName || row.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: err.message || 'Could not download backup', variant: 'error' });
    }
  }

  async function handleRestore() {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      const res = await backupApi.restore(restoreTarget.id);
      toast({
        title: `Restored ${restoreTarget.fileName}`,
        description: `Pre-restore safety backup created: ${res.data?.safetySnapshot?.fileName}`,
        variant: 'success',
      });
      setRestoreTarget(null);
      await load();
    } catch (err) {
      toast({ title: err.message || 'Restore failed', variant: 'error' });
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Admin · Disaster Recovery"
        title="Backup and Restore"
        description="Create MongoDB snapshots, download JSON archives, and safely restore with a pre-restore safety backup."
        actions={
          <Button loading={creating} onClick={createBackup}>
            <Plus className="size-4" aria-hidden="true" />
            Create Backup Now
          </Button>
        }
      />

      <section className="card-surface overflow-hidden">
        <DataTable
          loading={loading}
          data={backups}
          rowKey={(r) => r.id}
          columns={[
            {
              id: 'fileName',
              header: 'Snapshot File',
              cell: (r) => (
                <div className="flex items-center gap-2.5">
                  <DatabaseBackup className="size-4 text-brand-700" aria-hidden="true" />
                  <span className="font-mono text-xs font-bold text-ink">{r.fileName}</span>
                </div>
              ),
            },
            { id: 'createdAt', header: 'Created', cell: (r) => formatDate(r.createdAt) },
            { id: 'collectionCount', header: 'Collections', align: 'right', cell: (r) => r.collectionCount },
            {
              id: 'sizeBytes',
              header: 'Size',
              align: 'right',
              cell: (r) => `${((r.sizeBytes || 0) / 1024).toFixed(1)} KB`,
            },
            {
              id: 'backupType',
              header: 'Type',
              cell: (r) => (
                <StatusChip
                  status={r.backupType}
                  tone={r.backupType === 'PRE_RESTORE_SAFETY' ? 'warning' : 'brand'}
                  dot={false}
                />
              ),
            },
          ]}
          rowActions={(row) => (
            <div className="flex items-center gap-1.5">
              {row.backupType !== 'OLD_DATA_IMPORT' ? (
                <>
                  <Button size="xs" variant="outline" onClick={() => handleDownload(row)}>
                    <Download className="size-3" aria-hidden="true" />
                    Download
                  </Button>
                  <Button size="xs" variant="danger-soft" onClick={() => setRestoreTarget(row)}>
                    <RotateCcw className="size-3" aria-hidden="true" />
                    Restore
                  </Button>
                </>
              ) : null}
            </div>
          )}
        />
      </section>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        loading={restoring}
        onOpenChange={(open) => {
          if (!open) setRestoreTarget(null);
        }}
        title="Restore Database Snapshot?"
        description={
          restoreTarget
            ? `Restoring ${restoreTarget.fileName} replaces current store collections. A pre-restore safety snapshot is automatically saved first.`
            : ''
        }
        tone="danger"
        requireAcknowledge
        acknowledgeLabel="I understand this replaces current database collections after creating a safety backup."
        confirmLabel="Restore Snapshot"
        onConfirm={handleRestore}
      />
    </div>
  );
}
