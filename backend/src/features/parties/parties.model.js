import mongoose from 'mongoose';

const partySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    nameNormalized: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    gstNumber: { type: String, trim: true, uppercase: true, default: '' },
    isDeleted: { type: Boolean, required: true, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

partySchema.index({ nameNormalized: 1 }, { unique: true });
partySchema.index({ phone: 1 });

partySchema.pre('validate', function normalizeParty() {
  if (this.name) {
    this.nameNormalized = this.name.trim().toLowerCase();
  }
});

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameNormalized: { type: String, required: true, trim: true, lowercase: true },
    isDeleted: { type: Boolean, required: true, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

departmentSchema.index({ nameNormalized: 1 }, { unique: true });

departmentSchema.pre('validate', function normalizeDept() {
  if (this.name) {
    this.nameNormalized = this.name.trim().toLowerCase();
  }
});

export const Party = mongoose.models.Party || mongoose.model('Party', partySchema);
export const Department =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);
