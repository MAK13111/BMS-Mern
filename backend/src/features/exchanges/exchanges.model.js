import mongoose from 'mongoose';

const exchangeLineSchema = new mongoose.Schema(
  {
    stockSource: { type: String, enum: ['NEW', 'OLD_DATA'], default: 'NEW' },
    unitBarcodeId: { type: mongoose.Schema.Types.ObjectId, default: null },
    oldDataItemId: { type: mongoose.Schema.Types.ObjectId, default: null },
    barcode: { type: String, trim: true, default: '' },
    itemName: { type: String, required: true, trim: true },
    size: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPricePaise: { type: Number, required: true, min: 0 },
    lineTotalPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const exchangeBillSchema = new mongoose.Schema(
  {
    exchangeNumber: { type: String, required: true, trim: true },
    exchangeDate: { type: Date, required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    customerSnapshot: {
      name: { type: String, trim: true, default: 'Walk-in Customer' },
      phone: { type: String, trim: true, default: '' },
    },
    returnedItems: {
      type: [exchangeLineSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 100,
        message: 'At least one returned sold item is required',
      },
    },
    newItems: {
      type: [exchangeLineSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 100,
        message: 'At least one new replacement item is required',
      },
    },
    returnedTotalPaise: { type: Number, required: true, min: 0 },
    newSubtotalPaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, required: true, min: 0, default: 0 },
    netDifferencePaise: { type: Number, required: true },
    note: { type: String, trim: true, default: '', maxlength: 300 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

exchangeBillSchema.index({ exchangeNumber: 1 }, { unique: true });
exchangeBillSchema.index({ exchangeDate: -1 });
exchangeBillSchema.index({ customerId: 1 });

const ExchangeBill =
  mongoose.models.ExchangeBill || mongoose.model('ExchangeBill', exchangeBillSchema);

export default ExchangeBill;
