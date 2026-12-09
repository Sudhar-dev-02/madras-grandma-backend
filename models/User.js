const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    googleSub: { type: String, index: true, sparse: true, unique: true },
    role: { type: String, enum: ['Super Admin', 'HR', 'Staff', 'Customer'], default: 'Customer' },
    customerId: { type: String, unique: true, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);

