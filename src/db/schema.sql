-- UPI Expense Tracker — SQLite Schema
-- Run once on first app launch.

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bank_name TEXT NOT NULL,               -- 'AXIS' | 'BOI'
  account_mask TEXT NOT NULL,            -- e.g. 'XX6344'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  icon TEXT,
  is_default BOOLEAN DEFAULT 0
);

CREATE TABLE IF NOT EXISTS category_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_type TEXT NOT NULL CHECK (match_type IN ('exact_merchant', 'keyword')),
  match_value TEXT NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  priority INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS raw_sms_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender TEXT NOT NULL,
  body TEXT NOT NULL,
  body_hash TEXT UNIQUE NOT NULL,
  received_at DATETIME NOT NULL,
  parse_status TEXT NOT NULL CHECK (parse_status IN ('success', 'failed', 'ignored_non_transaction')),
  parsed_txn_id INTEGER REFERENCES transactions(id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER REFERENCES accounts(id),
  bank_name TEXT NOT NULL,               -- denormalized, 'AXIS' | 'BOI'
  type TEXT NOT NULL CHECK (type IN ('debit', 'credit')),
  amount REAL NOT NULL,
  merchant TEXT,
  transfer_type TEXT,                    -- 'UPI' | 'NEFT' | 'IMPS' | NULL
  ref_no TEXT NOT NULL,
  category_id INTEGER REFERENCES categories(id),
  txn_date DATE NOT NULL,
  txn_time TIME,
  balance_after REAL,
  raw_sms_log_id INTEGER REFERENCES raw_sms_log(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_txn_date ON transactions(txn_date);
CREATE INDEX IF NOT EXISTS idx_txn_category ON transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_txn_account ON transactions(account_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_txn_bank_ref ON transactions(bank_name, ref_no);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rawsms_hash ON raw_sms_log(body_hash);

-- Aggregation views
CREATE VIEW IF NOT EXISTS v_daily_spend AS
SELECT txn_date, SUM(amount) AS total_spent
FROM transactions
WHERE type = 'debit'
GROUP BY txn_date;

CREATE VIEW IF NOT EXISTS v_weekly_spend AS
SELECT strftime('%Y-%W', txn_date) AS year_week, SUM(amount) AS total_spent
FROM transactions
WHERE type = 'debit'
GROUP BY year_week;

CREATE VIEW IF NOT EXISTS v_monthly_spend AS
SELECT strftime('%Y-%m', txn_date) AS year_month, SUM(amount) AS total_spent
FROM transactions
WHERE type = 'debit'
GROUP BY year_month;

CREATE VIEW IF NOT EXISTS v_category_spend_monthly AS
SELECT strftime('%Y-%m', t.txn_date) AS year_month, c.name AS category, SUM(t.amount) AS total_spent
FROM transactions t
LEFT JOIN categories c ON t.category_id = c.id
WHERE t.type = 'debit'
GROUP BY year_month, category;

-- Seed default categories
INSERT OR IGNORE INTO categories (name, icon, is_default) VALUES
  ('Uncategorized', '❓', 1),
  ('Food', '🍔', 1),
  ('Fuel', '⛽', 1),
  ('Groceries', '🛒', 1),
  ('Transfer', '🔁', 1),
  ('Income', '💰', 1),
  ('Bills & Utilities', '🧾', 1),
  ('Shopping', '🛍️', 1),
  ('Entertainment', '🎬', 1),
  ('Health', '💊', 1);
