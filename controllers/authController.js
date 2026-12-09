const { z } = require('zod');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { User } = require('../models');
const { nextId } = require('../utils/ids');
const { config } = require('../config/env');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');

const credentialsSchema = z.object({
  email: z
    .string()
    .email()
    .max(150)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(6).max(128),
});

function session(res, u) {
  res.cookie(
    'mg_session',
    jwt.sign({}, config.JWT_SECRET, {
      subject: String(u._id),
      expiresIn: '8h',
      algorithm: 'HS256',
      issuer: 'madras-grandma',
      audience: 'store',
    }),
    {
      httpOnly: true,
      secure: config.NODE_ENV === 'production',
      sameSite: config.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/',
      maxAge: 8 * 3600000,
    }
  );
  return res.json({
    ok: true,
    redirect: u.role === 'Customer' ? '/' : '/admin',
    user: { name: u.name, email: u.email, role: u.role, customerId: u.customerId },
  });
}

const getMe = (req, res) => {
  res.json({ user: req.user || null, googleEnabled: !!config.GOOGLE_CLIENT_ID });
};

const login = asyncHandler(async (req, res) => {
  const v = credentialsSchema.parse(req.body);
  const u = await User.findOne({ email: v.email }).select('+passwordHash');
  if (!u?.active || !u.passwordHash || !(await bcrypt.compare(v.password, u.passwordHash))) {
    throw new ApiError(401, 'Email or password is incorrect');
  }
  return session(res, u);
});

const register = asyncHandler(async (req, res) => {
  const v = credentialsSchema
    .extend({ name: z.string().trim().min(2).max(100) })
    .parse(req.body);
  if (await User.exists({ email: v.email })) {
    throw new ApiError(409, 'An account with this email already exists. Please sign in.');
  }
  const customerId = await nextId('customer', 'MG-CUS-');
  const u = await User.create({
    name: v.name,
    email: v.email,
    passwordHash: await bcrypt.hash(v.password, 12),
    customerId,
    role: 'Customer',
  });
  return session(res, u);
});

const google = asyncHandler(async (req, res) => {
  if (!config.GOOGLE_CLIENT_ID) {
    throw new ApiError(503, 'Google sign-in is not configured');
  }
  const { credential } = z
    .object({ credential: z.string().min(20).max(10000) })
    .parse(req.body);
  let p;
  try {
    const ticket = await new OAuth2Client(config.GOOGLE_CLIENT_ID).verifyIdToken({
      idToken: credential,
      audience: config.GOOGLE_CLIENT_ID,
    });
    p = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Google identity could not be verified');
  }
  if (!p?.email || !p.email_verified) {
    throw new ApiError(401, 'A verified Google email is required');
  }
  let u = await User.findOne({ googleSub: p.sub });
  if (!u) {
    if (await User.exists({ email: p.email.toLowerCase() })) {
      throw new ApiError(
        409,
        'This email already has an account. Sign in with its existing password; staff accounts cannot be linked automatically.'
      );
    }
    u = await User.create({
      name: p.name || p.email,
      email: p.email,
      googleSub: p.sub,
      customerId: await nextId('customer', 'MG-CUS-'),
      role: 'Customer',
    });
  }
  if (!u.active) {
    throw new ApiError(403, 'Account disabled');
  }
  return session(res, u);
});

const logout = (_req, res) => {
  res.clearCookie('mg_session', {
    path: '/',
    httpOnly: true,
    sameSite: config.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: config.NODE_ENV === 'production',
  });
  res.json({ ok: true });
};

async function ensureDefaultAdmin() {
  if (!config.ADMIN_EMAIL || !config.ADMIN_PASSWORD) return;
  const existing = await User.findOne({ email: config.ADMIN_EMAIL }).select('+passwordHash');
  if (!existing) {
    await User.create({
      name: config.ADMIN_NAME || 'Super Admin',
      email: config.ADMIN_EMAIL,
      role: 'Super Admin',
      passwordHash: await bcrypt.hash(config.ADMIN_PASSWORD, 12),
      customerId: await nextId('customer', 'MG-CUS-'),
      active: true,
    });
    return;
  }
  let dirty = false;
  if (existing.role !== 'Super Admin') {
    existing.role = 'Super Admin';
    dirty = true;
  }
  if (!existing.active) {
    existing.active = true;
    dirty = true;
  }
  if (!existing.passwordHash || !(await bcrypt.compare(config.ADMIN_PASSWORD, existing.passwordHash))) {
    existing.passwordHash = await bcrypt.hash(config.ADMIN_PASSWORD, 12);
    dirty = true;
  }
  if (dirty) await existing.save();
}

module.exports = {
  getMe,
  login,
  register,
  google,
  logout,
  ensureDefaultAdmin,
};

