# Sova Local

App móvil Android (Expo) que actúa como un asistente que recibe instrucciones en lenguaje natural y ejecuta acciones reales en el teléfono (abrir apps, mandar SMS, llamar, agendar, recordar, navegar), procesando todo localmente en el dispositivo.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/mobile run dev` — run the Sova Local Expo app (managed by the `artifacts/mobile: expo` workflow)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Mobile: Expo (Expo Go compatible), expo-router, expo-sms/expo-calendar/expo-notifications/expo-contacts

## Where things live

- `artifacts/mobile/lib/localBrain.ts` — local, offline, rule-based instruction planner (isolated behind `planTask()` so it can later be swapped for a real local LLM)
- `artifacts/mobile/lib/modelCatalog.ts`, `lib/modelDownloader.ts`, `context/ModelsContext.tsx` — catalog of downloadable local GGUF models (free + uncensored), real Hugging Face download/progress/delete logic, and persisted install/active-model state
- `artifacts/mobile/components/ModelsPanel.tsx` — shared install/activate/delete UI for all models, embedded both in the standalone `/models` route and the "Modelos" tab inside `app/multiagentes.tsx`
- `artifacts/mobile/components/ModelPickerSheet.tsx` — bottom sheet opened from the composer's brain-icon button (solo/non-multiagent mode only) to pick which installed local model handles the next instruction
- `artifacts/mobile/lib/agents.ts` — multi-agent orchestration (Planificador / Ejecutor A / Ejecutor B / Verificador) that splits each plan across roles and runs background-safe steps concurrently
- `artifacts/mobile/lib/actions.ts` — real device action executors (Linking, expo-sms, expo-calendar, expo-notifications, expo-contacts)
- `artifacts/mobile/lib/permissions.ts` — requests all needed Android permissions automatically on first app launch
- `artifacts/mobile/context/AgentContext.tsx` — chat state + execution loop, AsyncStorage persisted
- `artifacts/mobile/app/multiagentes.tsx` — panel explaining the local multi-agent team
- `artifacts/mobile/app/advanced-automation.tsx` — explains the full native automation path and shows a live accessibility-service status check + "open settings" button
- `artifacts/mobile/modules/automation-accessibility/` — real, compilable local Expo Module: Kotlin `AccessibilityService` (screen snapshot, click by text/xy/type-and-submit, scroll, swipe/swipe-direction, global actions, real-touch emergency-stop detection) + `AutomationModule.kt` (Expo Modules API bridge) + JS/TS bridge (`index.ts`, includes the rigid `AgentAction` JSON schema + `performAgentAction()` translator + `waitForScreenStable()`). No-ops safely in Expo Go/Replit preview; becomes real once the user runs `expo prebuild` + Android Studio/EAS outside Replit.
- `artifacts/mobile/modules/automation-accessibility/android/.../LlamaBridge.kt` + `cpp/{CMakeLists.txt,sova_llama_jni.cpp}` — real, compilable JNI bridge to llama.cpp (on-device LLM inference). Compiles once the user vendors the llama.cpp source as a git submodule outside Replit; `build.gradle` already wires `externalNativeBuild` to it.
- `artifacts/mobile/lib/agentState.ts` + `components/AgentStatusBar.tsx` — live agent state machine (IDLE/PLANNING/OPENING_APP/SCANNING_SCREEN/PERFORMING_CLICK/WRITING/WAITING_SCREEN/PAUSED_SAFETY/PAUSED_USER_TOUCH/COMPLETED/ERROR) surfaced as a real-time status readout in the chat UI.
- `artifacts/mobile/lib/confirmBridge.ts` + `components/ConfirmModal.tsx` — real blocking confirmation modal gate for sensitive actions (pagos/compras/transferencias) that `runVisualAutomation()` awaits before tapping/writing anything matching payment-related keywords.
- `artifacts/mobile/components/AccessibilityGate.tsx` — blocks the main UI with an explanatory modal when the native build is present but the Accessibility service isn't enabled yet; no-ops in Expo Go.
- `artifacts/mobile/native-scaffold/README.md` — documented (not compiled) blueprint for the on-device local LLM system prompt/JSON protocol, plus build steps for the native modules above
- `artifacts/mobile/lib/deviceReport.ts` — real device diagnostics (model/OS via expo-device, storage via expo-file-system legacy API, battery via expo-battery, network via expo-network) and real cache-clearing (`clearSovaCache()`); powers both "revisa mi celular y analiza el equipo" and the Optimización panel
- `artifacts/mobile/app/optimizer.tsx` — Optimización screen (Ajustes → Optimización): live real stats, a "Liberar caché de Sova Local" button, and deep links into Android's own Almacenamiento/Apps/Batería settings for anything the OS itself must gate
- `localBrain.ts` `splitCompoundInstruction()` — splits compound Spanish instructions ("... y luego ...", "... después ...") into ordered fragments so one message can drive an arbitrarily long chain of real steps; `device_report`/`optimize_device`/`research` are additional `ActionType`s handled in `lib/actions.ts`
- `modules/automation-accessibility/` also exposes `openPlayStoreListing()`/`requestUninstall()`/`openSystemSettings()` (real Kotlin + JS bridge, native-build-only) so `AgentAction` can express `INSTALL_APP`/`UNINSTALL_APP` — Android still requires the user-visible Play Store/uninstall dialog itself, but the automation loop can drive that dialog once it's open

## Architecture decisions

- **Local-only NLU today, native LLM JNI bridge is real code (needs a vendored submodule to compile); accessibility automation is real code today.** Replit's Expo tooling only supports Expo Go (no custom native modules, no EAS CLI, no Android publishing), so nothing here can be *compiled or run* inside this environment. But both the accessibility automation layer (`modules/automation-accessibility/`) and the llama.cpp JNI bridge (`LlamaBridge.kt` + `cpp/`) are real, buildable Kotlin/C++ + Expo Modules/CMake code — not documentation — that becomes functional the moment the user compiles outside Replit (the LLM bridge additionally needs `git submodule add` for llama.cpp itself, since vendoring ~50k lines of C++ inside Replit isn't practical).
- **Multi-agent split is real, not decorative.** Each instruction is broken into steps and divided across roles: background-safe steps (calendar, reminders) run concurrently via `Promise.all`; screen-taking steps (open app, call, navigate, SMS) run sequentially since only one app can be in the foreground at a time on a phone.
- **All actions are real, never simulated.** Every executor in `lib/actions.ts` performs a genuine device action through a standard Expo/Android API, including `runVisualAutomation()` which drives the real accessibility module to read the screen and tap matching content. If a requested action needs a piece that's still native-scaffold documentation only (the local LLM reasoning engine), the app says so explicitly instead of faking a result.
- **Permissions are requested once, automatically, on first launch** (`lib/permissions.ts`) so that later instructions run without interruption.
- **Safety-first automation loop.** `runVisualAutomation()` checks a real touch-based emergency stop (`isPausedByUserTouch()`, driven by the accessibility service's `TYPE_TOUCH_INTERACTION_START` detection) on every step, and gates any payment/purchase/transfer-like tap or write behind a real blocking confirmation modal (`ConfirmModal` via `confirmBridge.ts`) before executing it.
- **Compound instructions are split, not truncated.** `planTask()` splits on sequential connectors ("y luego", "después", ";") before pattern-matching, so "abre WhatsApp y luego llama a Juan, después recuérdame comprar pan" becomes 3 ordered real steps instead of only the first one running.
- **"Infinite"/long automation is bounded by real content, not an arbitrary small cap.** `runVisualAutomation()`'s step ceiling was raised (25 → 500) and its real stop condition is now "N consecutive identical screen snapshots" (end of feed/page) or a real emergency stop — never a fake "task complete" after a fixed handful of steps.
- **RAM/storage optimization is honestly bounded by Android's app sandbox.** No Android app — Sova included, rooted or not — can silently free another app's RAM or wipe its cache; that requires the OS's own Almacenamiento/Apps settings UI. `optimize_device` therefore does the one thing it genuinely can (clear Sova's own cache dir, real bytes reported) and deep-links to Android's real settings for the rest, saying so explicitly instead of claiming a fake full "optimization".

## Product

- Chat-style interface: user types or picks a suggested instruction in Spanish, Sova Local plans it locally and executes real actions (open apps via deep link, send SMS, place calls, resolve contacts by name, create calendar events, schedule reminders, open maps directions, web search), including compound multi-step instructions in one message.
- "Panel de multiagentes" screen shows the 4 local agent roles and how they divide work.
- "Automatización avanzada" screen explains, transparently, what full cross-app automation requires and what's already built vs. what still needs a native build outside Replit.
- "Revisa mi celular y analiza el equipo" (or asking Sova directly in chat) returns a real diagnostic (model, OS, storage used/free, battery, network) — never mocked numbers.
- Ajustes → Optimización: real storage/battery/network stats, a working "Liberar caché de Sova Local" button, and direct links into Android's own Almacenamiento/Apps/Batería settings for anything that requires the OS itself.
- "Investiga a fondo sobre X" opens a real search and, once the native accessibility build is active, keeps reading/scrolling real results instead of stopping after one step.

## User preferences

- User is a Spanish speaker; app UI and agent responses are in Spanish.
- User wants a Sova-like (ayconic.io) agent that performs REAL device actions — no mocked/simulated results, ever.
- User chose full/complete automation (tap buttons, fill forms in any app) as the target vision, and delegated the choice of local model (Qwen/Dolphin/Mistral) to the agent.
- User understands full automation requires special Android permissions and native compilation outside this environment; testing of the deepest automation layer can only happen on a real device with a native build.

## Gotchas

- Replit's Expo tooling forbids custom native modules (Expo Go only), forbids EAS CLI commands, and only supports iOS publishing via Expo Launch (not Android) — this blocks compiling the real AccessibilityService + llama.cpp/JNI local LLM inside Replit.
- New Expo dependencies must be added to `artifacts/mobile/package.json` and installed with `pnpm install`, then the `artifacts/mobile: expo` workflow must be restarted to pick them up.
- The mobile workflow's actual name (for `restart_workflow`) is `artifacts/mobile: expo`, not "mobile" — check `listWorkflows()` if unsure.
- `artifacts/mobile/.gitignore`'s `android/`/`ios/` rules are scoped with a leading slash (`/android/`, `/ios/`) so they only match the root-level `expo prebuild` output — NOT `modules/*/android/`, which holds real hand-written native module source that must stay tracked in git.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `artifacts/mobile/native-scaffold/README.md` for the full native automation blueprint (model download URLs, download/init flow, command protocol, system prompt)
