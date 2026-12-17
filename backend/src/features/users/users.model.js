import mongoose from 'mongoose';

export const DEFAULT_STAFF_PERMISSIONS = Object.freeze({
  canViewCostPrice: false,
  maxDiscountPct: 10,
  canEditSaleBills: true,
  canRecordBorrowPayments: true,
  canManageVouchers: true,
  canViewProfitReport: false,
  canViewBalanceSheet: false,
  canExportReports: true,
});

export const ADMIN_FULL_PERMISSIONS = Object.freeze({
  canViewCostPrice: true,
  maxDiscountPct: 100,
  canEditSaleBills: true,
  canRecordBorrowPayments: true,
  canManageVouchers: true,
  canViewProfitReport: true,
  canViewBalanceSheet: true,
  canExportReports: true,
});

const permissionsSchema = new mongoose.Schema(
  {
    canViewCostPrice: { type: Boolean, default: false },
    maxDiscountPct: { type: Number, min: 0, max: 100, default: 10 },
    canEditSaleBills: { type: Boolean, default: true },
    canRecordBorrowPayments: { type: Boolean, default: true },
    canManageVouchers: { type: Boolean, default: true },
    canViewProfitReport: { type: Boolean, default: false },
    canViewBalanceSheet: { type: Boolean, default: false },
    canExportReports: { type: Boolean, default: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    usernameNormalized: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['Admin', 'User'],
      required: true,
      default: 'User',
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    permissions: {
      type: permissionsSchema,
      default: () => ({ ...DEFAULT_STAFF_PERMISSIONS }),
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    schemaVersion: {
      type: Number,
      required: true,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ usernameNormalized: 1 }, { unique: true });
userSchema.index({ role: 1, isActive: 1 });

userSchema.pre('validate', function normalizeUsername() {
  if (this.username) {
    this.usernameNormalized = this.username.trim().toLowerCase();
  }
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
