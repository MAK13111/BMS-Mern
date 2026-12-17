import mongoose from 'mongoose';

const shopSettingsSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true, default: 'default' },
    shopName: { type: String, required: true, trim: true, default: 'BMS Retail Store' },
    tagline: { type: String, trim: true, default: 'Business Management Suite' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    gstNumber: { type: String, trim: true, default: '' },
    receiptFooterNote: {
      type: String,
      trim: true,
      default: 'Thank you for shopping with us!',
    },
    printer: {
      connectionMethod: {
        type: String,
        enum: ['usb', 'network', 'bluetooth'],
        default: 'usb',
      },
      paperWidthMm: { type: Number, enum: [58, 80], default: 80 },
      autoCut: { type: Boolean, default: true },
      autoPrintOnSaleSave: { type: Boolean, default: true },
    },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

const ShopSettings =
  mongoose.models.ShopSettings || mongoose.model('ShopSettings', shopSettingsSchema);

export default ShopSettings;
