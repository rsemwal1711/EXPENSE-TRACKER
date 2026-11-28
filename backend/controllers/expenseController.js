// import mongoose from 'mongoose';

// const User = mongoose.models.User || mongoose.model('User');

// export const getExpenses = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id);
//     if (!user) return res.status(404).json({ message: 'User not found' });
//     res.json(user.expenses || []);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// export const getExpenseById = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id);
//     if (!user) return res.status(404).json({ message: 'User not found' });
//     const expense = user.expenses.find(e => e._id == req.params.id);
//     if (!expense) return res.status(404).json({ message: 'Not found' });
//     res.json(expense);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// export const addExpense = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const expense = { _id: Date.now().toString(), ...req.body };
//     user.expenses.push(expense);

//     await user.save();

//     res.status(201).json({ expense });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// export const updateExpense = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const index = user.expenses.findIndex(e => e._id == req.params.id);
//     if (index === -1) return res.status(404).json({ message: 'Not found' });

//     user.expenses[index] = { ...user.expenses[index]._doc, ...req.body };

//     await user.save();

//     res.json({ expense: user.expenses[index] });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// export const deleteExpense = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id);
//     if (!user) return res.status(404).json({ message: 'User not found' });
//     user.expenses = user.expenses.filter(e => e._id != req.params.id);
//     await user.save();
//     res.json({ message: 'Deleted successfully' });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// export const getExpenseSummary = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const expenses = user.expenses || [];

//     const monthly = {};
//     expenses.forEach(({ date, type, amount }) => {
//       const month = date.slice(0, 7);
//       if (!monthly[month]) monthly[month] = { month, income: 0, expense: 0 };
//       monthly[month][type] += Number(amount);
//     });

//     const byCategory = {};
//     expenses
//       .filter(e => e.type === 'expense')
//       .forEach(({ expenseType, amount }) => {
//         byCategory[expenseType] = (byCategory[expenseType] || 0) + Number(amount);
//       });

//     res.json({
//       monthly: Object.values(monthly).sort((a, b) =>
//         a.month.localeCompare(b.month)
//       ),
//       byCategory: Object.entries(byCategory).map(([name, value]) => ({
//         name,
//         value
//       }))
//     });

//   } catch (err) {
//     console.error('Summary error:', err);
//     res.status(500).json({ message: err.message });
//   }
// };.





import Expense from '../models/Expense.js';
import { processDueRecurringTransactions } from '../services/recurringTransactionService.js';

export const getExpenses = async (req, res) => {
  try {
    await processDueRecurringTransactions(req.user.id);
    const expenses = await Expense.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// export const getExpenseById = async (req, res) => {
//   try {
//     const expense = await Expense.findOne({ _id: req.params.id, userId: req.user.id });
//     if (!expense) return res.status(404).json({ message: 'Not found' });
//     res.json(expense);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

export const getExpenseById = async (req, res) => {
  try {
    console.log('getExpenseById called');
    console.log('params.id:', req.params.id);
    console.log('user.id:', req.user.id);
    
    const expense = await Expense.findById(req.params.id);
    console.log('expense found:', expense);
    
    if (!expense) return res.status(404).json({ message: 'Not found' });
    res.json(expense);
  } catch (err) {
    console.error('getExpenseById error:', err);
    res.status(500).json({ message: err.message });
  }
};

export const addExpense = async (req, res) => {
  try {
    const { title, amount, date, type, expenseType } = req.body;
    const expense = await Expense.create({
      title,
      amount,
      date,
      type,
      expenseType,
      userId: req.user.id,
    });
    res.status(201).json({ expense });
  } catch (err) {
    console.error('addExpense error:', err);
    res.status(500).json({ message: err.message });
  }
};

export const updateExpense = async (req, res) => {
  try {
    const { title, amount, date, type, expenseType } = req.body;
    const changes = {};
    for (const [field, value] of Object.entries({ title, amount, date, type, expenseType })) {
      if (value !== undefined) changes[field] = value;
    }

    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: changes },
      { new: true, runValidators: true }
    );
    if (!expense) return res.status(404).json({ message: 'Not found' });

    res.json({ expense });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const deleteExpense = async (req, res) => {
  try {
    await Expense.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getExpenseSummary = async (req, res) => {
  try {
    const expenses = await Expense.find({ userId: req.user.id });

    const monthly = {};
    expenses.forEach(({ date, type, amount }) => {
      const month = date.slice(0, 7);
      if (!monthly[month]) monthly[month] = { month, income: 0, expense: 0 };
      monthly[month][type] += Number(amount);
    });

    const byCategory = {};
    expenses
      .filter(e => e.type === 'expense')
      .forEach(({ expenseType, amount }) => {
        byCategory[expenseType] = (byCategory[expenseType] || 0) + Number(amount);
      });

    res.json({
      monthly: Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month)),
      byCategory: Object.entries(byCategory).map(([name, value]) => ({ name, value }))
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};