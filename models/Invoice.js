const mongoose = require('mongoose');
const { Schema } = mongoose;

const invoiceSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true },
    invoiceId: { type: String, required: true, unique: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
    printedAt: { type: Date, default: null },
    printedBy: String,
    batchId: { type: String, default: null },
  },
  { timestamps: true, versionKey: false }
);
invoiceSchema.index({ batchId: 1, printedAt: 1 });

module.exports = mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema);

