---
name: Expo native automation limits on Replit
description: What breaks when a user wants full Android AccessibilityService + on-device LLM automation, and how we work around it
---

Replit's Expo tooling only supports Expo Go: no custom native modules, no EAS CLI commands, and only iOS publishing via Expo Launch (Android publishing is unsupported). This blocks two things a "control my whole phone" agent needs:

1. A real Android **AccessibilityService** (native Kotlin, compiled into an .apk/.aab) to read screen node trees and dispatch taps/text/scroll in third-party apps.
2. An **on-device LLM** via llama.cpp compiled through the Android NDK and exposed over JNI (needed to run local models like Qwen/Mistral/Dolphin as GGUF files).

**Why:** these both require native compilation and app installation outside Expo Go, which Replit's Expo integration cannot do.

**How to apply:** when a user asks for full cross-app automation, don't fake it. Instead: (a) ship everything buildable via standard Expo/Android APIs as real actions (deep links, expo-sms, expo-calendar, expo-notifications, expo-contacts, tel:/maps URLs), (b) write the full native blueprint (Kotlin service skeleton, JNI/llama.cpp flow, model download URLs, command protocol, system prompt) into a `native-scaffold/` folder as documentation for a developer to compile outside Replit, and (c) say clearly in the app UI (an "Automatización avanzada" style screen) what's real today vs. what needs the native build.
