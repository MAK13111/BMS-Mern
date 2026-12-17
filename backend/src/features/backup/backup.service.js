import mongoose from 'mongoose';
import AppError from '../../core/AppError.js';
import eventBus from '../../core/eventBus.js';
import runInTransaction from '../../shared/utils/transaction.js';
import BackupRecord from './backup.model.js';

// Extended JSON keeps ObjectIds and Dates intact across snapshot/restore round-trips.
const { EJSON } = mongoose.mongo.BSON;

function toBackupDto(doc) {
  const p = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(p._id),
    backupType: p.backupType,
    fileName: p.fileName,
    sizeBytes: p.sizeBytes,
    collectionCount: p.collectionCount,
    recordCounts: p.recordCounts || {},
    createdAt: p.createdAt,
  };
}

export function createBackupService(BackupModel = BackupRecord) {
  let importOldDataProvider = null;

  function registerOldDataImporter(fn) {
    importOldDataProvider = fn;
  }

  async function captureSnapshot(backupType, actor) {
    const db = mongoose.connection.db;
    const data = {};
    const recordCounts = {};

    if (db) {
      const cols = await db.listCollections().toArray();
      for (const col of cols) {
        if (col.name === 'backuprecords') continue;
        const docs = await db.collection(col.name).find({}).toArray();
        data[col.name] = docs;
        recordCounts[col.name] = docs.length;
      }
    }

    const snapshotJson = EJSON.stringify({ exportedAt: new Date().toISOString(), collections: data });
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const prefix =
      backupType === 'PRE_RESTORE_SAFETY' || backupType === 'PRE_OLD_DATA_SAFETY'
        ? 'bms-safety'
        : 'bms-backup';
    const fileName = `${prefix}-${stamp}.json`;

    const doc = await BackupModel.create({
      backupType,
      fileName,
      sizeBytes: Buffer.byteLength(snapshotJson, 'utf8'),
      collectionCount: Object.keys(data).length,
      recordCounts,
      snapshotJson,
      createdBy: actor.id,
    });

    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory: 'BACKUP_CREATE',
      targetEntity: 'BackupRecord',
      targetId: String(doc._id),
      summary: `Created ${backupType} (${fileName})`,
    });

    return toBackupDto(doc);
  }

  async function listBackups() {
    const docs = await BackupModel.find({}, { snapshotJson: 0 }).sort({ createdAt: -1 }).limit(30);
    return docs.map(toBackupDto);
  }

  async function getBackupDownload(id) {
    const doc = await BackupModel.findById(id);
    if (!doc) throw new AppError('Backup record not found', 404, 'BACKUP_NOT_FOUND');
    return {
      fileName: doc.fileName,
      content: doc.snapshotJson || JSON.stringify({ recordCounts: doc.recordCounts }),
    };
  }

  async function restoreBackup(id, actor) {
    const target = await BackupModel.findById(id);
    if (!target) throw new AppError('Backup record not found', 404, 'BACKUP_NOT_FOUND');
    if (!target.snapshotJson) {
      throw new AppError('Selected record does not contain a restorable snapshot', 400, 'EMPTY_SNAPSHOT');
    }

    const safety = await captureSnapshot('PRE_RESTORE_SAFETY', actor);
    const parsed = EJSON.parse(target.snapshotJson);
    const collections = parsed.collections || {};
    const db = mongoose.connection.db;

    if (db) {
      await runInTransaction(async (session) => {
        const opts = session ? { session } : undefined;
        const currentCols = await db.listCollections().toArray();
        for (const [colName, docs] of Object.entries(collections)) {
          if (colName === 'backuprecords') continue;
          await db.collection(colName).deleteMany({}, opts);
          if (Array.isArray(docs) && docs.length > 0) {
            await db.collection(colName).insertMany(docs, opts);
          }
        }
        // Remove records from collections created after the snapshot so restore is a full rollback.
        for (const col of currentCols) {
          if (col.name === 'backuprecords' || col.name === 'system.views') continue;
          if (!Object.prototype.hasOwnProperty.call(collections, col.name)) {
            await db.collection(col.name).deleteMany({}, opts);
          }
        }
      });
    }

    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory: 'BACKUP_RESTORE',
      targetEntity: 'BackupRecord',
      targetId: String(target._id),
      summary: `Restored snapshot ${target.fileName} (safety snapshot: ${safety.fileName})`,
    });

    return { restoredFrom: toBackupDto(target), safetySnapshot: safety };
  }

  async function importOldData(rows, actor) {
    if (!importOldDataProvider) {
      throw new AppError('Old Data importer is unavailable', 503, 'IMPORTER_UNAVAILABLE');
    }
    const safety = await captureSnapshot('PRE_OLD_DATA_SAFETY', actor);
    const batchDoc = new BackupModel({
      backupType: 'OLD_DATA_IMPORT',
      fileName: `old-data-import-${new Date().toISOString().slice(0, 10)}.json`,
      sizeBytes: Buffer.byteLength(JSON.stringify(rows || []), 'utf8'),
      collectionCount: 1,
      recordCounts: { submittedRows: Array.isArray(rows) ? rows.length : 0, safetySnapshotId: safety.id },
      createdBy: actor.id,
    });

    const result = await importOldDataProvider({ rows, batchId: batchDoc._id });
    batchDoc.recordCounts = { importedRows: result.importedCount, safetySnapshotId: safety.id };
    await batchDoc.save();

    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory: 'OLD_DATA_IMPORT',
      targetEntity: 'OldDataItem',
      targetId: String(batchDoc._id),
      summary: `Replaced Old Data with ${result.importedCount} stock rows (safety snapshot: ${safety.fileName})`,
    });

    return { ...result, safetySnapshot: safety };
  }

  return {
    registerOldDataImporter,
    captureSnapshot,
    listBackups,
    getBackupDownload,
    restoreBackup,
    importOldData,
  };
}

const backupService = createBackupService();
export default backupService;
