# Parser Engine

Bank SMS formats are inconsistent across banks and even across transaction types within the same
bank. This document lists the 4 confirmed patterns and notes on extending coverage.

## Confirmed Patterns (from real SMS samples)

### 1. Axis Bank — UPI Debit (P2M/P2P)
```
INR 480.00 debited
A/c no. XX6344
04-07-26, 20:05:16
UPI/P2M/655150239760/Shubham CNG Station
Not you? SMS BLOCKUPI Cust ID to 919951860002
Axis Bank
```
- Fields: amount, account, date (DD-MM-YY), time, UPI type (P2M/P2P), ref no, merchant name
- Merchant name is clean and directly usable for categorization.

### 2. Axis Bank — NEFT/Bank Transfer Credit
```
INR 26199.00 credited to A/c no. XX6344 on 30-06-26 at 02:36:38 IST.
Info - NEFT/CHASH00018818805/Cogn. Chk Bal https://ccm.axis.bank.in/AXISBK/ltt3Dvko - Axis Bank
```
- Fields: amount, account, date, time, transfer type (NEFT), ref no
- No merchant field — categorize these as "Transfer" or "Income" by default.

### 3. Bank of India — UPI Debit
```
Rs.80.00 debited A/cXX0553 and credited to Sachin Jaysingrao Pawar via UPI Ref No 654123820472 on 24Jun26.
Call 18001031906, if not done by you. -BOI
```
- Fields: amount, account, recipient name (registered bank name, not VPA/shop name), ref no, date (DDMonYY format — different from Axis!)
- **Caveat**: for P2P payments to individuals this is fine ("Sachin Jaysingrao Pawar"). For P2M
  payments to shops via BOI, expect the shop owner's registered name rather than a business name
  — categorization by merchant-name keyword will be less reliable for BOI than Axis.

### 4. Bank of India — UPI Credit
```
BOI - Rs.100.00 Credited to your Ac XX0553 on 04-07-26 by UPI ref No.618588067443.Avl Bal 927.70
```
- Fields: amount, account, date (DD-MM-YY here, unlike the debit's DDMonYY), ref no, available balance
- Only BOI credit SMS includes available balance among the 4 patterns — don't assume balance
  tracking works uniformly.

## Design Notes

- **Date format is inconsistent even within the same bank** (BOI debit uses `24Jun26`, BOI credit
  uses `04-07-26`). The parser must apply per-pattern date parsing, not a single global date parser.
- **First-match-wins ordering matters.** Patterns should be ordered from most specific to least
  specific to avoid a looser regex accidentally matching the wrong transaction type.
- **New format handling**: When a bank changes a template (happens periodically, e.g. after RBI
  circulars or bank system upgrades), matching SMS will fail all patterns and land in
  `raw_sms_log` with `parse_status = 'failed'`. Periodically review these (a "Failed Parses"
  screen in Settings is worth adding) and extend `BANK_PATTERNS` in `smsParser.js`.
- **Sender ID allowlist should be checked before regex matching** (not shown in the regex patterns
  themselves) — this avoids false-positive matches on promotional SMS. See
  `smsReaderService.js` for the filtering step.

## Extending to a new bank/format later

1. Collect 2-3 real sample SMS (debit + credit at minimum) for the new bank.
2. Identify the stable "skeleton" of the message (fixed phrases like "debited", "credited to",
   "Ref No") vs the variable fields (amount, date, merchant).
3. Write a new entry in the `BANK_PATTERNS` object in `smsParser.js` following the existing style.
4. Add the new sender ID to the allowlist in `smsReaderService.js`.
5. Test against the sample SMS before deploying against your real inbox.
