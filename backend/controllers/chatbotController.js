import Expense from '../models/Expense.js';

const WEBSITE_GUIDE = `
TrackMyCash website guide:
- Overview: dashboard shows balance, income, expenses, monthly totals, recent activity, and savings goals.
- Transactions: open Transactions in the sidebar. Use Add Transaction to enter title, amount, date, type, and category. Existing rows can be edited or deleted.
- Analytics: open Analytics to review income versus expense trends and category breakdowns.
- Budgets: open Budgets to set an overall monthly limit and optional category limits. Budget progress and remaining amounts appear on the page.
- Goals: open Goals to create a savings target, add saved amounts, edit goals, and track completed goals.
- Receipts: open Receipts to upload, view, or remove receipt files associated with financial records.
- Recurring transactions: open the recurring transaction feature from Transactions to schedule repeating income or expenses.
- Settings: open Settings to update profile details, theme, currency, date format, notifications, and account data.
- Profile: users can update profile and profile picture from Settings.
- Navigation: the left sidebar opens each page. On mobile, use the hamburger menu.
`;

const toPlainExpense = (expense) => ({
  title: expense.title,
  amount: expense.amount,
  date: expense.date,
  type: expense.type,
  category: expense.expenseType,
});

const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export const answerChatbotQuestion = async (req, res) => {
  try {
    const question = typeof req.body?.message === 'string'
      ? req.body.message.trim()
      : '';

    if (!question) {
      return res.status(400).json({ message: 'A chat message is required.' });
    }
    if (question.length > 1000) {
      return res.status(400).json({ message: 'Your question is too long.' });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        message: 'I currently have no knowledge about that.',
        code: 'CHATBOT_API_KEY_MISSING',
      });
    }

    const expenses = await Expense.find({ userId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .limit(250)
      .lean();

    const income = expenses
      .filter((expense) => expense.type === 'income')
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const expenseTotal = expenses
      .filter((expense) => expense.type !== 'income')
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    const prompt = `
You are TrackMyCash's assistant. Answer the user's question briefly and accurately.

Rules:
- Use only the supplied website guide and the current user's transaction context.
- Never invent transactions, totals, balances, dates, categories, or website features.
- Currency is Indian Rupees (INR), shown with the ₹ symbol.
- Do not provide professional financial advice; offer general information only.
- Do not claim you can add, edit, or delete transactions unless explaining how the user can do it.
- For website navigation questions, explain the exact page and button/menu location.
- If the answer is not present in the supplied context, say exactly: "I currently have no knowledge about that."

Website guide:
${WEBSITE_GUIDE}

Current user's financial summary:
- Record count: ${expenses.length}
- Total income: ₹${income}
- Total expenses: ₹${expenseTotal}
- Recorded balance: ₹${income - expenseTotal}

Current user's recent transactions (up to 250):
${JSON.stringify(expenses.map(toPlainExpense))}

User question:
${question}
`;

    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const endpoint =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}` +
      `:generateContent?key=${encodeURIComponent(apiKey)}`;

    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{ text: 'Answer as a helpful expense-tracking website assistant.' }],
      },
      contents: [{
        role: 'user',
        parts: [{ text: prompt }],
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 400,
      },
    });

    let response;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      });

      if (response.ok) break;

      const errorText = await response.text();
      console.error('Gemini chatbot error:', response.status, errorText);

      if ((response.status === 503 || response.status === 429) && attempt === 0) {
        await wait(750);
        continue;
      }

      if (response.status === 503 || response.status === 429) {
        return res.status(503).json({
          message: 'The chatbot is busy right now. Please try again in a moment.',
        });
      }

      return res.status(502).json({
        message: 'I currently have no knowledge about that.',
      });
    }

    const data = await response.json();
    const answer = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    return res.json({
      answer: answer || 'I currently have no knowledge about that.',
    });
  } catch (error) {
    console.error('Chatbot answer error:', error);
    return res.status(500).json({
      message: 'I currently have no knowledge about that.',
    });
  }
};
