// categorize.js
// Rule-based categorization engine.
// Resolution order: exact merchant match -> keyword match (by priority desc) -> Uncategorized.
//
// This module is storage-agnostic: pass in the loaded rules (from the category_rules table)
// and it returns a category name/id. Wire this up to StorageService in your app.

/**
 * @param {object} txn - ParsedTransaction (see docs/API_DESIGN.md)
 * @param {Array} rules - array of { matchType, matchValue, categoryId, priority }
 * @param {number} fallbackCategoryId - id of the 'Uncategorized' category
 * @returns {number} categoryId
 */
function categorize(txn, rules, fallbackCategoryId) {
  const searchText = [txn.merchant, txn.transferType]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  // 1. Exact merchant match (highest confidence)
  const exactMatch = rules.find(
    (r) => r.matchType === 'exact_merchant' && txn.merchant &&
      r.matchValue.toUpperCase() === txn.merchant.toUpperCase()
  );
  if (exactMatch) return exactMatch.categoryId;

  // 2. Keyword match, highest priority first
  const keywordRules = rules
    .filter((r) => r.matchType === 'keyword')
    .sort((a, b) => b.priority - a.priority);

  for (const rule of keywordRules) {
    if (searchText.includes(rule.matchValue.toUpperCase())) {
      return rule.categoryId;
    }
  }

  // 3. Fallback
  return fallbackCategoryId;
}

module.exports = { categorize };
