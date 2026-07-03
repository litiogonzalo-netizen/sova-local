---
name: expo-file-system v19 API split
description: How to import the classic FileSystem API (downloads, documentDirectory) on expo-file-system v19+
---

Starting with `expo-file-system` v19 (Expo SDK 54+), the package's default
export moved to a new `File`/`Directory` class-based API. The classic
promise-based API (`FileSystem.documentDirectory`, `createDownloadResumable`,
`getInfoAsync`, `makeDirectoryAsync`, etc.) still exists but must be
imported from the `expo-file-system/legacy` subpath, not the package root.

**Why:** importing `* as FileSystem from "expo-file-system"` on v19 silently
drops these properties (TS reports `documentDirectory` does not exist),
which looks like a missing/renamed API rather than a subpath change.

**How to apply:** for real on-device file downloads with progress callbacks
(e.g. downloading large model files to app storage), use
`import * as FileSystem from "expo-file-system/legacy"` to keep the
familiar `createDownloadResumable`/`documentDirectory` API working.
