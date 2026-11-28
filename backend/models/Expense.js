import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../constants/expenseCategories.js';

const expenseSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  amount: { type: Number, required: true },
  date: { type: String, required: true },
  type: {
    type: String,
    enum: ['expense', 'income'],
    default: 'expense'
  },
  expenseType: {
    type: String,
    enum: EXPENSE_CATEGORIES,
    default: 'other'
  },
  recurringRuleId: { type: mongoose.Schema.Types.ObjectId, ref: 'RecurringTransaction' },
  recurringOccurrenceId: { type: String },
}, { timestamps: true });

expenseSchema.index(
  { recurringOccurrenceId: 1 },
  {
    unique: true,
    partialFilterExpression: { recurringOccurrenceId: { $type: 'string' } },
    name: 'unique_recurring_occurrence',
  },
);

export default mongoose.model('Expense', expenseSchema);