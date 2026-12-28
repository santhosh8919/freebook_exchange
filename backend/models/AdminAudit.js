import mongoose from 'mongoose';

const adminAuditSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: String, required: true },
  details: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('AdminAudit', adminAuditSchema);
