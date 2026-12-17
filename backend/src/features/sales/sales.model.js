import mongoose from 'mongoose';

const saleLineItemSchema = new mongoose.Schema(
  {
    stockSource: { type: String, enum: ['NEW', 'OLD_DATA'], required: true },
    unitBarcodeId: { type: mongoose.Schema.Types.ObjectId, default: null },
    oldDataItemId: { type: mongoose.Schema.Types.ObjectId, default: null },
    barcode: { type: String, trim: true, default: '' },
    itemId: { type: mongoose.Schema.Types.ObjectId, default: null },
    itemName: { type: String, required: true, trim: true },
    size: { type: String, trim: true, default: '' },
    costPricePaise: { type: Number, required: true, min: 0, default: 0 },
    mrpPaise: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    returnedQty: { type: Number, required: true, min: 0, default: 0 },
    overridePricePaise: { type: Number, min: 0, default: null },
    lineTotalPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleBillSchema = new mongoose.Schema(
  {
    billNumber: { type: String, required: true, trim: true },
    billDate: { type: Date, required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    customerSnapshot: {
      name: { type: String, trim: true, default: 'Walk-in Customer' },
      phone: { type: String, trim: true, default: '' },
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'Online', 'Split', 'Partial'],
      required: true,
    },
    paymentCategory: {
      type: String,
      enum: ['Cash', 'Credited'],
      required: true,
    },
    cashPaidPaise: { type: Number, required: true, min: 0, default: 0 },
    onlinePaidPaise: { type: Number, required: true, min: 0, default: 0 },
    upfrontPaidPaise: { type: Number, required: true, min: 0, default: 0 },
    dueDate: { type: Date, default: null },
    items: {
      type: [saleLineItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 200,
        message: 'Sale bill must contain between 1 and 200 line items',
      },
    },
    subtotalPaise: { type: Number, required: true, min: 0 },
    discountBps: { type: Number, required: true, min: 0, max: 10000, default: 0 },
    discountAmountPaise: { type: Number, required: true, min: 0, default: 0 },
    netPayablePaise: { type: Number, required: true, min: 0 },
    isDeleted: { type: Boolean, required: true, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    createdByUsername: { type: String, trim: true, default: '' },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

saleBillSchema.index({ billNumber: 1 }, { unique: true });
saleBillSchema.index({ isDeleted: 1, billDate: -1, paymentCategory: 1 });
saleBillSchema.index({ customerId: 1, billDate: -1 });
saleBillSchema.index({ 'customerSnapshot.phone': 1 });

const SaleBill = mongoose.models.SaleBill || mongoose.model('SaleBill', saleBillSchema);

export default SaleBill;
