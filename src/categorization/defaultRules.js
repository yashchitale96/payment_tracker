// defaultRules.js
// Seed keyword rules for auto-categorization. Extend this as you notice new merchants.
// 'priority' — higher runs first; exact_merchant rules should generally outrank keyword rules.

const DEFAULT_RULES = [
  // Fuel
  { matchType: 'keyword', matchValue: 'CNG', category: 'Fuel', priority: 10 },
  { matchType: 'keyword', matchValue: 'PETROL', category: 'Fuel', priority: 10 },
  { matchType: 'keyword', matchValue: 'FUEL', category: 'Fuel', priority: 10 },
  { matchType: 'keyword', matchValue: 'HP PETROL', category: 'Fuel', priority: 10 },
  { matchType: 'keyword', matchValue: 'INDIAN OIL', category: 'Fuel', priority: 10 },

  // Food
  { matchType: 'keyword', matchValue: 'SWIGGY', category: 'Food', priority: 10 },
  { matchType: 'keyword', matchValue: 'ZOMATO', category: 'Food', priority: 10 },
  { matchType: 'keyword', matchValue: 'RESTAURANT', category: 'Food', priority: 5 },
  { matchType: 'keyword', matchValue: 'CAFE', category: 'Food', priority: 5 },
  { matchType: 'keyword', matchValue: 'HOTEL', category: 'Food', priority: 3 },

  // Groceries
  { matchType: 'keyword', matchValue: 'BIGBASKET', category: 'Groceries', priority: 10 },
  { matchType: 'keyword', matchValue: 'BLINKIT', category: 'Groceries', priority: 10 },
  { matchType: 'keyword', matchValue: 'ZEPTO', category: 'Groceries', priority: 10 },
  { matchType: 'keyword', matchValue: 'DMART', category: 'Groceries', priority: 10 },
  { matchType: 'keyword', matchValue: 'KIRANA', category: 'Groceries', priority: 5 },

  // Shopping
  { matchType: 'keyword', matchValue: 'AMAZON', category: 'Shopping', priority: 10 },
  { matchType: 'keyword', matchValue: 'FLIPKART', category: 'Shopping', priority: 10 },
  { matchType: 'keyword', matchValue: 'MYNTRA', category: 'Shopping', priority: 10 },

  // Entertainment
  { matchType: 'keyword', matchValue: 'NETFLIX', category: 'Entertainment', priority: 10 },
  { matchType: 'keyword', matchValue: 'PVR', category: 'Entertainment', priority: 10 },
  { matchType: 'keyword', matchValue: 'BOOKMYSHOW', category: 'Entertainment', priority: 10 },

  // Bills & Utilities
  { matchType: 'keyword', matchValue: 'ELECTRICITY', category: 'Bills & Utilities', priority: 10 },
  { matchType: 'keyword', matchValue: 'RECHARGE', category: 'Bills & Utilities', priority: 8 },
  { matchType: 'keyword', matchValue: 'BROADBAND', category: 'Bills & Utilities', priority: 8 },

  // Health
  { matchType: 'keyword', matchValue: 'PHARMACY', category: 'Health', priority: 10 },
  { matchType: 'keyword', matchValue: 'MEDICAL', category: 'Health', priority: 8 },
  { matchType: 'keyword', matchValue: 'HOSPITAL', category: 'Health', priority: 10 },

  // Transfers — applies when merchant is null (NEFT/IMPS with no merchant field)
  { matchType: 'keyword', matchValue: 'NEFT', category: 'Transfer', priority: 5 },
  { matchType: 'keyword', matchValue: 'IMPS', category: 'Transfer', priority: 5 },
];

module.exports = { DEFAULT_RULES };
