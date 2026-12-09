const mongoose = require('mongoose');
const User = require('./User');
const Product = require('./Product');
const Order = require('./Order');
const Invoice = require('./Invoice');
const Expense = require('./Expense');
const Enquiry = require('./Enquiry');
const Buyer = require('./Buyer');
const StoreSettings = require('./StoreSettings');
const PrintBatch = require('./PrintBatch');
const AuditLog = require('./AuditLog');
const Counter = require('./Counter');

async function initializeModels() {
  for (const model of Object.values(mongoose.models)) {
    if (typeof model.init === 'function') {
      await model.init();
    }
  }
}

module.exports = {
  User,
  Product,
  Order,
  Invoice,
  Expense,
  Enquiry,
  Buyer,
  StoreSettings,
  PrintBatch,
  AuditLog,
  Counter,
  initializeModels,
};

