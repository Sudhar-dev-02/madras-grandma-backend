const mongoose = require('mongoose');
const { Schema } = mongoose;

const auditLogSchema = new Schema(
  {
    actorId: String,
    action: String,
    subject: String,
    details: Schema.Types.Mixed,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

