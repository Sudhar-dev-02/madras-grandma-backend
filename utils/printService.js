const crypto = require('crypto');
const mongoose = require('mongoose');
const { Invoice, PrintBatch } = require('../models');
const { ApiError } = require('../middleware/errorHandler');

async function createPrintBatch(user, orderIds, reprint = false) {
  const ids = [...new Set(orderIds)];
  return mongoose.connection.transaction(async (session) => {
    const invoices = await Invoice.find({ orderId: { $in: ids } }).session(session);
    if (invoices.length !== ids.length) {
      throw new ApiError(404, 'A selected bill is unavailable');
    }
    if (reprint && (ids.length !== 1 || !invoices[0].printedAt)) {
      throw new ApiError(400, 'Only an already printed single bill can be reprinted');
    }
    const eligible = invoices.filter((b) => reprint || (!b.printedAt && !b.batchId));
    if (!eligible.length) {
      return { ok: true, count: 0, skipped: ids.length };
    }
    const batchId = crypto.randomUUID();
    await PrintBatch.create(
      [{ id: batchId, orderIds: eligible.map((b) => b.orderId), reprint, createdBy: user.id }],
      { session }
    );
    if (!reprint) {
      await Invoice.updateMany(
        { orderId: { $in: eligible.map((b) => b.orderId) }, printedAt: null, batchId: null },
        { $set: { batchId } },
        { session }
      );
    }
    return { ok: true, batchId, count: eligible.length, skipped: ids.length - eligible.length };
  });
}

async function finishPrintBatch(user, id, printed) {
  return mongoose.connection.transaction(async (session) => {
    const batch = await PrintBatch.findOneAndUpdate(
      { id, status: 'Pending' },
      { $set: { status: printed ? 'Printed' : 'Cancelled' } },
      { new: true, session }
    );
    if (!batch) {
      throw new ApiError(409, 'This print batch is already closed');
    }
    if (!batch.reprint) {
      await Invoice.updateMany(
        { batchId: id, printedAt: null },
        {
          $set: printed
            ? { printedAt: new Date(), printedBy: user.id, batchId: null }
            : { batchId: null },
        },
        { session }
      );
    }
    return { ok: true };
  });
}

module.exports = { createPrintBatch, finishPrintBatch };

