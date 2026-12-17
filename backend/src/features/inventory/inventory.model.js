import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, min: 0, default: 0 },
    prefix: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    nameNormalized: { type: String, required: true, trim: true, lowercase: true },
    size: { type: String, required: true, trim: true, maxlength: 40 },
    departmentId: { type: mongoose.Schema.Types.ObjectId, required: true },
    departmentNameSnapshot: { type: String, required: true, trim: true },
    purchasedQty: { type: Number, required: true, min: 0, default: 0 },
    soldQty: { type: Number, required: true, min: 0, default: 0 },
    returnedToSupplierQty: { type: Number, required: true, min: 0, default: 0 },
    remainingQty: { type: Number, required: true, min: 0, default: 0 },
    avgBuyRatePaise: { type: Number, required: true, min: 0, default: 0 },
    intendedSellPricePaise: { type: Number, required: true, min: 0, default: 0 },
    minStockThreshold: { type: Number, required: true, min: 0, default: 0 },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

itemSchema.index({ nameNormalized: 1, size: 1, departmentId: 1 }, { unique: true });
itemSchema.index({ departmentId: 1, remainingQty: 1 });
itemSchema.index({ minStockThreshold: 1, remainingQty: 1 });

const unitBarcodeSchema = new mongoose.Schema(
  {
    barcode: { type: String, required: true, trim: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    itemNameSnapshot: { type: String, required: true, trim: true },
    sizeSnapshot: { type: String, required: true, trim: true },
    purchaseBillId: { type: mongoose.Schema.Types.ObjectId, required: true },
    saleBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
    exchangeBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
    purchaseReturnBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
    buyRatePaise: { type: Number, required: true, min: 0 },
    sellPricePaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['AVAILABLE', 'SOLD', 'RETURNED_TO_SUPPLIER', 'DELETED'],
      required: true,
      default: 'AVAILABLE',
    },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

unitBarcodeSchema.index({ barcode: 1 }, { unique: true });
unitBarcodeSchema.index({ purchaseBillId: 1, status: 1 });
unitBarcodeSchema.index({ saleBillId: 1 });
unitBarcodeSchema.index({ itemId: 1, status: 1 });

const oldDataItemSchema = new mongoose.Schema(
  {
    legacyUniqueId: { type: String, required: true, trim: true },
    itemCode: { type: String, required: true, trim: true },
    barcode: { type: String, required: true, trim: true },
    itemName: { type: String, required: true, trim: true },
    size: { type: String, trim: true, default: '' },
    purchaseMrpPaise: { type: Number, required: true, min: 0, default: 0 },
    saleMrpPaise: { type: Number, required: true, min: 0, default: 0 },
    remainingQty: { type: Number, required: true, min: 0, default: 0 },
    soldQty: { type: Number, required: true, min: 0, default: 0 },
    returnCount: { type: Number, required: true, min: 0, default: 0 },
    importBatchId: { type: mongoose.Schema.Types.ObjectId, default: null },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

oldDataItemSchema.index({ legacyUniqueId: 1 }, { unique: true });
oldDataItemSchema.index({ barcode: 1 }, { unique: true });
oldDataItemSchema.index({ itemCode: 1 });
oldDataItemSchema.index({ itemName: 1 });

export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);
export const Item = mongoose.models.Item || mongoose.model('Item', itemSchema);
export const UnitBarcode =
  mongoose.models.UnitBarcode || mongoose.model('UnitBarcode', unitBarcodeSchema);
export const OldDataItem =
  mongoose.models.OldDataItem || mongoose.model('OldDataItem', oldDataItemSchema);
