import mongoose from 'mongoose';
import { BUDGET_CATEGORIES } from '../constants/expenseCategories.js';

const categoryLimitSchema = new mongoose.Schema({
  category: { type: String, enum: BUDGET_CATEGORIES, required: true },
  limit: { type: Number, required: true, min: 0.01 },
}, { _id: false });

const budgetSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  month: {
    type: String,
    required: true,
    match: /^\d{4}-(0[1-9]|1[0-2])$/,
  },
  overallLimit: { type: Number, required: true, min: 0.01 },
  alertThreshold: { type: Number, required: true, min: 1, max: 99, default: 80 },
  categoryLimits: { type: [categoryLimitSchema], default: [] },
}, { timestamps: true });

budgetSchema.index({ userId: 1, month: 1 }, { unique: true });

export default mongoose.models.Budget || mongoose.model('Budget', budgetSchema);
