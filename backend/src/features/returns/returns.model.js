import mongoose from 'mongoose';

const returnLineItemSchema = new mongoose.Schema(
  {
    stockSource: { type: String, enum: ['NEW', 'OLD_DATA'], default: 'NEW' },
    unitBarcodeId: { type: mongoose.Schema.Types.ObjectId, default: null },
    purchaseBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
    oldDataItemId: { type: mongoose.Schema.Types.ObjectId, default: null },
    barcode: { type: String, trim: true, default: '' },
    itemName: { type: String, required: true, trim: true },
    size: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitAmountPaise: { type: Number, required: true, min: 0 },
    lineTotalPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const returnBillSchema = new mongoose.Schema(
  {
    returnNumber: { type: String, required: true, trim: true },
    returnType: {
      type: String,
      enum: ['PURCHASE_RETURN', 'SALES_RETURN'],
      required: true,
    },
    returnDate: { type: Date, required: true },
    originalSaleBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
    partyId: { type: mongoose.Schema.Types.ObjectId, default: null },
    partyNameSnapshot: { type: String, trim: true, default: '' },
    customerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    // True when a Sales Return is against a credited bill, so accounting credits Sundry Debtors.
    isCreditReturn: { type: Boolean, default: false },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    items: {
      type: [returnLineItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 200,
        message: 'Return bill must include at least one item',
      },
    },
    totalAmountPaise: { type: Number, required: true, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

returnBillSchema.index({ returnNumber: 1 }, { unique: true });
returnBillSchema.index({ returnType: 1, returnDate: -1 });
returnBillSchema.index({ originalSaleBillId: 1 });

const ReturnBill = mongoose.models.ReturnBill || mongoose.model('ReturnBill', returnBillSchema);

export default ReturnBill;
