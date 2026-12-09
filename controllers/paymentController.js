const { z } = require('zod');
const { config } = require('../config/env');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { calculateOrder } = require('../utils/pricingService');
const { countries } = require('../utils/catalog');
const { catalog, placeOrder, cartSchema, customerSchema } = require('./storeController');
const {
  isZohoPayConfigured,
  createPaymentSession,
  fetchPaymentSession,
  verifyWidgetSignature,
} = require('../utils/zohoPay');

const checkoutSchema = z.object({
  cart: cartSchema.min(1),
  customer: customerSchema,
  country: z.string().refine((v) => countries.some((c) => c.code === v)),
  coupon: z.string().max(30).optional(),
});

const verifySchema = checkoutSchema.extend({
  paymentId: z.string().min(1).max(120),
  paymentsSessionId: z.string().min(1).max(120),
  signature: z.string().max(256).optional(),
});

const createZohoSession = asyncHandler(async (req, res) => {
  if (!isZohoPayConfigured()) {
    throw new ApiError(
      503,
      'Zoho Payments is not configured. Add ZOHO_PAY_* keys in backend/.env.'
    );
  }
  const input = checkoutSchema.parse(req.body);
  const c = await catalog();
  const totals = calculateOrder(
    c.products,
    c.settings,
    input.cart,
    input.country,
    'online',
    input.coupon
  );

  const session = await createPaymentSession({
    amount: totals.total,
    currency: 'INR',
    description: 'Madras Grandma Coffee Order',
    metaData: [
      { key: 'customerId', value: String(req.user.customerId || '') },
      { key: 'country', value: String(input.country) },
    ],
  });

  res.json({
    ok: true,
    paymentsSessionId: session.paymentsSessionId,
    amount: Number(totals.total).toFixed(2),
    currency: 'INR',
    accountId: config.ZOHO_PAY_ACCOUNT_ID,
    apiKey: config.ZOHO_PAY_API_KEY,
    domain: config.ZOHO_PAY_DOMAIN,
    isTestMode: config.ZOHO_PAY_TEST_MODE,
  });
});

const verifyZohoPayment = asyncHandler(async (req, res) => {
  const input = verifySchema.parse(req.body);

  if (
    config.ZOHO_PAY_SIGNING_KEY &&
    !verifyWidgetSignature(input.paymentId, input.paymentsSessionId, input.signature)
  ) {
    throw new ApiError(400, 'Payment signature verification failed');
  }

  const session = await fetchPaymentSession(input.paymentsSessionId);
  const status = String(session?.status || '').toLowerCase();
  if (status && !['paid', 'succeeded', 'completed', 'active'].includes(status)) {
    throw new ApiError(400, `Payment not completed (status: ${session.status})`);
  }

  const order = await placeOrder(
    req.user,
    {
      cart: input.cart,
      customer: input.customer,
      country: input.country,
      payment: 'online',
      coupon: input.coupon,
    },
    {
      paymentStatus: 'Paid via Zoho Payments',
      paymentCheck: 'Verified',
      paidAmountFromTotal: true,
      zohoPaymentId: input.paymentId,
      zohoSessionId: input.paymentsSessionId,
      preview: false,
    }
  );

  res.status(201).json({ ok: true, order });
});

module.exports = {
  createZohoSession,
  verifyZohoPayment,
};

