import Goal from '../models/Goal.js';

const emitGoalUpdate = (req, goal, action, remainingAmount = 0) => {
  const io = req.app.get('io');
  if (!io) return;

  io.to(`user:${req.user.id}`).emit('goal:updated', {
    action,
    goal,
    remainingAmount,
  });
};

const validAmount = (value) => Number.isFinite(Number(value)) && Number(value) > 0;
const normalizeMoney = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : amount;
};
const toMinorUnits = (value) => Math.round(Number(value) * 100);
const fromMinorUnits = (value) => value / 100;

export const getGoals = async (req, res) => {
  try {
    const goals = await Goal.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({
      activeGoals: goals.filter(goal => goal.status === 'active'),
      completedGoals: goals.filter(goal => goal.status === 'completed'),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createGoal = async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const targetAmount = normalizeMoney(body.targetAmount);
  const savedAmount = body.savedAmount === undefined ? 0 : normalizeMoney(body.savedAmount);
  const deadline = typeof body.deadline === 'string' ? body.deadline : '';

  if (!name || name.length > 80 || !Number.isFinite(targetAmount) || targetAmount <= 0) {
    return res.status(400).json({ message: 'Enter a goal name and a target greater than zero.' });
  }
  if (!Number.isFinite(savedAmount) || savedAmount < 0 || savedAmount > targetAmount) {
    return res.status(400).json({ message: 'Saved amount must be between zero and the target.' });
  }

  const completed = savedAmount >= targetAmount;

  try {
    const goal = await Goal.create({
      userId: req.user.id,
      name,
      targetAmount,
      savedAmount,
      deadline,
      status: completed ? 'completed' : 'active',
      completedAt: completed ? new Date() : null,
    });
    const remainingAmount = Math.max(0, targetAmount - savedAmount);
    emitGoalUpdate(req, goal, 'created', remainingAmount);
    res.status(201).json({ goal, remainingAmount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateGoal = async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const targetAmount = normalizeMoney(body.targetAmount);
  const deadline = typeof body.deadline === 'string' ? body.deadline : '';

  if (!name || name.length > 80 || !Number.isFinite(targetAmount) || targetAmount <= 0) {
    return res.status(400).json({ message: 'Enter a goal name and a target greater than zero.' });
  }

  try {
    const goal = await Goal.findOne({ _id: req.params.goalId, userId: req.user.id, status: 'active' });
    if (!goal) return res.status(404).json({ message: 'Active goal not found.' });
    if (targetAmount < goal.savedAmount) {
      return res.status(400).json({ message: 'Target cannot be lower than the amount already saved.' });
    }

    goal.name = name;
    goal.targetAmount = targetAmount;
    goal.deadline = deadline;
    if (goal.savedAmount >= targetAmount) {
      goal.status = 'completed';
      goal.completedAt = new Date();
    }
    await goal.save();

    const remainingAmount = Math.max(0, targetAmount - goal.savedAmount);
    emitGoalUpdate(req, goal, 'updated', remainingAmount);
    res.json({ goal, remainingAmount });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addGoalContribution = async (req, res) => {
  const requestedAmount = Number(req.body?.amount);
  if (!validAmount(requestedAmount)) {
    return res.status(400).json({ message: 'Contribution must be greater than zero.' });
  }
  const amount = normalizeMoney(requestedAmount);
  if (amount <= 0) {
    return res.status(400).json({ message: 'Contribution must be at least ₹0.01.' });
  }

  try {
    const currentGoal = await Goal.findOne({
      _id: req.params.goalId,
      userId: req.user.id,
      status: 'active',
    });
    if (!currentGoal) return res.status(404).json({ message: 'Active goal not found.' });

    const remainingMinorUnits = toMinorUnits(currentGoal.targetAmount) - toMinorUnits(currentGoal.savedAmount);
    const amountMinorUnits = toMinorUnits(amount);
    if (amountMinorUnits > remainingMinorUnits) {
      return res.status(400).json({
        message: `Contribution cannot exceed the remaining ₹${fromMinorUnits(remainingMinorUnits).toLocaleString('en-IN')}.`,
      });
    }

    const completesGoal = amountMinorUnits === remainingMinorUnits;
    const goal = await Goal.findOneAndUpdate(
      {
        _id: currentGoal._id,
        userId: req.user.id,
        status: 'active',
        targetAmount: currentGoal.targetAmount,
        savedAmount: currentGoal.savedAmount,
      },
      {
        $inc: { savedAmount: amount },
        ...(completesGoal ? { $set: { status: 'completed', completedAt: new Date() } } : {}),
      },
      { new: true, runValidators: true },
    );

    if (!goal) {
      return res.status(409).json({ message: 'Goal progress changed. Refresh and try again.' });
    }

    const leftToSave = fromMinorUnits(Math.max(
      0,
      toMinorUnits(goal.targetAmount) - toMinorUnits(goal.savedAmount),
    ));
    emitGoalUpdate(req, goal, goal.status === 'completed' ? 'completed' : 'contributed', leftToSave);
    res.json({ goal, remainingAmount: leftToSave });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteGoal = async (req, res) => {
  try {
    const goal = await Goal.findOneAndDelete({
      _id: req.params.goalId,
      userId: req.user.id,
      status: 'active',
    });
    if (!goal) return res.status(404).json({ message: 'Active goal not found.' });

    emitGoalUpdate(req, goal, 'deleted');
    res.json({ message: 'Goal deleted.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
