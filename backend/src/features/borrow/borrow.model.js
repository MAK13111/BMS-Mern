import mongoose from 'mongoose';

const creditAccountSchema = new mongoose.Schema(
  {
    accountType: {
      type: String,
      enum: ['RECEIVABLE', 'PAYABLE'],
      required: true,
    },
    billId: { type: mongoose.Schema.Types.ObjectId, required: true },
    billNumber: { type: String, required: true, trim: true },
    billDate: { type: Date, required: true },
    dueDate: { type: Date, default: null },
    counterpartyId: { type: mongoose.Schema.Types.ObjectId, default: null },
    counterpartyName: { type: String, required: true, trim: true },
    counterpartyPhone: { type: String, trim: true, default: '' },
    totalAmountPaise: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, required: true, min: 0, default: 0 },
    remainingAmountPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['Paid', 'Partial', 'Pending', 'Overdue'],
      required: true,
      default: 'Pending',
    },
    isDeleted: { type: Boolean, required: true, default: false },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

creditAccountSchema.index({ accountType: 1, billId: 1 }, { unique: true });
creditAccountSchema.index({ isDeleted: 1, accountType: 1, status: 1, dueDate: 1 });
creditAccountSchema.index({ counterpartyId: 1 });

const borrowPaymentSchema = new mongoose.Schema(
  {
    creditAccountId: { type: mongoose.Schema.Types.ObjectId, required: true },
    accountType: {
      type: String,
      enum: ['RECEIVABLE', 'PAYABLE'],
      required: true,
    },
    amountPaise: { type: Number, required: true, min: 1 },
    paymentDate: { type: Date, required: true },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank', 'Card', 'Online', 'Other'],
      required: true,
      default: 'Cash',
    },
    referenceNumber: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

borrowPaymentSchema.index({ creditAccountId: 1, paymentDate: -1 });
borrowPaymentSchema.index({ paymentDate: -1 });

export const CreditAccount =
  mongoose.models.CreditAccount || mongoose.model('CreditAccount', creditAccountSchema);
export const BorrowPayment =
  mongoose.models.BorrowPayment || mongoose.model('BorrowPayment', borrowPaymentSchema);
