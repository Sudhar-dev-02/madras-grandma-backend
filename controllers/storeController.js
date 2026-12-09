const mongoose = require('mongoose');
const { z } = require('zod');
const { Buyer, Product, StoreSettings, Order, Invoice, AuditLog } = require('../models');
const { nextId } = require('../utils/ids');
const { countries, defaultSettings, sampleProducts } = require('../utils/catalog');
const { defaultFinderSettings } = require('../utils/coffeeMatch');
const { calculateOrder } = require('../utils/pricingService');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');

// Validation Schemas
const finderSettingsSchema = z
  .object({
    enabled: z.boolean(),
    autoOpen: z.boolean(),
    title: z.string().trim().min(1).max(120),
    description: z.string().max(400),
  })
  .default(defaultFinderSettings);

const finderProfileSchema = z
  .object({
    enabled: z.boolean(),
    black: z.boolean(),
    milk: z.boolean(),
    intensity: z.enum(['smooth', 'balanced', 'bold']),
    coffeePercent: z.number().int().min(1).max(100).nullable(),
  })
  .refine((p) => !p.enabled || p.black || p.milk, 'Choose at least one coffee style')
  .refine(
    (p) => !p.enabled || p.coffeePercent !== null,
    'Enter the coffee percentage before enabling Coffee Match'
  );

const imageSchema = z
  .string()
  .max(2000)
  .refine(
    (v) => !v || v.startsWith('/api/media/') || v.startsWith('https://'),
    'Use an HTTPS image URL or upload a photo'
  );

const productSchema = z
  .object({
    id: z
      .string()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9-]+$/),
    title: z.string().trim().min(1).max(90),
    subtitle: z.string().max(160),
    category: z.string().min(1).max(60),
    description: z.string().max(4000),
    strength: z.string().max(60),
    ratio: z.string().max(90),
    grind: z.string().max(90),
    notes: z.string().max(150),
    ingredients: z.string().max(300),
    shelfLife: z.string().max(100),
    storage: z.string().max(300),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    image: imageSchema,
    images: z.array(imageSchema).max(8).default([]),
    finder: finderProfileSchema.optional(),
    active: z.boolean(),
    featured: z.boolean(),
    variants: z
      .array(
        z
          .object({
            size: z.number().int().min(1).max(10000),
            price: z.number().min(1).max(100000),
            mrp: z.number().min(1).max(100000),
            stock: z.number().int().min(0).max(100000),
          })
          .refine((v) => v.mrp >= v.price, 'MRP cannot be below selling price')
      )
      .min(1)
      .max(8),
  })
  .refine(
    (p) => new Set(p.variants.map((v) => v.size)).size === p.variants.length,
    'Pack sizes must be unique'
  );

const zoneSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(80),
  countries: z
    .array(
      z.string().length(2).refine((v) => countries.some((c) => c.code === v))
    )
    .max(250),
  enabled: z.boolean(),
  base: z.number().min(0).max(100000),
  perKg: z.number().min(0).max(100000),
  freeAbove: z.number().min(0).max(1000000),
  days: z.string().max(80),
  online: z.boolean(),
  cod: z.boolean(),
  whatsapp: z.boolean(),
});

const settingsSchema = z
  .object({
    finder: finderSettingsSchema,
    announcement: z.string().max(200),
    headline: z.string().min(1).max(160),
    subheading: z.string().max(500),
    contact: z.string().max(30),
    email: z.string().max(120),
    address: z.string().max(400),
    payments: z.object({ online: z.boolean(), cod: z.boolean(), whatsapp: z.boolean() }),
    zones: z.array(zoneSchema).min(1).max(30),
    offer: z
      .object({
        enabled: z.boolean(),
        title: z.string().min(1).max(150),
        description: z.string().max(500),
        code: z.string().regex(/^[A-Z0-9_-]{1,30}$/),
        percent: z.number().min(1).max(90),
        min: z.number().min(0).max(100000),
        start: z.string().max(10),
        end: z.string().max(10),
        delay: z.literal(5),
        image: imageSchema,
        buttonText: z.string().min(1).max(50),
      })
      .refine((o) => !o.start || !o.end || o.start <= o.end, 'Offer end must be after start'),
  })
  .refine(
    (s) => s.zones.filter((z) => z.countries.length === 0).length <= 1,
    'Only one worldwide fallback zone is allowed'
  )
  .refine((s) => {
    const codes = s.zones.flatMap((z) => z.countries);
    return new Set(codes).size === codes.length;
  }, 'A country can belong to only one enabled shipping zone');

