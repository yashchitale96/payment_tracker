# UPI Expense Tracker (Personal Project)

A local-first Android app that reads transaction SMS from your bank (Axis Bank, Bank of India),
parses UPI/NEFT/IMPS transactions automatically, categorizes them, and shows daily/weekly/monthly
spending — no backend, no cloud sync, everything stays on-device.

## Why this exists
No public API exists for GPay/PhonePe transaction history. Bank SMS is the only reliable,
always-available signal for "money moved." This app parses that SMS locally and builds your
own expense dashboard from it.

## Core principles
1. **On-device only.** No SMS content ever leaves the phone. No backend server for v1.
2. **Bank-format-driven parsing.** Each bank's SMS template gets its own regex pattern; a raw
   SMS log is kept so new/changed formats can be caught and patched.
3. **UPI app is NOT distinguishable.** Bank SMS only says "UPI" — not GPay vs PhonePe. If that
   distinction matters later, it requires Notification Listener capture instead of SMS (v2 idea).

## Documents in this package
- `docs/ARCHITECTURE.md` — system architecture, data flow, tech stack
- `docs/DATA_MODEL.md` — SQLite schema, table definitions, indexes
- `docs/API_DESIGN.md` — internal module/service interfaces (function-level contracts, since
  there's no REST backend)
- `docs/PARSER_ENGINE.md` — bank-specific SMS regex patterns & parsing logic notes
- `docs/FOLDER_STRUCTURE.md` — React Native project layout
- `docs/ROADMAP.md` — v1 → v2 → v3 feature roadmap

## Code included (starter implementation, not production-hardened)
- `src/parser/smsParser.js` — regex-based parser for Axis + BOI SMS formats
- `src/parser/dateUtils.js` — date parsing helpers for the two date formats seen
- `src/db/schema.sql` — full SQLite schema
- `src/db/queries.js` — daily/weekly/monthly aggregation queries
- `src/categorization/categorize.js` — rule-based auto-categorization engine
- `src/services/smsReaderService.js` — SMS inbox reading + sender-ID filtering (interface + stub)

## Quick start (once you scaffold the RN app)
1. `npx create-expo-app upi-tracker --template bare-minimum` (bare workflow needed for native SMS access)
2. Add `react-native-get-sms-android` (Android-only; SMS reading is not possible on iOS)
3. Add `expo-sqlite` or `react-native-sqlite-storage`
4. Copy `src/` folder contents into your app, wire up permissions in `AndroidManifest.xml`:
   `READ_SMS`, `RECEIVE_SMS`
5. Run `schema.sql` on first app launch to create tables
6. On each SMS read, pass through `smsParser.js` → `categorize.js` → insert via `queries.js`
