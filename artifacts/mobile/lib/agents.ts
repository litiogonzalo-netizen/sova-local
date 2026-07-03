/**
 * Local multi-agent orchestration.
 *
 * Sova Local splits an instruction's action plan across a small team of
 * on-device agents instead of running everything as one linear script:
 *
 * - Planificador: turns the instruction into an ordered list of steps
 *   (see lib/localBrain.ts).
 * - Ejecutor A / Ejecutor B: steps that don't need to take over the screen
 *   (creating a calendar event, scheduling a reminder) run concurrently
 *   across two executor agents.
 * - Ejecutor Principal: steps that DO take over the screen (opening an
 *   app, placing a call, navigating, sending an SMS through the system
 *   composer) must run one at a time, in order — only one app can be in
 *   the foreground at once on a phone.
 * - Verificador: reviews every result once the team is done and reports
 *   whether the overall objective was completed.
 *
 * This is real division of labor over real device actions — there is no
 * simulated output. It is intentionally NOT presented as multiple separate
 * LLMs (e.g. "Qwen agent" + "Mistral agent"), because only one local
 * reasoning engine actually runs on this build; see native-scaffold/README.md
 * for how to wire in additional real local models once compiled natively.
 */

import type { ActionType } from "./localBrain";

export type AgentId = "planner" | "executor-a" | "executor-b" | "verifier";

export const AGENTS: Record<AgentId, { name: string; description: string }> = {
  planner: {
    name: "Planificador",
    description: "Convierte tu instrucción en un plan de pasos concretos",
  },
  "executor-a": {
    name: "Ejecutor A",
    description: "Ejecuta acciones en segundo plano (agenda, recordatorios)",
  },
  "executor-b": {
    name: "Ejecutor B",
    description: "Ejecuta acciones que requieren tomar la pantalla (apps, llamadas, mensajes)",
  },
  verifier: {
    name: "Verificador",
    description: "Revisa los resultados y confirma si la misión se cumplió",
  },
};

const BACKGROUND_TYPES: ActionType[] = ["create_event", "set_reminder"];

/**
 * Assigns each action type to the agent responsible for running it.
 */
export function assignAgent(type: ActionType): AgentId {
  if (BACKGROUND_TYPES.includes(type)) return "executor-a";
  return "executor-b";
}

/**
 * Groups steps into concurrency batches:
 * - All consecutive background-safe steps (executor-a) run together via
 *   Promise.all — real concurrency, not staged animation.
 * - Screen-taking steps (executor-b) each run alone, one after another.
 */
export function batchByConcurrency<T extends { type: ActionType }>(
  steps: T[],
): T[][] {
  const batches: T[][] = [];
  let current: T[] = [];

  for (const step of steps) {
    const isBackground = BACKGROUND_TYPES.includes(step.type);
    if (isBackground) {
      current.push(step);
    } else {
      if (current.length > 0) {
        batches.push(current);
        current = [];
      }
      batches.push([step]);
    }
  }
  if (current.length > 0) batches.push(current);
  return batches;
}
