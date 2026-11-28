import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGoal = vi.hoisted(() => ({
  find: vi.fn(),
  create: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
}));

vi.mock('../models/Goal.js', () => ({ default: mockGoal }));

const {
  addGoalContribution,
  createGoal,
  getGoals,
} = await import('../controllers/goalController.js');

const makeResponse = () => {
  const response = {};
  response.status = vi.fn().mockReturnValue(response);
  response.json = vi.fn().mockReturnValue(response);
  return response;
};

const makeRequest = ({ body = {}, goalId = 'goal-id' } = {}) => {
  const emit = vi.fn();
  const io = { to: vi.fn(() => ({ emit })) };
  return {
    body,
    params: { goalId },
    user: { id: 'user-id' },
    app: { get: vi.fn(() => io) },
    io,
    emit,
  };
};

beforeEach(() => vi.clearAllMocks());

describe('goal persistence', () => {
  it('creates a goal for the authenticated user and emits the remaining amount', async () => {
    const goal = {
      _id: 'goal-id',
      name: 'Cricket bat',
      targetAmount: 5000,
      savedAmount: 1200,
      status: 'active',
    };
    mockGoal.create.mockResolvedValue(goal);
    const req = makeRequest({
      body: { name: ' Cricket bat ', targetAmount: 5000, savedAmount: 1200 },
    });
    const res = makeResponse();

    await createGoal(req, res);

    expect(mockGoal.create).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'user-id',
      name: 'Cricket bat',
      targetAmount: 5000,
      savedAmount: 1200,
      status: 'active',
    }));
    expect(req.io.to).toHaveBeenCalledWith('user:user-id');
    expect(req.emit).toHaveBeenCalledWith('goal:updated', {
      action: 'created',
      goal,
      remainingAmount: 3800,
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ goal, remainingAmount: 3800 });
  });

  it('moves a fully funded goal into completed history on contribution', async () => {
    const currentGoal = {
      _id: 'goal-id',
      targetAmount: 5000,
      savedAmount: 4500,
    };
    const completedGoal = {
      ...currentGoal,
      savedAmount: 5000,
      status: 'completed',
    };
    mockGoal.findOne.mockResolvedValue(currentGoal);
    mockGoal.findOneAndUpdate.mockResolvedValue(completedGoal);
    const req = makeRequest({ body: { amount: 500 } });
    const res = makeResponse();

    await addGoalContribution(req, res);

    expect(mockGoal.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-id', savedAmount: 4500, status: 'active' }),
      expect.objectContaining({
        $inc: { savedAmount: 500 },
        $set: expect.objectContaining({ status: 'completed' }),
      }),
      { new: true, runValidators: true },
    );
    expect(req.emit).toHaveBeenCalledWith('goal:updated', {
      action: 'completed',
      goal: completedGoal,
      remainingAmount: 0,
    });
    expect(res.json).toHaveBeenCalledWith({ goal: completedGoal, remainingAmount: 0 });
  });

  it('rejects contributions larger than the remaining goal amount', async () => {
    mockGoal.findOne.mockResolvedValue({ targetAmount: 5000, savedAmount: 4500 });
    const req = makeRequest({ body: { amount: 501 } });
    const res = makeResponse();

    await addGoalContribution(req, res);

    expect(mockGoal.findOneAndUpdate).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringContaining('remaining'),
    }));
  });

  it('handles paise precision when a contribution completes a goal', async () => {
    const currentGoal = { _id: 'goal-id', targetAmount: 0.3, savedAmount: 0.1 };
    const completedGoal = { ...currentGoal, savedAmount: 0.3, status: 'completed' };
    mockGoal.findOne.mockResolvedValue(currentGoal);
    mockGoal.findOneAndUpdate.mockResolvedValue(completedGoal);
    const req = makeRequest({ body: { amount: 0.2 } });
    const res = makeResponse();

    await addGoalContribution(req, res);

    expect(mockGoal.findOneAndUpdate).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ $inc: { savedAmount: 0.2 } }),
      expect.any(Object),
    );
    expect(res.json).toHaveBeenCalledWith({ goal: completedGoal, remainingAmount: 0 });
  });

  it('returns active and completed goals separately for the current user', async () => {
    const goals = [
      { _id: 'active', status: 'active' },
      { _id: 'completed', status: 'completed' },
    ];
    const sort = vi.fn().mockResolvedValue(goals);
    mockGoal.find.mockReturnValue({ sort });
    const req = makeRequest();
    const res = makeResponse();

    await getGoals(req, res);

    expect(mockGoal.find).toHaveBeenCalledWith({ userId: 'user-id' });
    expect(res.json).toHaveBeenCalledWith({
      activeGoals: [goals[0]],
      completedGoals: [goals[1]],
    });
  });
});
