const mongoose = require('mongoose');
const { Schema } = mongoose;

const storeSettingsSchema = new Schema(
  {
    _id: { type: String },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.StoreSettings || mongoose.model('StoreSettings', storeSettingsSchema);

