const mongoose = require('mongoose');
const { Schema } = mongoose;

const counterSchema = new Schema({
  _id: { type: String },
  value: { type: Number, default: 0 },
});

module.exports = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

