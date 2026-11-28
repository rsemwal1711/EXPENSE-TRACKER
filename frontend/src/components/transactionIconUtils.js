const categoryIcons = {
  grocery: 'groceries',
  electronics: 'laptop',
  food: 'food',
  transport: 'car',
  entertainment: 'television',
  utilities: 'water',
  healthcare: 'health',
  education: 'book',
  shopping: 'bag',
  salary: 'income',
  rent: 'wallet',
  bills: 'water',
  subscriptions: 'wallet',
  investments: 'chart',
  other: 'wallet',
};

const titleIcons = [
  [/\bwatch\b/i, 'watch'],
  [/\b(fridge|refrigerator)\b/i, 'fridge'],
  [/\b(tv|television)\b/i, 'television'],
  [/\b(laptop|computer)\b/i, 'laptop'],
  [/\b(phone|mobile|smartphone)\b/i, 'phone'],
  [/\b(card|credit|debit|payment)\b/i, 'card'],
  [/\b(water|electricity|utility)\b/i, 'water'],
  [/\b(dry fruits?|fruits?|vegetables?|grocery)\b/i, 'groceries'],
  [/\b(stock|shares?|market|investment)\b/i, 'chart'],
  [/\b(car|fuel|petrol|cab|transport)\b/i, 'car'],
  [/\b(health|medicine|medical|pharmacy)\b/i, 'health'],
  [/\b(education|book|school|course)\b/i, 'book'],
  [/\b(food|restaurant|meal|dining)\b/i, 'food'],
  [/\b(shop|shopping|bag)\b/i, 'bag'],
];

export const resolveTransactionIcon = (title, category, type) => {
  if (type === 'income') return 'income';

  const titleIcon = titleIcons.find(([pattern]) => pattern.test(title || ''));
  if (titleIcon) return titleIcon[1];

  return categoryIcons[String(category || '').toLowerCase()] || 'wallet';
};
