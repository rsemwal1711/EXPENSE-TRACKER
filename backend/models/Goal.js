import mongoose from 'mongoose';

const goalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  targetAmount: { type: Number, required: true, min: 0.01 },
  savedAmount: { type: Number, required: true, min: 0, default: 0 },
  deadline: { type: String, default: '' },
  status: { type: String, enum: ['active', 'completed'], default: 'active', index: true },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

goalSchema.index({ userId: 1, status: 1, createdAt: -1 });

export default mongoose.models.Goal || mongoose.model('Goal', goalSchema);
