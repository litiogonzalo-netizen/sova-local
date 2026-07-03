/**
 * Minimal, dependency-free state machine + pub/sub so any part of the app
 * (actions.ts, the native automation loop, chat UI) can read/observe what
 * the agent is actually doing right now — "Pensando…", "Abriendo Uber…",
 * "Leyendo la pantalla…", "Presionando 'Confirmar'…" — instead of a single
 * opaque "running" spinner. Pure JS, works today in Expo Go; the native
 * automation loop in lib/actions.ts drives it with real phase transitions.
 */

export type AgentState =
  | "IDLE"
  | "PLANNING"
  | "OPENING_APP"
  | "SCANNING_SCREEN"
  | "PERFORMING_CLICK"
  | "WRITING"
  | "WAITING_SCREEN"
  | "PAUSED_SAFETY"
  | "PAUSED_USER_TOUCH"
  | "COMPLETED"
  | "ERROR";

export type AgentStateEvent = {
  state: AgentState;
  detail: string;
};

const STATE_LABELS: Record<AgentState, string> = {
  IDLE: "En espera",
  PLANNING: "Pensando…",
  OPENING_APP: "Abriendo app…",
  SCANNING_SCREEN: "Escaneando la pantalla…",
  PERFORMING_CLICK: "Tocando elemento…",
  WRITING: "Escribiendo texto…",
  WAITING_SCREEN: "Esperando a que cargue…",
  PAUSED_SAFETY: "Pausado por seguridad",
  PAUSED_USER_TOUCH: "Pausado — tocaste la pantalla",
  COMPLETED: "Listo",
  ERROR: "Error",
};

export function labelForState(state: AgentState): string {
  return STATE_LABELS[state];
}

let current: AgentStateEvent = { state: "IDLE", detail: "" };
const listeners = new Set<(event: AgentStateEvent) => void>();

export function setAgentState(state: AgentState, detail = ""): void {
  current = { state, detail };
  listeners.forEach((l) => l(current));
}

export function getAgentState(): AgentStateEvent {
  return current;
}

export function subscribeAgentState(listener: (event: AgentStateEvent) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
