import express from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { answerChatbotQuestion } from '../controllers/chatbotController.js';

const router = express.Router();

router.post('/chatbot/message', authenticateToken, answerChatbotQuestion);

export default router;
