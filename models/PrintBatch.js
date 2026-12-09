const mongoose = require('mongoose');
const { Schema } = mongoose;

const printBatchSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    orderIds: [String],
    status: { type: String, enum: ['Pending', 'Printed', 'Cancelled'], default: 'Pending' },
    reprint: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.PrintBatch || mongoose.model('PrintBatch', printBatchSchema);

