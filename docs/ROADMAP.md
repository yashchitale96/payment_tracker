# Roadmap

## v1 — Personal, Android-only, local-only (this package covers this)
- SMS parsing for Axis + BOI
- Rule-based categorization
- Daily/weekly/monthly dashboard
- Manual re-categorization of "Uncategorized" transactions
- Failed-parse review screen

## v2 — Nice-to-haves
- **Background sync**: auto-process new SMS as they arrive via a `BroadcastReceiver`, instead
  of only scanning on app open (`react-native-background-fetch` or a native broadcast receiver
  module).
- **Budgets & alerts**: set a monthly budget per category, get a local notification when
  approaching it.
- **Export**: CSV/Excel export of transactions for a given month (useful for personal
  bookkeeping or tax purposes).
- **Notification Listener capture** (Android only): instead of/alongside SMS parsing, read
  GPay/PhonePe notification text directly via `NotificationListenerService`. This is the only
  way to distinguish *which UPI app* was used for a transaction, since bank SMS never includes
  that information.

## v3 — If this ever needs to go cross-platform or multi-user
- **Account Aggregator (AA) integration** (Setu, Finvu, Sahamati-based providers): RBI-regulated,
  consent-based access to actual bank statement data. This removes SMS-parsing fragility
  entirely and works on iOS, but adds:
  - Integration complexity (AA sandbox onboarding, API integration)
  - Possible per-user cost from the AA provider
  - A real backend, since AA data typically flows through a server-side integration, not
    directly to a mobile client
- At that point this stops being a "personal side project" and starts looking like the Pixen
  Studio CRM SaaS pattern you've built before (multi-tenant, real backend, RBAC) — worth treating
  as a separate decision if it ever gets there, not an incremental extension of v1.
