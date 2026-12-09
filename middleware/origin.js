const { config } = require('../config/env');
const { ApiError } = require('./errorHandler');

const checkOrigin = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== new URL(config.APP_ORIGIN).origin && origin !== 'http://localhost:5173') {
    return next(new ApiError(403, 'Origin not allowed'));
  }
  if (req.get('sec-fetch-site') === 'cross-site') {
    return next(new ApiError(403, 'Cross-site writes are blocked'));
  }
  next();
};

module.exports = { checkOrigin };

