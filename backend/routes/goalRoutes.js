import express from 'express';
import {
  addGoalContribution,
  createGoal,
  deleteGoal,
  getGoals,
  updateGoal,
} from '../controllers/goalController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticateToken);
router.get('/', getGoals);
router.post('/', createGoal);
router.put('/:goalId', updateGoal);
router.post('/:goalId/contributions', addGoalContribution);
router.delete('/:goalId', deleteGoal);

export default router;
