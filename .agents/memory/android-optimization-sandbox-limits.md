---
name: Android app-sandbox limits for "optimize my phone" features
description: What a phone-optimizer/RAM-cleaner feature can and cannot honestly do on Android, and how to design it truthfully
---

No Android app — not Sova, not a rooted "booster" app, not even most system apps — can silently free another app's RAM or wipe its private cache/storage. Android's per-app sandbox requires that action to go through the OS's own Settings UI (Almacenamiento/Apps → per-app "Borrar caché"/"Borrar datos", or the system's own low-memory killer). Any app claiming to "boost RAM" by killing other apps is either lying or just triggering the same OS dialog a human could open directly.

**Why:** this is a platform-level guarantee, not a Sova limitation — asserting otherwise (or building a fake "1.2 GB freed!" animation) would violate the project's real-actions-only principle.

**How to apply:** design "optimize device" features as two honest halves: (1) do the one thing the app genuinely can — clear its *own* cache directory and report real bytes freed (e.g. via `expo-file-system` legacy `cacheDirectory` + `readDirectoryAsync`/`deleteAsync`), and (2) deep-link into Android's real Settings screens (`ACTION_INTERNAL_STORAGE_SETTINGS`, `ACTION_APPLICATION_SETTINGS`, `ACTION_BATTERY_SAVER_SETTINGS` via an Intent, only available in a native build) for everything else, saying so explicitly in the UI rather than pretending to have done it directly.
