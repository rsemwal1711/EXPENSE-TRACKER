import express from 'express';
import {
  deleteMonthlyBudget,
  getMonthlyBudget,
  saveMonthlyBudget,
} from '../controllers/budgetController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticateToken);
router.get('/:month', getMonthlyBudget);
router.put('/:month', saveMonthlyBudget);
router.delete('/:month', deleteMonthlyBudget);

export default router;
