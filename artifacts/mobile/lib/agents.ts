/**
 * Local multi-agent orchestration.
 *
 * Sova Local splits an instruction's action plan across a small team of
 * on-device agents instead of running everything as one linear script:
 *
 * - Planificador: turns the instruction into an ordered list of steps
 *   (see lib/localBrain.ts).
 * - Ejecutor A: steps that don't need to take over the screen (creating a
 *   calendar event, scheduling a reminder) run concurrently.
 * - Ejecutor Principal: steps that take over the screen to open an app or
 *   navigate — always active, since at least one executor must be able to
 *   run screen-taking actions.
 * - Ejecutor C: handles calls, SMS, and web searches — also screen-taking,
 *   so it runs one at a time, in order.
 * - Verificador: reviews every result once the team is done and reports
 *   whether the overall objective was completed.
 *
 * The user can turn individual agents on/off (Ajustes → Panel de
 * multiagentes), keeping between MIN_ACTIVE_AGENTS and MAX_ACTIVE_AGENTS
 * active. "Ejecutor Principal" is pinned — it can't be turned off, since
 * it's the fallback that guarantees any plan can still run. When the whole
 * multi-agent mode is switched off, every step runs sequentially through a
 * single generic agent instead.
 *
 * This is real division of labor over real device actions — there is no
 * simulated output. It is intentionally NOT presented as multiple separate
 * LLMs (e.g. "Qwen agent" + "Mistral agent"), because only one local
 * reasoning engine actually runs on this build; see native-scaffold/README.md
 * for how to wire in additional real local models once compiled natively.
 */

import type { ActionType } from "./localBrain";

export type AgentId = "planner" | "executor-a" | "executor-b" | "executor-c" | "verifier" | "solo";

export const PINNED_AGENT: AgentId = "executor-b";
export const MIN_ACTIVE_AGENTS = 2;
export const MAX_ACTIVE_AGENTS = 5;

export const TOGGLEABLE_AGENTS: AgentId[] = ["planner", "executor-a", "executor-c", "verifier"];

export const AGENTS: Record<AgentId, { name: string; description: string }> = {
  planner: {
    name: "Planificador",
    description: "Convierte tu instrucción en un plan de pasos concretos",
  },
  "executor-a": {
    name: "Ejecutor A",
    description: "Ejecuta en paralelo acciones de fondo (agenda, recordatorios)",
  },
  "executor-b": {
    name: "Ejecutor Principal",
    description: "Abre apps y traza rutas — siempre activo",
  },
  "executor-c": {
    name: "Ejecutor C",
    description: "Se encarga de llamadas, mensajes y búsquedas",
  },
  verifier: {
    name: "Verificador",
    description: "Revisa los resultados y confirma si la misión se cumplió",
  },
  solo: {
    name: "Agente",
    description: "Modo agente único: ejecuta todo de forma secuencial",
  },
};

const BACKGROUND_TYPES: ActionType[] = ["create_event", "set_reminder", "device_report", "optimize_device"];
const SECONDARY_SCREEN_TYPES: ActionType[] = ["call", "send_sms", "search_web"];

/**
 * Assigns each action type to the agent responsible for running it, given
 * the currently active agent roster. Falls back to the pinned executor
 * whenever the specialized agent for that task type is turned off.
 */
export function assignAgent(
  type: ActionType,
  activeAgentIds: AgentId[],
  multiAgentEnabled: boolean,
): AgentId {
  if (!multiAgentEnabled) return "solo";

  if (BACKGROUND_TYPES.includes(type)) {
    return activeAgentIds.includes("executor-a") ? "executor-a" : PINNED_AGENT;
  }
  if (SECONDARY_SCREEN_TYPES.includes(type)) {
    return activeAgentIds.includes("executor-c") ? "executor-c" : PINNED_AGENT;
  }
  return PINNED_AGENT;
}

/**
 * Groups steps into concurrency batches:
 * - All consecutive background-safe steps (executor-a) run together via
 *   Promise.all — real concurrency, not staged animation.
 * - Screen-taking steps each run alone, one after another.
 * When multi-agent mode is off, every step runs in its own sequential
 * batch regardless of type.
 */
export function batchByConcurrency<T extends { type: ActionType }>(
  steps: T[],
  multiAgentEnabled: boolean,
): T[][] {
  if (!multiAgentEnabled) return steps.map((s) => [s]);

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

export function clampActiveAgents(ids: AgentId[]): AgentId[] {
  const withPinned = ids.includes(PINNED_AGENT) ? ids : [...ids, PINNED_AGENT];
  const unique = Array.from(new Set(withPinned));
  if (unique.length < MIN_ACTIVE_AGENTS) {
    for (const candidate of TOGGLEABLE_AGENTS) {
      if (unique.length >= MIN_ACTIVE_AGENTS) break;
      if (!unique.includes(candidate)) unique.push(candidate);
    }
  }
  return unique.slice(0, MAX_ACTIVE_AGENTS).includes(PINNED_AGENT)
    ? unique.slice(0, MAX_ACTIVE_AGENTS)
    : [...unique.slice(0, MAX_ACTIVE_AGENTS - 1), PINNED_AGENT];
}
