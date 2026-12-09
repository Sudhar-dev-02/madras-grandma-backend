const crypto = require('crypto');
const { z } = require('zod');
const { Enquiry } = require('../models');
const { asyncHandler } = require('../middleware/errorHandler');

const getEnquiries = asyncHandler(async (_req, res) => {
  const enquiries = await Enquiry.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json({ enquiries });
});

const submitEnquiry = asyncHandler(async (req, res) => {
  const data = z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().email().max(150),
      orderId: z.string().max(80).optional(),
      message: z.string().trim().min(10).max(2000),
    })
    .parse(req.body);
  await Enquiry.create({ ...data, id: crypto.randomUUID() });
  return res.status(201).json({ ok: true });
});

module.exports = {
  getEnquiries,
  submitEnquiry,
};

