const crypto = require('crypto');
const { z } = require('zod');
const { Invoice, Order, User, Expense, PrintBatch } = require('../models');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { billPdf } = require('../utils/billPdf');
const { audit } = require('./storeController');
const { createPrintBatch, finishPrintBatch } = require('../utils/printService');

const getOperations = asyncHandler(async (req, res) => {
  const user = req.user;
  const manager = user.role !== 'Customer';
  const filter = manager ? {} : { ownerId: user.id };

  const invoices = await Invoice.find(filter).sort({ createdAt: -1 }).limit(500).lean();
  const orders = await Order.find({ id: { $in: invoices.map((b) => b.orderId) } }).lean();
  const map = new Map(orders.map((o) => [o.id, o.data]));

  const bills = invoices.map((b) => ({
    ...b.snapshot,
    order: { ...b.snapshot.order, ...map.get(b.orderId) },
    printedAt: b.printedAt?.toISOString() || null,
    batchId: b.batchId,
  }));

  if (typeof req.query.pdf === 'string') {
    const ids = [...new Set(req.query.pdf.split(',').filter(Boolean))];
    const picked = bills.filter((b) => ids.includes(b.orderId));
    if (!ids.length || ids.length !== picked.length) {
      throw new ApiError(403, 'Bill access denied');
    }
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="MadrasGrandma_Bills.pdf"',
    });
    return res.send(Buffer.from(billPdf(picked)));
  }

  if (typeof req.query.batch === 'string') {
    if (!manager) throw new ApiError(403, 'Manager access required');
    const batch = await PrintBatch.findOne({ id: req.query.batch, status: 'Pending' }).lean();
    if (!batch) throw new ApiError(409, 'This print batch is no longer active');
    return res.json({
      bills: bills.filter((b) =>
        batch.reprint
          ? batch.orderIds.includes(b.orderId)
          : b.batchId === batch.id && !b.printedAt
      ),
      reprint: batch.reprint,
      batchId: batch.id,
    });
  }

  if (!manager) {
    return res.json({ bills, customers: [], expenses: [], batches: [] });
  }

  const [customers, expenses, batches] = await Promise.all([
    User.find().select('name email customerId').lean(),
    Expense.find({ archived: false }).sort({ date: -1 }).limit(1000).lean(),
    PrintBatch.find({ status: 'Pending' }).sort({ createdAt: -1 }).lean(),
  ]);

  return res.json({ bills, customers, expenses, batches });
});

const handleOperationAction = asyncHandler(async (req, res) => {
  const user = req.user;
  const b = z.record(z.string(), z.unknown()).parse(req.body);

  if (b.action === 'printBatch') {
    const ids = z.array(z.string().max(80)).min(1).max(500).parse(b.orderIds);
    return res.json(await createPrintBatch(user, ids, b.reprint === true));
  }

  if (b.action === 'finishPrint') {
    const id = z.string().max(80).parse(b.id);
    const printed = z.boolean().parse(b.printed);
    const result = await finishPrintBatch(user, id, printed);
    await audit(user, 'bill.' + (printed ? 'printed' : 'released'), id);
    return res.json(result);
  }

  if (b.action === 'expense') {
    const v = z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        category: z.enum([
          'Packaging',
          'Courier',
          'Advertising',
          'Rent',
          'Subscriptions',
          'Other',
        ]),
        amount: z.number().positive().max(10000000),
        note: z.string().trim().min(2).max(500),
      })
      .parse(b.data);
    const expense = await Expense.create({ ...v, id: crypto.randomUUID(), createdBy: user.role });
    await audit(user, 'expense.create', expense.id);
    return res.status(201).json({ ok: true });
  }

  if (b.action === 'deleteExpense' || b.action === 'restoreExpense') {
    if (user.role !== 'Super Admin') throw new ApiError(403, 'Super Admin access required');
    const id = z.string().max(80).parse(b.id);
    await Expense.updateOne({ id }, { $set: { archived: b.action === 'deleteExpense' } });
    await audit(user, String(b.action), id);
    return res.json({ ok: true });
  }

  if (b.action === 'payment') {
    const v = z
      .object({
        id: z.string().max(80),
        status: z.enum(['Pending', 'Paid', 'Failed', 'Refunded', 'COD collected']),
        reference: z.string().trim().max(120).default(''),
        confirmed: z.literal(true),
      })
      .parse(b);
    const order = await Order.findOne({ id: v.id }).lean();
    if (!order) throw new ApiError(404, 'Order not found');
    await Order.updateOne(
      { id: v.id },
      {
        $set: {
          'data.paymentCheck': v.status,
          'data.paidAmount': ['Paid', 'COD collected'].includes(v.status) ? order.data.total : 0,
          'data.paymentReference': v.reference,
          'data.paymentCheckedAt': new Date().toISOString(),
          'data.paymentStatus': 'Preview — ' + v.status + ' (manually checked)',
        },
      }
    );
    await audit(user, 'payment.manual-check', v.id, { status: v.status, reference: v.reference });
    return res.json({ ok: true });
  }

  if (b.action === 'demoOrders') {
    throw new ApiError(400, 'Use the documented seed command to create sample orders locally.');
  }

  throw new ApiError(400, 'Unknown operation');
});

module.exports = {
  getOperations,
  handleOperationAction,
};

