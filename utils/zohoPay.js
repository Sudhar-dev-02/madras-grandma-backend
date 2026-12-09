const crypto = require('crypto');
const { config } = require('../config/env');
const { ApiError } = require('../middleware/errorHandler');

const DOMAIN_TLDS = {
  IN: 'in',
  US: 'com',
  EU: 'eu',
  AU: 'com.au',
  UK: 'uk',
};

let cachedToken = '';
let tokenExpiresAt = 0;

function getTld() {
  return DOMAIN_TLDS[config.ZOHO_PAY_DOMAIN] || 'in';
}

function isZohoPayConfigured() {
  return Boolean(
    config.ZOHO_PAY_ACCOUNT_ID &&
      config.ZOHO_PAY_API_KEY &&
      config.ZOHO_PAY_CLIENT_ID &&
      config.ZOHO_PAY_CLIENT_SECRET &&
      config.ZOHO_PAY_REFRESH_TOKEN
  );
}

async function getAccessToken() {
  if (!isZohoPayConfigured()) {
    throw new ApiError(
      503,
      'Zoho Payments is not configured. Set ZOHO_PAY_* credentials in backend/.env.'
    );
  }
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const tld = getTld();
  const params = new URLSearchParams({
    refresh_token: config.ZOHO_PAY_REFRESH_TOKEN,
    client_id: config.ZOHO_PAY_CLIENT_ID,
    client_secret: config.ZOHO_PAY_CLIENT_SECRET,
    grant_type: 'refresh_token',
  });

  const res = await fetch(`https://accounts.zoho.${tld}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new ApiError(
      502,
      data.error_description || data.error || 'Could not authenticate with Zoho Payments'
    );
  }

  cachedToken = data.access_token;
  const ttlMs = Math.max(60, (Number(data.expires_in) || 3600) - 120) * 1000;
  tokenExpiresAt = Date.now() + ttlMs;
  return cachedToken;
}

async function createPaymentSession({ amount, currency = 'INR', description, invoiceNumber, metaData }) {
  const token = await getAccessToken();
  const tld = getTld();
  const url = `https://payments.zoho.${tld}/api/v1/paymentsessions?account_id=${encodeURIComponent(
    config.ZOHO_PAY_ACCOUNT_ID
  )}`;

  const payload = {
    amount: Number(amount).toFixed(2),
    currency,
    description: description || 'Madras Grandma Coffee Order',
  };
  if (invoiceNumber) payload.invoice_number = invoiceNumber;
  if (Array.isArray(metaData) && metaData.length) payload.meta_data = metaData.slice(0, 5);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  const sessionId =
    data.payments_session_id || data.payments_session?.payments_session_id || '';
  if (!res.ok || !sessionId) {
    throw new ApiError(
      502,
      data.message || data.error?.message || 'Could not initialize Zoho payment session'
    );
  }
  return { paymentsSessionId: sessionId, raw: data };
}

async function fetchPaymentSession(paymentsSessionId) {
  const token = await getAccessToken();
  const tld = getTld();
  const url = `https://payments.zoho.${tld}/api/v1/paymentsessions/${encodeURIComponent(
    paymentsSessionId
  )}?account_id=${encodeURIComponent(config.ZOHO_PAY_ACCOUNT_ID)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Zoho-oauthtoken ${token}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new ApiError(502, data.message || 'Could not verify Zoho payment session');
  }
  return data.payments_session || data;
}

function verifyWidgetSignature(paymentId, paymentsSessionId, receivedSignature) {
  if (!config.ZOHO_PAY_SIGNING_KEY) return true;
  if (!paymentId || !paymentsSessionId || !receivedSignature) return false;

  const expected = crypto
    .createHmac('sha256', config.ZOHO_PAY_SIGNING_KEY)
    .update(`${paymentId}|${paymentsSessionId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(receivedSignature), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = {
  isZohoPayConfigured,
  createPaymentSession,
  fetchPaymentSession,
  verifyWidgetSignature,
};

