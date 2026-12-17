import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, default: '' },
    outstandingCreditPaise: { type: Number, required: true, min: 0, default: 0 },
    schemaVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true }
);

customerSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string', $gt: '' } },
  }
);
customerSchema.index({ name: 1 });

const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema);

export default Customer;
