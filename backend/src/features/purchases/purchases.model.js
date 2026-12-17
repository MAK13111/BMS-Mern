import mongoose from 'mongoose';

const purchaseLineItemSchema = new mongoose.Schema(
  {
    itemName: { type: String, required: true, trim: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, required: true },
    departmentName: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    buyRatePaise: { type: Number, required: true, min: 0 },
    effectiveBuyRatePaise: { type: Number, required: true, min: 0 },
    marginBps: { type: Number, required: true, min: 0, default: 0 },
    intendedSellPricePaise: { type: Number, required: true, min: 0 },
    lineCostPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const purchaseBillSchema = new mongoose.Schema(
  {
    billNumber: { type: String, required: true, trim: true },
    billDate: { type: Date, required: true },
    invoiceNumber: { type: String, trim: true, default: '' },
    paymentType: { type: String, enum: ['Cash', 'Credited'], required: true },
    partyId: { type: mongoose.Schema.Types.ObjectId, required: true },
    partySnapshot: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      gstNumber: { type: String, trim: true, default: '' },
    },
    items: {
      type: [purchaseLineItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 200,
        message: 'Purchase bill must contain between 1 and 200 line items',
      },
    },
    cgstBps: { type: Number, required: true, min: 0, default: 0 },
    sgstBps: { type: Number, required: true, min: 0, default: 0 },
    igstBps: { type: Number, required: true, min: 0, default: 0 },
    supplierDiscountBps: { type: Number, required: true, min: 0, max: 10000, default: 0 },
    subtotalPaise: { type: Number, required: true, min: 0 },
    discountAmountPaise: { type: Number, required: true, min: 0 },
    taxAmountPaise: { type: Number, required: true, min: 0 },
    netPayablePaise: { type: Number, required: true, min: 0 },
    upfrontPaidPaise: { type: Number, required: true, min: 0, default: 0 },
    dueDate: { type: Date, default: null },
    isDeleted: { type: Boolean, required: true, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

purchaseBillSchema.index({ billNumber: 1 }, { unique: true });
purchaseBillSchema.index({ isDeleted: 1, billDate: -1, paymentType: 1 });
purchaseBillSchema.index({ partyId: 1, billDate: -1 });

const PurchaseBill =
  mongoose.models.PurchaseBill || mongoose.model('PurchaseBill', purchaseBillSchema);

export default PurchaseBill;