const cartSchema = z
  .array(
    z.object({
      productId: z.string().max(80),
      size: z.number().int().min(1).max(10000),
      quantity: z.number().int().min(1).max(20),
    })
  )
  .max(60);

const customerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(120),
  phone: z.string().trim().min(6).max(30),
  address: z.string().trim().min(5).max(250),
  city: z.string().trim().min(2).max(100),
  postal: z.string().trim().min(2).max(20),
  state: z.string().trim().max(100).optional(),
});

async function catalog() {
  const [settings, products] = await Promise.all([
    StoreSettings.findById('store').lean(),
    Product.find().sort({ createdAt: 1 }).lean(),
  ]);
  return {
    settings: {
      ...defaultSettings,
      ...settings?.data,
      finder: { ...defaultFinderSettings, ...settings?.data?.finder },
    },
    products: products.map((p) => p.data),
  };
}

async function seedCatalog() {
  await StoreSettings.updateOne(
    { _id: 'store' },
    { $setOnInsert: { data: defaultSettings } },
    { upsert: true }
  );
  for (const p of sampleProducts) {
    await Product.updateOne({ id: p.id }, { $setOnInsert: { data: p } }, { upsert: true });
  }
}

async function audit(user, action, subject, details = {}) {
  await AuditLog.create({ actorId: user.id, action, subject, details });
}

async function placeOrder(user, input, paymentMeta = {}) {
  const c = await catalog();
  const totals = calculateOrder(
    c.products,
    c.settings,
    input.cart,
    input.country,
    input.payment,
    input.coupon
  );
  return mongoose.connection.transaction(async (session) => {
    const id = await nextId('order', 'MG-ORD-', session);
    const invoiceId = await nextId('invoice', 'MG-BILL-', session);
    const order = {
      id,
      invoiceId,
      customerId: user.customerId,
      createdAt: new Date().toISOString(),
      status: 'Confirmed',
      payment: input.payment,
      paymentStatus: paymentMeta.paymentStatus || 'Preview — no payment collected',
      paymentCheck: paymentMeta.paymentCheck || 'Pending',
      paidAmount: paymentMeta.paidAmountFromTotal ? totals.total : 0,
      ...(paymentMeta.zohoPaymentId ? { zohoPaymentId: paymentMeta.zohoPaymentId } : {}),
      ...(paymentMeta.zohoSessionId ? { zohoSessionId: paymentMeta.zohoSessionId } : {}),
      country: input.country,
      customer: input.customer,
      ...totals,
      tracking: '',
      preview: paymentMeta.preview !== undefined ? paymentMeta.preview : true,
    };
    await Order.create([{ id, ownerId: user.id, data: order }], { session });
    await Invoice.create(
      [
        {
          orderId: id,
          invoiceId,
          ownerId: user.id,
          snapshot: {
            orderId: id,
            invoiceId,
            customerId: user.customerId,
            seller: {
              name: 'Madras Grandma',
              address: c.settings.address,
              email: c.settings.email,
              phone: c.settings.contact,
            },
            order,
          },
        },
      ],
      { session }
    );
    return order;
  });
}

