import mongoose from 'mongoose';

const backupRecordSchema = new mongoose.Schema(
  {
    backupType: {
      type: String,
      enum: ['FULL_BACKUP', 'PRE_RESTORE_SAFETY', 'PRE_OLD_DATA_SAFETY', 'OLD_DATA_IMPORT'],
      required: true,
    },
    fileName: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 0, default: 0 },
    collectionCount: { type: Number, required: true, min: 0, default: 0 },
    recordCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
    snapshotJson: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

backupRecordSchema.index({ createdAt: -1 });

const BackupRecord =
  mongoose.models.BackupRecord || mongoose.model('BackupRecord', backupRecordSchema);

export default BackupRecord;
