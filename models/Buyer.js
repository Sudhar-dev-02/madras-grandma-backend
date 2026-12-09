const mongoose = require('mongoose');
const { Schema } = mongoose;

const buyerSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.Buyer || mongoose.model('Buyer', buyerSchema);

