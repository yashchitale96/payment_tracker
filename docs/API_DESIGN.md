# API Design (Internal Module Interfaces)

There is **no REST backend** in this system — everything runs inside the React Native app. What
follows are the internal service/module contracts, i.e. the function-level "APIs" that the UI
layer calls. Treat each service as if it were a microservice with a clean interface, even though
they're all just JS modules running on-device.

---

## 1. `SmsReaderService`

Reads raw SMS from the Android inbox, filtered to known bank sender IDs.

```ts
interface SmsReaderService {
  requestPermission(): Promise<boolean>;

  // Reads all SMS from known bank senders since a given timestamp (for incremental re-scans)
  readTransactionSms(sinceTimestamp?: number): Promise<RawSms[]>;
}

interface RawSms {
  sender: string;       // e.g. 'AD-AXISBK'
  body: string;
  receivedAt: number;    // epoch ms
}
```

Known sender IDs to configure (verify exact strings from your own inbox — they vary by telecom
DLT registration):
- Axis Bank: typically `AD-AXISBK`, `VM-AXISBK`, or similar
- Bank of India: typically `VM-BOIIND`, `AD-BOIIND`, or similar

---

## 2. `ParserService`

Converts raw SMS text into a structured transaction object.

```ts
interface ParserService {
  parse(sms: RawSms): ParsedTransaction | null; // null = no pattern matched
}

interface ParsedTransaction {
  bank: 'AXIS' | 'BOI';
  type: 'debit' | 'credit';
  amount: number;
  account: string;          // masked, e.g. 'XX6344'
  merchant: string | null;
  transferType: 'UPI' | 'NEFT' | 'IMPS' | null;
  refNo: string;
  txnDate: string;          // ISO date
  txnTime: string | null;
  balanceAfter: number | null;
}
```

Implementation: `src/parser/smsParser.js` (regex pattern table, one entry per bank+txn-type
combination — see `PARSER_ENGINE.md` for the full pattern list).

---

## 3. `CategorizationService`

Assigns a category to a parsed transaction using rule lookup.

```ts
interface CategorizationService {
  categorize(txn: ParsedTransaction): Promise<number>; // returns category_id

  // Rule management (used by a "manage categories" settings screen)
  addRule(rule: CategoryRule): Promise<void>;
  listRules(): Promise<CategoryRule[]>;
  deleteRule(ruleId: number): Promise<void>;
}

interface CategoryRule {
  matchType: 'exact_merchant' | 'keyword';
  matchValue: string;
  categoryId: number;
  priority: number;
}
```

Resolution order: exact merchant match → keyword match (by priority) → fallback to
`Uncategorized` category.

---

## 4. `StorageService`

Wraps all SQLite reads/writes. Nothing else in the app should touch SQL directly except this
module (keeps queries centralized and testable).

```ts
interface StorageService {
  init(): Promise<void>; // runs schema.sql on first launch

  insertRawSms(sms: RawSms, parseStatus: 'success' | 'failed' | 'ignored_non_transaction', parsedTxnId?: number): Promise<number>;
  isSmsAlreadyProcessed(bodyHash: string): Promise<boolean>;

  insertTransaction(txn: ParsedTransaction, categoryId: number, rawSmsLogId: number): Promise<number>;
  isDuplicateTransaction(bank: string, refNo: string): Promise<boolean>;

  updateTransactionCategory(txnId: number, categoryId: number): Promise<void>;

  listTransactions(filter?: TransactionFilter): Promise<Transaction[]>;
  listUncategorized(): Promise<Transaction[]>;
}

interface TransactionFilter {
  fromDate?: string;
  toDate?: string;
  categoryId?: number;
  bank?: 'AXIS' | 'BOI';
  type?: 'debit' | 'credit';
}
```

---

## 5. `AggregationService`

Reads from the pre-built SQL views for dashboard display.

```ts
interface AggregationService {
  getDailySpend(date: string): Promise<number>;
  getWeeklySpend(yearWeek: string): Promise<number>;
  getMonthlySpend(yearMonth: string): Promise<number>;

  getDailySpendSeries(fromDate: string, toDate: string): Promise<{ date: string; total: number }[]>;
  getWeeklySpendSeries(fromDate: string, toDate: string): Promise<{ week: string; total: number }[]>;
  getMonthlySpendSeries(fromDate: string, toDate: string): Promise<{ month: string; total: number }[]>;

  getCategoryBreakdown(yearMonth: string): Promise<{ category: string; total: number }[]>;
}
```

---

## 6. Orchestration Flow (pseudocode)

This is the top-level sync job that ties all services together, triggered on app open (v1) or
background job (v2):

```js
async function syncTransactions() {
  await SmsReaderService.requestPermission();
  const lastSync = await getLastSyncTimestamp();
  const smsBatch = await SmsReaderService.readTransactionSms(lastSync);

  for (const sms of smsBatch) {
    const hash = sha256(sms.body + sms.receivedAt);
    if (await StorageService.isSmsAlreadyProcessed(hash)) continue;

    const parsed = ParserService.parse(sms);

    if (!parsed) {
      await StorageService.insertRawSms(sms, 'failed');
      continue; // logged for later pattern-fixing, not silently dropped
    }

    if (await StorageService.isDuplicateTransaction(parsed.bank, parsed.refNo)) {
      await StorageService.insertRawSms(sms, 'ignored_non_transaction');
      continue;
    }

    const categoryId = await CategorizationService.categorize(parsed);
    const rawSmsLogId = await StorageService.insertRawSms(sms, 'success');
    await StorageService.insertTransaction(parsed, categoryId, rawSmsLogId);
  }

  await setLastSyncTimestamp(Date.now());
}
```
