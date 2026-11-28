import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../constants/expenseCategories.js';

const recurringTransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  amount: { type: Number, required: true, min: 0.01 },
  type: { type: String, required: true, enum: ['expense', 'income'] },
  expenseType: { type: String, required: true, enum: EXPENSE_CATEGORIES },
  frequency: { type: String, required: true, enum: ['daily', 'weekly', 'monthly', 'yearly'] },
  startDate: { type: String, required: true },
  dayOfMonth: { type: Number, min: 1, max: 31, default: null },
  endDate: { type: String, default: null },
  timeZone: { type: String, required: true, default: 'UTC' },
  nextRunDate: { type: String, default: null },
  status: { type: String, enum: ['active', 'paused', 'completed'], default: 'active' },
}, { timestamps: true });

recurringTransactionSchema.index({ status: 1, userId: 1 });

export default mongoose.model('RecurringTransaction', recurringTransactionSchema);
