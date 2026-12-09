const { z } = require('zod');
const bcrypt = require('bcryptjs');
const { AuditLog, User } = require('../models');
const { nextId } = require('../utils/ids');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');

const staffRoles = ['Staff', 'HR', 'Super Admin'];

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(150).transform((v) => v.toLowerCase()),
  password: z.string().min(6).max(128),
  role: z.enum(staffRoles).default('Staff'),
});

const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(staffRoles).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6).max(128).optional(),
});

function serializeStaff(u) {
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    customerId: u.customerId,
    createdAt: u.createdAt,
  };
}

const getAccess = (req, res) => {
  res.json({
    role: req.user.role,
    isOwner: req.user.role === 'Super Admin',
    name: req.user.name,
  });
};

const getAuditLogs = asyncHandler(async (_req, res) => {
  const entries = await AuditLog.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json({ entries });
});

const getStaff = asyncHandler(async (_req, res) => {
  const staff = await User.find({ role: { $ne: 'Customer' } })
    .select('name email role active customerId createdAt')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ staff });
});

const createStaff = asyncHandler(async (req, res) => {
  const v = createStaffSchema.parse(req.body);
  if (await User.exists({ email: v.email })) {
    throw new ApiError(409, 'An account with this email already exists');
  }
  const u = await User.create({
    name: v.name,
    email: v.email,
    role: v.role,
    passwordHash: await bcrypt.hash(v.password, 12),
    customerId: await nextId('customer', 'MG-CUS-'),
    active: true,
  });
  await AuditLog.create({
    actorId: req.user.id,
    action: 'staff.create',
    subject: String(u._id),
    details: { email: u.email, role: u.role },
  });
  res.status(201).json({ staff: serializeStaff(u) });
});

const updateStaff = asyncHandler(async (req, res) => {
  const v = updateStaffSchema.parse(req.body);
  const u = await User.findById(req.params.id);
  if (!u || u.role === 'Customer') {
    throw new ApiError(404, 'Staff member not found');
  }
  const isSelf = String(u._id) === String(req.user.id);
  if (isSelf && v.active === false) {
    throw new ApiError(400, 'You cannot disable your own account');
  }
  if (isSelf && v.role && v.role !== 'Super Admin') {
    throw new ApiError(400, 'You cannot change your own role');
  }
  if (v.name !== undefined) u.name = v.name;
  if (v.role !== undefined) u.role = v.role;
  if (v.active !== undefined) u.active = v.active;
  if (v.password) u.passwordHash = await bcrypt.hash(v.password, 12);
  await u.save();
  await AuditLog.create({
    actorId: req.user.id,
    action: 'staff.update',
    subject: String(u._id),
    details: { role: u.role, active: u.active },
  });
  res.json({ staff: serializeStaff(u) });
});

const deleteStaff = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user.id)) {
    throw new ApiError(400, 'You cannot delete your own account');
  }
  const u = await User.findOneAndDelete({ _id: req.params.id, role: { $ne: 'Customer' } });
  if (!u) {
    throw new ApiError(404, 'Staff member not found');
  }
  await AuditLog.create({
    actorId: req.user.id,
    action: 'staff.delete',
    subject: String(req.params.id),
    details: { email: u.email, role: u.role },
  });
  res.json({ ok: true });
});

module.exports = {
  getAccess,
  getAuditLogs,
  getStaff,
  createStaff,
  updateStaff,
  deleteStaff,
};

