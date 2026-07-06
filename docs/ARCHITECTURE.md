# System Architecture

## 1. Overview

This is a **single-user, single-device, offline-first** application. There is no backend
server, no auth system, no multi-tenant concerns — the entire system runs inside one React
Native app on one Android phone.

```
┌─────────────────────────────────────────────────────────────────┐
│                         Android Device                          │
│                                                                   │
│  ┌────────────┐     ┌───────────────┐     ┌──────────────────┐  │
│  │ SMS Inbox  │────▶│  SMS Reader    │────▶│  Parser Engine   │  │
│  │ (Android   │     │  Service       │     │  (regex per      │  │
│  │  Telephony │     │  - permission  │     │   bank/format)   │  │
│  │  Provider) │     │  - sender-ID   │     │                  │  │
│  └────────────┘     │    filtering   │     └────────┬─────────┘  │
│                      └───────────────┘              │            │
│                                                        ▼            │
│                                          ┌──────────────────────┐  │
│                                          │ Categorization Engine│  │
│                                          │ (rule-based, keyword │  │
│                                          │  + merchant lookup)  │  │
│                                          └──────────┬───────────┘  │
│                                                     ▼               │
│                                          ┌──────────────────────┐  │
│                                          │   SQLite Database    │  │
│                                          │  (transactions,       │  │
│                                          │   categories,         │  │
│                                          │   raw_sms_log)        │  │
│                                          └──────────┬───────────┘  │
│                                                     ▼               │
│                                          ┌──────────────────────┐  │
│                                          │  Aggregation Service │  │
│                                          │  (daily/weekly/       │  │
│                                          │   monthly SQL views)  │  │
│                                          └──────────┬───────────┘  │
│                                                     ▼               │
│                                          ┌──────────────────────┐  │
│                                          │      UI Layer         │  │
│                                          │  (Dashboard, Txn list,│  │
│                                          │   Charts, Category    │  │
│                                          │   editor)              │  │
│                                          └──────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## 2. Tech Stack

| Layer            | Choice                                      | Why                                                                 |
|------------------|----------------------------------------------|----------------------------------------------------------------------|
| App framework    | React Native (Expo **bare** workflow)        | Managed Expo can't do native SMS reading; bare gives native module access |
| SMS access       | `react-native-get-sms-android`               | Mature library, handles Android `content://sms` queries               |
| Local storage    | SQLite (`expo-sqlite` or `react-native-sqlite-storage`) | Relational queries needed for date-range aggregation; no cloud needed |
| Charts           | `react-native-chart-kit` or `victory-native`  | Daily/weekly/monthly bar & line charts                                 |
| State management | React Context + hooks (no Redux needed at this scale) | App is small; overkill to add Redux                                   |
| Background sync  | `react-native-background-fetch` (optional, v2) | Periodic re-scan of SMS inbox without opening the app                 |

**Platform note:** This is Android-only for v1. iOS does not allow third-party apps to read SMS
or notifications from other apps — there is no workaround. An iOS version would require manual
entry or Account Aggregator (AA) integration (see `ROADMAP.md`).

## 3. Data Flow

1. **Trigger**: App opens, or a background job runs (v2), or a new SMS arrives (broadcast receiver, v2).
2. **Read**: SMS Reader Service queries the Android SMS content provider, filtered by known
   sender IDs (`AXISBK`, `BOIIND`, etc. — exact strings confirmed from your inbox).
3. **Dedup check**: Before parsing, check `raw_sms_log` table for this SMS's unique hash
   (timestamp + body hash) to avoid double-processing on re-scans.
4. **Parse**: Each unmatched SMS is run through the Parser Engine's pattern list (see
   `PARSER_ENGINE.md`). First matching pattern wins.
5. **Categorize**: Parsed transaction (merchant name or transfer type) is passed to the
   Categorization Engine, which checks:
   - exact merchant-name overrides (rules you've manually set)
   - keyword rules (e.g. "CNG", "PETROL" → Fuel)
   - falls back to `Uncategorized`
6. **Store**: Insert into `transactions` table; insert raw SMS into `raw_sms_log` regardless of
   parse success (so failed parses are visible for debugging/pattern-adding).
7. **Aggregate**: UI queries pre-built SQL views (`v_daily_spend`, `v_weekly_spend`,
   `v_monthly_spend`) rather than aggregating in JS — SQLite handles date bucketing efficiently
   even on-device.
8. **Display**: Dashboard renders totals + a transaction list + a "needs categorization" nudge
   for `Uncategorized` items.

## 4. Key Design Decisions

- **No backend, no network calls.** Everything is local. This eliminates auth, API rate limits,
  hosting cost, and privacy risk — appropriate since it's a personal single-user tool.
- **Raw SMS retained.** Even successfully parsed SMS are kept in `raw_sms_log` (not just the
  structured result) so that if a bank changes its template, you can find failed/misparsed
  entries and patch the regex without re-requesting SMS access or losing history.
- **Sender-ID filtering happens before regex matching.** This avoids accidentally matching
  promotional SMS that happen to contain words like "credited" (e.g. "get cashback credited to your wallet").
- **Categorization is rule-based, not ML.** At personal-project scale with two banks and a
  handful of merchants, a rules engine is simpler, fully deterministic, and easy to debug — no
  need for an ML classifier.
- **GPay/PhonePe are not distinguishable from bank SMS alone.** Documented explicitly so this
  isn't rediscovered as a bug later — see `ROADMAP.md` for the notification-listener alternative
  if this becomes important.
