# Data Model

SQLite database, single file on-device (e.g. `upi_tracker.db`). No multi-user concerns, so no
`user_id` columns anywhere.

## Entity Overview

```
accounts (1) ──< transactions (many)
categories (1) ──< transactions (many)
categories (1) ──< category_rules (many)
raw_sms_log (independent, append-only audit trail)
```

## Tables

### `accounts`
Tracks your two bank accounts (masked account numbers only — never store full account numbers).

| Column       | Type    | Notes                              |
|--------------|---------|--------------------------------------|
| id           | INTEGER PK AUTOINCREMENT | |
| bank_name    | TEXT    | 'AXIS' or 'BOI'                     |
| account_mask | TEXT    | e.g. 'XX6344', 'XX0553'             |
| created_at   | DATETIME DEFAULT CURRENT_TIMESTAMP | |

### `categories`
Spending categories, seeded with defaults, user-editable.

| Column     | Type    | Notes                                 |
|------------|---------|------------------------------------------|
| id         | INTEGER PK AUTOINCREMENT | |
| name       | TEXT UNIQUE | e.g. 'Fuel', 'Food', 'Transfer', 'Uncategorized' |
| icon       | TEXT    | optional emoji/icon key for UI          |
| is_default | BOOLEAN DEFAULT 0 | seeded categories vs user-added |

### `category_rules`
Keyword/merchant → category mapping, used by the categorization engine.

| Column        | Type    | Notes                                              |
|---------------|---------|--------------------------------------------------------|
| id            | INTEGER PK AUTOINCREMENT | |
| match_type    | TEXT    | 'exact_merchant' \| 'keyword'                        |
| match_value   | TEXT    | e.g. 'Shubham CNG Station' or 'CNG'                   |
| category_id   | INTEGER FK → categories.id | |
| priority      | INTEGER DEFAULT 0 | higher priority checked first (exact > keyword) |

### `transactions`
The core table.

| Column          | Type    | Notes                                                        |
|-----------------|---------|--------------------------------------------------------------|
| id              | INTEGER PK AUTOINCREMENT | |
| account_id      | INTEGER FK → accounts.id | |
| bank_name       | TEXT    | denormalized for query convenience: 'AXIS' \| 'BOI'          |
| type            | TEXT    | 'debit' \| 'credit'                                          |
| amount          | REAL    | in INR, always positive; sign implied by `type`               |
| merchant        | TEXT NULLABLE | null for bank transfers (NEFT/IMPS with no merchant)   |
| transfer_type   | TEXT NULLABLE | 'UPI' \| 'NEFT' \| 'IMPS' \| etc                        |
| ref_no          | TEXT    | bank reference number, used for de-duplication               |
| category_id     | INTEGER FK → categories.id, NULLABLE | null = Uncategorized |
| txn_date        | DATE    | transaction date (parsed from SMS)                            |
| txn_time        | TIME NULLABLE | not all SMS include time (e.g. BOI credit doesn't)     |
| balance_after   | REAL NULLABLE | only present in some SMS (e.g. BOI credit `Avl Bal`)   |
| raw_sms_log_id  | INTEGER FK → raw_sms_log.id | traceability back to source SMS         |
| created_at      | DATETIME DEFAULT CURRENT_TIMESTAMP | when this row was inserted     |

**Unique constraint**: `(bank_name, ref_no)` — prevents duplicate insertion if the same SMS is
re-read on a re-scan.

### `raw_sms_log`
Append-only audit trail of every transaction-like SMS seen, whether or not it parsed successfully.
This is what lets you catch and fix broken patterns later without losing data.

| Column        | Type    | Notes                                             |
|---------------|---------|-------------------------------------------------------|
| id            | INTEGER PK AUTOINCREMENT | |
| sender        | TEXT    | SMS sender ID, e.g. 'AD-AXISBK'                       |
| body          | TEXT    | full raw SMS text                                     |
| body_hash     | TEXT UNIQUE | SHA-256 of body+timestamp, used for dedup           |
| received_at   | DATETIME | actual SMS receipt timestamp from Android             |
| parse_status  | TEXT    | 'success' \| 'failed' \| 'ignored_non_transaction'    |
| parsed_txn_id | INTEGER NULLABLE FK → transactions.id | null if parse failed |

## Indexes

```sql
CREATE INDEX idx_txn_date ON transactions(txn_date);
CREATE INDEX idx_txn_category ON transactions(category_id);
CREATE INDEX idx_txn_account ON transactions(account_id);
CREATE UNIQUE INDEX idx_txn_bank_ref ON transactions(bank_name, ref_no);
CREATE UNIQUE INDEX idx_rawsms_hash ON raw_sms_log(body_hash);
```

## Aggregation Views

```sql
CREATE VIEW v_daily_spend AS
SELECT txn_date, SUM(amount) AS total_spent
FROM transactions
WHERE type = 'debit'
GROUP BY txn_date;

CREATE VIEW v_weekly_spend AS
SELECT strftime('%Y-%W', txn_date) AS year_week, SUM(amount) AS total_spent
FROM transactions
WHERE type = 'debit'
GROUP BY year_week;

CREATE VIEW v_monthly_spend AS
SELECT strftime('%Y-%m', txn_date) AS year_month, SUM(amount) AS total_spent
FROM transactions
WHERE type = 'debit'
GROUP BY year_month;

CREATE VIEW v_category_spend_monthly AS
SELECT strftime('%Y-%m', t.txn_date) AS year_month, c.name AS category, SUM(t.amount) AS total_spent
FROM transactions t
LEFT JOIN categories c ON t.category_id = c.id
WHERE t.type = 'debit'
GROUP BY year_month, category;
```

Full SQL is in `src/db/schema.sql`.
