const mongoose = require('mongoose');
const { Schema } = mongoose;

const expenseSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    date: { type: String, required: true, index: true },
    category: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    note: String,
    createdBy: String,
    archived: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

