// queries.js
// Central place for all SQL statements. Nothing else in the app should write raw SQL —
// go through StorageService/AggregationService, which call into these functions.
//
// Written against expo-sqlite's promise-based API (db.execAsync / db.getAllAsync / db.runAsync).
// Adjust slightly if using react-native-sqlite-storage instead (callback/promise style differs).

/**
 * @param {import('expo-sqlite').SQLiteDatabase} db
 */

// ---------- Writes ----------

async function insertRawSms(db, sms, bodyHash, parseStatus, parsedTxnId = null) {
  const result = await db.runAsync(
    `INSERT INTO raw_sms_log (sender, body, body_hash, received_at, parse_status, parsed_txn_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [sms.sender, sms.body, bodyHash, sms.receivedAt, parseStatus, parsedTxnId]
  );
  return result.lastInsertRowId;
}

async function isSmsAlreadyProcessed(db, bodyHash) {
  const row = await db.getFirstAsync(
    `SELECT id FROM raw_sms_log WHERE body_hash = ?`,
    [bodyHash]
  );
  return !!row;
}

async function isDuplicateTransaction(db, bankName, refNo) {
  const row = await db.getFirstAsync(
    `SELECT id FROM transactions WHERE bank_name = ? AND ref_no = ?`,
    [bankName, refNo]
  );
  return !!row;
}

async function insertTransaction(db, txn, categoryId, rawSmsLogId, accountId) {
  const result = await db.runAsync(
    `INSERT INTO transactions
      (account_id, bank_name, type, amount, merchant, transfer_type, ref_no,
       category_id, txn_date, txn_time, balance_after, raw_sms_log_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      accountId,
      txn.bank,
      txn.type,
      txn.amount,
      txn.merchant,
      txn.transferType,
      txn.refNo,
      categoryId,
      txn.txnDate,
      txn.txnTime,
      txn.balanceAfter,
      rawSmsLogId,
    ]
  );
  return result.lastInsertRowId;
}

async function updateTransactionCategory(db, txnId, categoryId) {
  await db.runAsync(
    `UPDATE transactions SET category_id = ? WHERE id = ?`,
    [categoryId, txnId]
  );
}

// ---------- Reads: transaction lists ----------

async function listTransactions(db, filter = {}) {
  const clauses = [];
  const params = [];

  if (filter.fromDate) {
    clauses.push('txn_date >= ?');
    params.push(filter.fromDate);
  }
  if (filter.toDate) {
    clauses.push('txn_date <= ?');
    params.push(filter.toDate);
  }
  if (filter.categoryId) {
    clauses.push('category_id = ?');
    params.push(filter.categoryId);
  }
  if (filter.bank) {
    clauses.push('bank_name = ?');
    params.push(filter.bank);
  }
  if (filter.type) {
    clauses.push('type = ?');
    params.push(filter.type);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.getAllAsync(
    `SELECT * FROM transactions ${where} ORDER BY txn_date DESC, txn_time DESC`,
    params
  );
}

async function listUncategorized(db) {
  return db.getAllAsync(
    `SELECT t.* FROM transactions t
     JOIN categories c ON t.category_id = c.id
     WHERE c.name = 'Uncategorized'
     ORDER BY t.txn_date DESC`
  );
}

async function listFailedParses(db) {
  return db.getAllAsync(
    `SELECT * FROM raw_sms_log WHERE parse_status = 'failed' ORDER BY received_at DESC`
  );
}

// ---------- Reads: aggregation ----------

async function getDailySpend(db, date) {
  const row = await db.getFirstAsync(
    `SELECT total_spent FROM v_daily_spend WHERE txn_date = ?`,
    [date]
  );
  return row ? row.total_spent : 0;
}

async function getWeeklySpend(db, yearWeek) {
  const row = await db.getFirstAsync(
    `SELECT total_spent FROM v_weekly_spend WHERE year_week = ?`,
    [yearWeek]
  );
  return row ? row.total_spent : 0;
}

async function getMonthlySpend(db, yearMonth) {
  const row = await db.getFirstAsync(
    `SELECT total_spent FROM v_monthly_spend WHERE year_month = ?`,
    [yearMonth]
  );
  return row ? row.total_spent : 0;
}

async function getDailySpendSeries(db, fromDate, toDate) {
  return db.getAllAsync(
    `SELECT txn_date AS date, total_spent AS total FROM v_daily_spend
     WHERE txn_date BETWEEN ? AND ? ORDER BY txn_date ASC`,
    [fromDate, toDate]
  );
}

async function getMonthlySpendSeries(db, fromYearMonth, toYearMonth) {
  return db.getAllAsync(
    `SELECT year_month AS month, total_spent AS total FROM v_monthly_spend
     WHERE year_month BETWEEN ? AND ? ORDER BY year_month ASC`,
    [fromYearMonth, toYearMonth]
  );
}

async function getCategoryBreakdown(db, yearMonth) {
  return db.getAllAsync(
    `SELECT category, total_spent AS total FROM v_category_spend_monthly
     WHERE year_month = ? ORDER BY total_spent DESC`,
    [yearMonth]
  );
}

module.exports = {
  insertRawSms,
  isSmsAlreadyProcessed,
  isDuplicateTransaction,
  insertTransaction,
  updateTransactionCategory,
  listTransactions,
  listUncategorized,
  listFailedParses,
  getDailySpend,
  getWeeklySpend,
  getMonthlySpend,
  getDailySpendSeries,
  getMonthlySpendSeries,
  getCategoryBreakdown,
};
