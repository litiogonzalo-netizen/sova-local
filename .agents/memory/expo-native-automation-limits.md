---
name: Expo native automation limits on Replit
description: What breaks when a user wants full Android AccessibilityService + on-device LLM automation, and how we work around it
---

Replit's Expo tooling only supports Expo Go: no custom native modules, no EAS CLI commands, and only iOS publishing via Expo Launch (Android publishing is unsupported). This blocks two things a "control my whole phone" agent needs:

1. A real Android **AccessibilityService** (native Kotlin, compiled into an .apk/.aab) to read screen node trees and dispatch taps/text/scroll in third-party apps.
2. An **on-device LLM** via llama.cpp compiled through the Android NDK and exposed over JNI (needed to run local models like Qwen/Mistral/Dolphin as GGUF files).

**Why:** these both require native compilation and app installation outside Expo Go, which Replit's Expo integration cannot do.

**How to apply:** when a user asks for full cross-app automation, don't fake it. Instead: (a) ship everything buildable via standard Expo/Android APIs as real actions (deep links, expo-sms, expo-calendar, expo-notifications, expo-contacts, tel:/maps URLs), (b) also write a *real, compilable* local Expo Module (JS bridge + Kotlin AccessibilityService, e.g. as `modules/<name>/`) even though it can't run inside Replit's Expo Go preview — use `requireOptionalNativeModule` so it safely no-ops in preview and becomes real once the user runs `expo prebuild` + Android Studio/EAS outside Replit, (c) keep the on-device LLM reasoning engine as pure documentation in `native-scaffold/` since that piece (llama.cpp/JNI) is materially harder to scaffold as real code, and (d) say clearly in the app UI (an "Automatización avanzada" style screen with a live status check) what's real today vs. what needs the native build.

**Local Expo Module gotchas:** it must live outside the pnpm workspace `packages` glob (imported via relative path, not a workspace package) since Expo autolinking scans `modules/` inside the app itself. Pin `expo-modules-core` to the exact version already resolved under `expo`'s own `node_modules` (check `node_modules/expo/package.json`) to avoid duplicate-instance/type mismatches. `expo-modules-core`'s `EventEmitter` type is exported oddly (`typeof ExpoGlobal.EventEmitter`) and fights generic typing — wrap the native module in `new (EventEmitter as new (m: unknown) => unknown)(NativeModule)` and hand-type the `addListener` signature yourself rather than fighting the generic.
