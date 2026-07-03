/**
 * Sova Local's on-device reasoning engine.
 *
 * This is a fully local, offline, rule/pattern-based planner: it never makes
 * a network request. It reads the user's instruction and turns it into an
 * ordered ActionPlan the agent can execute step by step, mirroring how a
 * local LLM (Qwen / Dolphin / Mistral running via llama.cpp) would produce
 * a plan — but using deterministic pattern matching so it runs instantly
 * on-device without shipping a multi-gigabyte model.
 *
 * IMPORTANT: this module is intentionally isolated behind the `planTask()`
 * function. To swap in a real local LLM (e.g. via llama.rn) once it's built
 * outside Replit (see native-scaffold/README.md), replace the body of
 * `planTask()` with a call to the local model — nothing else in the app
 * needs to change.
 */

import { findAppByKeywords } from "./appsCatalog";

export type ActionType =
  | "open_app"
  | "search_web"
  | "send_sms"
  | "call"
  | "create_event"
  | "set_reminder"
  | "navigate"
  | "share"
  | "visual_automation"
  | "unknown";

export type PlannedAction = {
  id: string;
  type: ActionType;
  label: string;
  params: Record<string, string>;
};

export type ActionPlan = {
  summary: string;
  steps: PlannedAction[];
};

function id(): string {
  return Date.now().toString() + Math.random().toString(36).substring(2, 9);
}

function extractQuoted(text: string): string | null {
  const match = text.match(/"([^"]+)"|'([^']+)'/);
  return match ? (match[1] ?? match[2] ?? null) : null;
}

function extractAfter(text: string, markers: string[]): string | null {
  const lower = text.toLowerCase();
  for (const marker of markers) {
    const idx = lower.indexOf(marker);
    if (idx !== -1) {
      const rest = text.slice(idx + marker.length).trim();
      if (rest.length > 0) return rest;
    }
  }
  return null;
}

/**
 * Fully local, offline task planner. No network calls of any kind.
 */
export function planTask(instruction: string): ActionPlan {
  const text = instruction.trim();
  const lower = text.toLowerCase();
  const steps: PlannedAction[] = [];

  const wantsCall = /\b(llama|llamar|call)\b/.test(lower);
  const wantsSms = /\b(manda|envia|envía|escribe|texto|sms|mensaje|message)\b/.test(lower);
  const wantsEvent = /\b(agenda|programa|cita|evento|reunion|reunión|schedule|event)\b/.test(lower);
  const wantsReminder = /\b(recu[eé]rdame|recordatorio|remind)\b/.test(lower);
  const wantsRide = /\b(uber|viaje|taxi|ride)\b/.test(lower);
  const wantsSearch = /\b(busca|buscar|search|pide|ordena|pedir|order|compra)\b/.test(lower);
  const wantsNavigate = /\b(llevame|lleva|direcciones|como llego|ruta)\b/.test(lower);

  // Multi-step, in-app, screen-level automation (open app + perceive + act on
  // real content, e.g. "abre TikTok y dale like a los videos de IA"). This
  // requires the native AccessibilityService bridge — see
  // native-scaffold/README.md and lib/nativeAutomation.ts.
  const wantsVisualAutomation =
    /\b(dale like|da like|like a|dar like|comenta|comentale|sigue a|síguelo|siguelo|desliza|deslizar|scroll|navega( en| por)?|explora|recorre|automatiza|controla|revisa (todos|todas)|responde a|contesta a)\b/.test(
      lower,
    );

  const app = findAppByKeywords(lower);

  if (app && wantsVisualAutomation) {
    steps.push({
      id: id(),
      type: "visual_automation",
      label: `Automatizar en ${app.label}: ${text}`,
      params: { appId: app.id, instruction: text },
    });
    return { summary: text, steps };
  }

  if (app) {
    steps.push({
      id: id(),
      type: "open_app",
      label: `Abrir ${app.label}`,
      params: { appId: app.id },
    });
  }

  if (wantsCall) {
    const number = text.match(/\+?\d[\d\s-]{5,}/)?.[0]?.replace(/\s|-/g, "") ?? "";
    const name = extractAfter(lower, ["llama a ", "llamar a ", "call "]) ?? "";
    steps.push({
      id: id(),
      type: "call",
      label: number ? `Llamar a ${number}` : `Llamar a ${name || "contacto"}`,
      params: { number, name },
    });
  } else if (wantsSms) {
    const body = extractQuoted(text) ?? extractAfter(lower, ["que diga ", "diciendo ", "dile "]) ?? text;
    const to = extractAfter(lower, ["a ", "para "]) ?? "";
    steps.push({
      id: id(),
      type: "send_sms",
      label: `Enviar mensaje${to ? " a " + to : ""}`,
      params: { to, body },
    });
  } else if (wantsEvent) {
    const title = extractQuoted(text) ?? extractAfter(lower, ["agenda ", "programa ", "cita para "]) ?? text;
    steps.push({
      id: id(),
      type: "create_event",
      label: `Crear evento: ${title}`,
      params: { title },
    });
  } else if (wantsReminder) {
    const title = extractQuoted(text) ?? extractAfter(lower, ["recuérdame ", "recuerdame ", "recordatorio de "]) ?? text;
    steps.push({
      id: id(),
      type: "set_reminder",
      label: `Recordatorio: ${title}`,
      params: { title },
    });
  } else if (wantsRide) {
    steps.push({
      id: id(),
      type: "unknown",
      label: "Preparar solicitud de viaje",
      params: { note: "Se abrió Uber para completar la reserva" },
    });
  } else if (wantsNavigate) {
    const destination =
      extractQuoted(text) ?? extractAfter(lower, ["a ", "hasta ", "hacia "]) ?? text;
    steps.push({
      id: id(),
      type: "navigate",
      label: `Trazar ruta a ${destination}`,
      params: { destination },
    });
  } else if (wantsSearch && !app) {
    steps.push({
      id: id(),
      type: "search_web",
      label: `Buscar "${text}"`,
      params: { query: text },
    });
  }

  if (steps.length === 0) {
    steps.push({
      id: id(),
      type: "unknown",
      label: "No pude identificar una acción concreta para eso todavía",
      params: { raw: text },
    });
  }

  return {
    summary: text,
    steps,
  };
}
