const { activeOffer, getZone, shippingCost } = require('./catalog');
const { ApiError } = require('../middleware/errorHandler');

function calculateOrder(products, settings, cart, country, payment, coupon = '') {
  if (!cart || !cart.length) {
    throw new ApiError(400, 'The bag is empty');
  }
  const keys = cart.map((i) => i.productId + ':' + i.size);
  if (new Set(keys).size !== cart.length) {
    throw new ApiError(400, 'The bag contains duplicate items');
  }

  const zone = getZone(settings, country);
  if (!zone) {
    throw new ApiError(400, 'Delivery is unavailable for this country');
  }
  if (!settings.payments || !settings.payments[payment] || !zone[payment]) {
    throw new ApiError(400, 'Payment method is unavailable for this destination');
  }

  let grams = 0;
  const lines = cart.map((item) => {
    const p = products.find((p) => p.id === item.productId && p.active);
    const v = p?.variants?.find((v) => v.size === item.size);
    if (
      !p ||
      !v ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 20 ||
      v.stock < item.quantity
    ) {
      throw new ApiError(400, 'An item or quantity is unavailable');
    }
    grams += item.size * item.quantity;
    return { title: p.title, size: v.size, quantity: item.quantity, price: v.price };
  });

  const subtotal = Math.round(lines.reduce((t, l) => t + l.quantity * l.price, 0) * 100) / 100;
  let discount = 0;

  if (coupon) {
    if (
      !activeOffer(settings) ||
      coupon.trim().toUpperCase() !== settings.offer.code ||
      subtotal < settings.offer.min
    ) {
      throw new ApiError(400, 'Coupon is invalid or expired');
    }
    discount = Math.round(subtotal * settings.offer.percent) / 100;
  }

  const shipping = shippingCost(zone, subtotal, grams);
  const total = Math.round((subtotal - discount + shipping) * 100) / 100;

  return {
    lines,
    subtotal,
    discount,
    shipping,
    total,
  };
}

module.exports = { calculateOrder };

