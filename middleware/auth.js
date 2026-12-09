const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { config } = require('../config/env');
const { asyncHandler, ApiError } = require('./errorHandler');

const optionalAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.get('authorization') || '';
  const bearer = /^Bearer\s+/i.test(authHeader) ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
  const queryToken = req.method === 'GET' && typeof req.query?.token === 'string' ? req.query.token : '';
  const token = bearer || req.cookies?.mg_session || queryToken;
  if (token) {
    try {
      const payload = jwt.verify(token, config.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'madras-grandma',
        audience: 'store',
      });
      const u = await User.findById(payload.sub);
      if (u?.active) {
        req.user = {
          id: String(u._id),
          name: u.name,
          email: u.email,
          role: u.role,
          customerId: u.customerId,
        };
      }
    } catch {
      /* An invalid cookie grants no identity. */
    }
  }
  next();
});

const requireAuth = (req, _res, next) => {
  if (req.user) {
    next();
  } else {
    next(new ApiError(401, 'Sign in to continue'));
  }
};

const allowRoles = (...roles) => (req, _res, next) => {
  if (req.user && roles.includes(req.user.role)) {
    next();
  } else {
    next(new ApiError(403, 'Your role cannot perform this action'));
  }
};

const managerRoles = ['Super Admin', 'HR'];

module.exports = {
  optionalAuth,
  requireAuth,
  allowRoles,
  managerRoles,
};

