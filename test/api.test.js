const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

process.env.MONGODB_URI = 'mongodb://localhost/test';
process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
process.env.APP_ORIGIN = 'http://localhost:5173';

const { allowRoles, requireAuth } = require('../middleware/auth');
const { checkOrigin } = require('../middleware/origin');
const { billPdf } = require('../utils/billPdf');
const { calculateOrder } = require('../utils/pricingService');
const { sampleProducts, defaultSettings } = require('../utils/catalog');

test('customer cannot enter manager routes; HR cannot enter Super Admin routes', () => {
  let result;
  const run = (role, roles) => {
    result = null;
    allowRoles(...roles)({ user: role ? { role } : undefined }, {}, (e) => {
      result = e;
    });
    return result;
  };
  assert.equal(run('Customer', ['Super Admin', 'HR']).status, 403);
  assert.equal(run('HR', ['Super Admin']).status, 403);
  assert.equal(run('HR', ['Super Admin', 'HR']), undefined);
  assert.equal(run('Super Admin', ['Super Admin']), undefined);
  assert.equal(run(undefined, ['Super Admin']).status, 403);
});

test('anonymous writes require login and cross-site writes are rejected', () => {
  let error;
  requireAuth({}, {}, (e) => {
    error = e;
  });
  assert.equal(error.status, 401);

  checkOrigin(
    {
      method: 'POST',
      get: (k) => (k === 'origin' ? 'https://evil.example' : undefined),
    },
    {},
    (e) => {
      error = e;
    }
  );
  assert.equal(error.status, 403);

  checkOrigin(
    {
      method: 'POST',
      get: (k) => (k === 'origin' ? 'http://localhost:5173' : undefined),
    },
    {},
    (e) => {
      error = e;
    }
  );
  assert.equal(error, undefined);
});

test('PDF escapes titles and creates separate bill pages', () => {
  const bill = {
    orderId: 'MG-ORD-000001',
    invoiceId: 'MG-BILL-000001',
    customerId: 'MG-CUS-000001',
    seller: { name: 'Madras Grandma', email: '', phone: '', address: '' },
    order: {
      id: 'MG-ORD-000001',
      createdAt: '2026-11-17T00:00:00Z',
      customer: {
        name: 'Customer (Example)',
        email: 'demo@example.com',
        phone: '000000',
        address: 'Example address',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postal: '600001',
      },
      country: 'IN',
      payment: 'online',
      preview: true,
      lines: [{ title: 'Coffee (House)', size: 250, quantity: 1, price: 245 }],
      subtotal: 245,
      discount: 0,
      shipping: 60,
      total: 305,
    },
  };
  const pdf = new TextDecoder().decode(billPdf([bill, { ...bill, invoiceId: 'MG-BILL-000002' }]));
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.match(pdf, /\/Count 2/);
  assert.ok(pdf.includes('Coffee \\(House\\)'));
  assert.match(pdf, /startxref\n\d+\n%%EOF$/);
});

const cart = [{ productId: sampleProducts[0].id, size: 250, quantity: 2 }];

test('server computes prices from catalog and rejects duplicate lines', () => {
  const x = calculateOrder(sampleProducts, defaultSettings, cart, 'IN', 'online');
  assert.equal(x.subtotal, 490);
  assert.equal(x.total, x.subtotal + x.shipping);
  assert.throws(() =>
    calculateOrder(sampleProducts, defaultSettings, [...cart, ...cart], 'IN', 'online')
  );
});

test('stock and country-specific payment eligibility are enforced', () => {
  assert.throws(() =>
    calculateOrder(sampleProducts, defaultSettings, [{ ...cart[0], quantity: 99 }], 'IN', 'online')
  );
  assert.throws(() => calculateOrder(sampleProducts, defaultSettings, cart, 'US', 'cod'));
});

test('invalid coupons are rejected; enabled offers use server totals', () => {
  assert.throws(() =>
    calculateOrder(sampleProducts, defaultSettings, cart, 'IN', 'online', 'FAKE')
  );
  const settings = JSON.parse(JSON.stringify(defaultSettings));
  settings.offer = { ...settings.offer, enabled: true, start: '', end: '', min: 0, percent: 10 };
  const x = calculateOrder(sampleProducts, settings, cart, 'IN', 'online', settings.offer.code);
  assert.equal(x.discount, 49);
});

