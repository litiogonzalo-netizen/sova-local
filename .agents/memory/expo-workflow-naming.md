---
name: Expo mobile workflow naming
description: The restart_workflow name for an Expo mobile artifact is not its slug
---

For an Expo mobile artifact registered at `artifacts/<slug>`, the actual workflow name (needed for `restart_workflow`) is formatted like `artifacts/<slug>: expo`, not the slug alone and not the app's display title.

**Why:** `restart_workflow` failed repeatedly with `RUN_COMMAND_NOT_FOUND` when guessing names like the artifact dir (`mobile`), the service name from artifact.toml (`expo`), and the app title (`Sova Local`) individually.

**How to apply:** if a workflow restart fails with `RUN_COMMAND_NOT_FOUND`, call `listWorkflows()` via code_execution to get the exact registered name before retrying.
