const mongoose = require('mongoose');
const { Schema } = mongoose;

const productSchema = new Schema(
  {
    id: { type: String, unique: true, required: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);

