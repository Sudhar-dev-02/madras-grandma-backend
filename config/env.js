const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config();

const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT, 10) || 5000,
  APP_ORIGIN: process.env.APP_ORIGIN || 'http://localhost:5173',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/madras-grandma',
  JWT_SECRET: process.env.JWT_SECRET || 'madras-grandma-super-secret-key-at-least-32-chars-long-12345',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  UPLOAD_DIR: process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'),
  ADMIN_NAME: process.env.ADMIN_NAME || 'Super Admin',
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',
  ZOHO_PAY_DOMAIN: (process.env.ZOHO_PAY_DOMAIN || 'IN').trim().toUpperCase(),
  ZOHO_PAY_TEST_MODE: process.env.ZOHO_PAY_TEST_MODE !== 'false',
  ZOHO_PAY_ACCOUNT_ID: (process.env.ZOHO_PAY_ACCOUNT_ID || '').trim(),
  ZOHO_PAY_API_KEY: (process.env.ZOHO_PAY_API_KEY || '').trim(),
  ZOHO_PAY_SIGNING_KEY: (process.env.ZOHO_PAY_SIGNING_KEY || '').trim(),
  ZOHO_PAY_CLIENT_ID: (process.env.ZOHO_PAY_CLIENT_ID || '').trim(),
  ZOHO_PAY_CLIENT_SECRET: (process.env.ZOHO_PAY_CLIENT_SECRET || '').trim(),
  ZOHO_PAY_REFRESH_TOKEN: (process.env.ZOHO_PAY_REFRESH_TOKEN || '').trim(),
};

module.exports = { config };

