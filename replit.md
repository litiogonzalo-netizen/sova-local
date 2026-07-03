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
- `artifacts/mobile/lib/agents.ts` — multi-agent orchestration (Planificador / Ejecutor A / Ejecutor B / Verificador) that splits each plan across roles and runs background-safe steps concurrently
- `artifacts/mobile/lib/actions.ts` — real device action executors (Linking, expo-sms, expo-calendar, expo-notifications, expo-contacts)
- `artifacts/mobile/lib/permissions.ts` — requests all needed Android permissions automatically on first app launch
- `artifacts/mobile/context/AgentContext.tsx` — chat state + execution loop, AsyncStorage persisted
- `artifacts/mobile/app/multiagentes.tsx` — panel explaining the local multi-agent team
- `artifacts/mobile/app/advanced-automation.tsx` — explains the full native automation path and shows a live accessibility-service status check + "open settings" button
- `artifacts/mobile/modules/automation-accessibility/` — real, compilable local Expo Module: Kotlin `AccessibilityService` (screen snapshot, click by text/xy, type, scroll, swipe, global actions) + `AutomationModule.kt` (Expo Modules API bridge) + JS/TS bridge (`index.ts`). No-ops safely in Expo Go/Replit preview; becomes real once the user runs `expo prebuild` + Android Studio/EAS outside Replit.
- `artifacts/mobile/native-scaffold/` — documented (not compiled) blueprint for the on-device local LLM (llama.cpp/JNI) that will reason over the accessibility module's screen snapshots, plus build steps for the native module above

## Architecture decisions

- **Local-only NLU today, native LLM path documented for later; accessibility automation is real code today.** Replit's Expo tooling only supports Expo Go (no custom native modules, no EAS CLI, no Android publishing), so nothing here can be *compiled or run* inside this environment. But the accessibility automation layer (`modules/automation-accessibility/`) is now real, buildable Kotlin + Expo Modules code — not just documentation — that becomes functional the moment the user compiles outside Replit. Only the on-device LLM reasoning engine (llama.cpp/JNI) remains scaffolded as documentation in `native-scaffold/`, since that piece is materially harder to ship as inert source.
- **Multi-agent split is real, not decorative.** Each instruction is broken into steps and divided across roles: background-safe steps (calendar, reminders) run concurrently via `Promise.all`; screen-taking steps (open app, call, navigate, SMS) run sequentially since only one app can be in the foreground at a time on a phone.
- **All actions are real, never simulated.** Every executor in `lib/actions.ts` performs a genuine device action through a standard Expo/Android API, including `runVisualAutomation()` which drives the real accessibility module to read the screen and tap matching content. If a requested action needs a piece that's still native-scaffold documentation only (the local LLM reasoning engine), the app says so explicitly instead of faking a result.
- **Permissions are requested once, automatically, on first launch** (`lib/permissions.ts`) so that later instructions run without interruption.

## Product

- Chat-style interface: user types or picks a suggested instruction in Spanish, Sova Local plans it locally and executes real actions (open apps via deep link, send SMS, place calls, resolve contacts by name, create calendar events, schedule reminders, open maps directions, web search).
- "Panel de multiagentes" screen shows the 4 local agent roles and how they divide work.
- "Automatización avanzada" screen explains, transparently, what full cross-app automation requires and what's already built vs. what still needs a native build outside Replit.

## User preferences

- User is a Spanish speaker; app UI and agent responses are in Spanish.
- User wants a Sova-like (ayconic.io) agent that performs REAL device actions — no mocked/simulated results, ever.
- User chose full/complete automation (tap buttons, fill forms in any app) as the target vision, and delegated the choice of local model (Qwen/Dolphin/Mistral) to the agent.
- User understands full automation requires special Android permissions and native compilation outside this environment; testing of the deepest automation layer can only happen on a real device with a native build.

## Gotchas

- Replit's Expo tooling forbids custom native modules (Expo Go only), forbids EAS CLI commands, and only supports iOS publishing via Expo Launch (not Android) — this blocks compiling the real AccessibilityService + llama.cpp/JNI local LLM inside Replit.
- New Expo dependencies must be added to `artifacts/mobile/package.json` and installed with `pnpm install`, then the `artifacts/mobile: expo` workflow must be restarted to pick them up.
- The mobile workflow's actual name (for `restart_workflow`) is `artifacts/mobile: expo`, not "mobile" — check `listWorkflows()` if unsure.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `artifacts/mobile/native-scaffold/README.md` for the full native automation blueprint (model download URLs, download/init flow, command protocol, system prompt)
