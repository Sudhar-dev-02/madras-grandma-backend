const mongoose = require('mongoose');
const { Schema } = mongoose;

const enquirySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    email: String,
    orderId: String,
    message: String,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.Enquiry || mongoose.model('Enquiry', enquirySchema);

