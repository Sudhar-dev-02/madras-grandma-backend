const { config } = require('../config/env');
const { ApiError } = require('./errorHandler');

function getAllowedOrigins() {
  const list = String(config.APP_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      try {
        return new URL(s).origin;
      } catch {
        return s;
      }
    });
  if (config.NODE_ENV !== 'production') {
    list.push('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000');
  }
  return new Set(list);
}

const checkOrigin = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const allowedOrigins = getAllowedOrigins();
  const origin = req.get('origin');
  if (origin) {
    if (!allowedOrigins.has(origin)) {
      return next(new ApiError(403, 'Origin not allowed'));
    }
    return next();
  }
  if (req.get('sec-fetch-site') === 'cross-site') {
    return next(new ApiError(403, 'Cross-site writes are blocked'));
  }
  next();
};

module.exports = { checkOrigin, getAllowedOrigins };