const getStore = asyncHandler(async (req, res) => {
  const user = req.user;
  const c = await catalog();
  const manager = !!user && user.role !== 'Customer';
  const [buyer, own, all] = await Promise.all([
    user ? Buyer.findOne({ userId: user.id }).lean() : null,
    user ? Order.find({ ownerId: user.id }).sort({ createdAt: -1 }).limit(200).lean() : [],
    manager ? Order.find().sort({ createdAt: -1 }).limit(500).lean() : [],
  ]);
  return res.json({
    ...c,
    products: manager ? c.products : c.products.filter((p) => p.active),
    user: user ? { ...user, isOwner: user.role === 'Super Admin' } : null,
    isAdmin: manager,
    buyer: buyer?.data || null,
    orders: own.map((o) => o.data),
    adminOrders: all.map((o) => o.data),
  });
});

const handleStoreAction = asyncHandler(async (req, res) => {
  const body = z.record(z.string(), z.unknown()).parse(req.body);
  const user = req.user;

  if (body.action === 'buyer') {
    const data = z
      .object({
        cart: cartSchema,
        favourites: z.array(z.string().max(80)).max(100),
        addresses: z
          .array(
            z.object({
              name: z.string().max(100),
              phone: z.string().max(30),
              address: z.string().max(250),
              city: z.string().max(100),
              state: z.string().max(100).optional(),
              postal: z.string().max(20),
              country: z.string().length(2),
            })
          )
          .max(5),
      })
      .parse(body.data);
    await Buyer.updateOne({ userId: user.id }, { $set: { data } }, { upsert: true });
    return res.json({ ok: true });
  }

  if (body.action === 'order') {
    const input = z
      .object({
        cart: cartSchema.min(1),
        customer: customerSchema,
        country: z.string().refine((v) => countries.some((c) => c.code === v)),
        payment: z.enum(['online', 'cod', 'whatsapp']),
        coupon: z.string().max(30).optional(),
      })
      .parse(body);
    const order = await placeOrder(user, input);
    return res.status(201).json({ ok: true, order });
  }

  if (user.role === 'Customer') {
    throw new ApiError(403, 'Manager access required');
  }

  if (body.action === 'orderStatus') {
    const v = z
      .object({
        id: z.string().max(80),
        status: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
        tracking: z
          .string()
          .max(500)
          .refine((v) => !v || v.startsWith('https://'))
          .default(''),
      })
      .parse(body);
    const found = await Order.findOneAndUpdate(
      { id: v.id },
      { $set: { 'data.status': v.status, 'data.tracking': v.tracking } }
    );
    if (!found) throw new ApiError(404, 'Order not found');
    await audit(user, 'order.status', v.id, { status: v.status });
    return res.json({ ok: true });
  }

  if (user.role !== 'Super Admin') {
    throw new ApiError(403, 'Super Admin access required');
  }

  if (body.action === 'product') {
    const data = productSchema.parse(body.data);
    await Product.updateOne(
      { id: data.id },
      { $set: { data } },
      { upsert: true, runValidators: true }
    );
    await audit(user, 'product.save', data.id);
    return res.json({ ok: true });
  }

  if (body.action === 'deleteProduct') {
    const id = z.string().min(1).max(80).parse(body.id);
    const deleted = await Product.findOneAndDelete({ id });
    if (!deleted) {
      throw new ApiError(404, 'Product not found');
    }
    await audit(user, 'product.delete', id);
    return res.json({ ok: true });
  }

  if (body.action === 'settings') {
    const data = settingsSchema.parse(body.data);
    await StoreSettings.updateOne({ _id: 'store' }, { $set: { data } }, { upsert: true });
    await audit(user, 'settings.save', 'store');
    return res.json({ ok: true });
  }

  throw new ApiError(400, 'Unknown action');
});

module.exports = {
  getStore,
  handleStoreAction,
  catalog,
  cartSchema,
  customerSchema,
  seedCatalog,
  placeOrder,
  audit,
};

