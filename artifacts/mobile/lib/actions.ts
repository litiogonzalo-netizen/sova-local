/**
 * Real, on-device action executors. Every function here performs a genuine
 * device action (no mocked/fake results) using APIs available without a
 * custom native build. Cross-app UI automation (tapping buttons inside
 * Uber/WhatsApp/etc.) requires an Android AccessibilityService, which this
 * environment cannot build or run — see native-scaffold/README.md.
 */

import * as Calendar from "expo-calendar";
import { Linking } from "react-native";
import * as Notifications from "expo-notifications";
import * as SMS from "expo-sms";

import { APPS_CATALOG } from "./appsCatalog";
import { findContactNumber } from "./contacts";
import { setAgentState } from "./agentState";
import { requestUserConfirmation } from "./confirmBridge";
import type { PlannedAction } from "./localBrain";
import * as NativeAutomation from "../modules/automation-accessibility";
import { flashSettingsToast, flashToast } from "./toastBridge";

export type ExecutionResult = {
  ok: boolean;
  message: string;
};

async function openApp(appId: string): Promise<ExecutionResult> {
  const app = APPS_CATALOG.find((a) => a.id === appId);
  if (!app) return { ok: false, message: "No conozco esa app todavía" };

  const url = app.scheme && !app.scheme.startsWith("http") ? app.scheme : app.scheme;
  try {
    if (url) {
      const supported = await Linking.canOpenURL(url).catch(() => false);
      if (supported) {
        await Linking.openURL(url);
        return { ok: true, message: `${app.label} abierta` };
      }
    }
    const marketUrl = `market://details?id=${app.androidPackage}`;
    const canOpenStore = await Linking.canOpenURL(marketUrl).catch(() => false);
    if (canOpenStore) {
      await Linking.openURL(marketUrl);
      return { ok: true, message: `${app.label} no está instalada — abrí la Play Store` };
    }
    return { ok: false, message: `No se pudo abrir ${app.label} en este dispositivo` };
  } catch {
    return { ok: false, message: `No se pudo abrir ${app.label}` };
  }
}

async function searchWeb(query: string): Promise<ExecutionResult> {
  const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  await Linking.openURL(url);
  return { ok: true, message: `Búsqueda abierta: "${query}"` };
}

async function sendSms(to: string, body: string, name?: string): Promise<ExecutionResult> {
  const available = await SMS.isAvailableAsync();
  if (!available) {
    flashSettingsToast("Este dispositivo no puede enviar SMS desde esta app.");
    return { ok: false, message: "Este dispositivo no puede enviar SMS" };
  }
  let recipient = to;
  if (!recipient && name) {
    recipient = (await findContactNumber(name).catch(() => null)) ?? "";
  }
  const { result } = await SMS.sendSMSAsync(recipient ? [recipient] : [], body);
  if (result === "sent" || result === "unknown") {
    return { ok: true, message: "Mensaje enviado" };
  }
  return { ok: false, message: "El envío del mensaje fue cancelado" };
}

async function makeCall(number: string, name?: string): Promise<ExecutionResult> {
  let target = number;
  if (!target && name) {
    target = (await findContactNumber(name).catch(() => null)) ?? "";
  }
  if (!target) {
    return { ok: false, message: "No identifiqué un número para llamar" };
  }
  const url = `tel:${target}`;
  const canOpen = await Linking.canOpenURL(url).catch(() => false);
  if (!canOpen) {
    flashSettingsToast("No se pudo iniciar la llamada. Revisa los permisos de teléfono.");
    return { ok: false, message: "No se pudo iniciar la llamada" };
  }
  await Linking.openURL(url);
  return { ok: true, message: `Llamando a ${target}` };
}

async function createEvent(title: string): Promise<ExecutionResult> {
  flashToast("Sova necesita permiso de calendario para crear este evento…");
  const { status, canAskAgain } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== "granted") {
    if (!canAskAgain) {
      flashSettingsToast("Permiso de calendario bloqueado. Actívalo en Ajustes.");
    }
    return { ok: false, message: "Sin permiso de calendario" };
  }
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const defaultCalendar =
    calendars.find((c) => c.allowsModifications) ?? calendars[0];
  if (!defaultCalendar) {
    return { ok: false, message: "No hay un calendario disponible en este dispositivo" };
  }
  const startDate = new Date(Date.now() + 60 * 60 * 1000);
  const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  await Calendar.createEventAsync(defaultCalendar.id, {
    title,
    startDate,
    endDate,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return { ok: true, message: `Evento creado: ${title}` };
}

async function setReminder(title: string): Promise<ExecutionResult> {
  flashToast("Sova necesita permiso de notificaciones para el recordatorio…");
  const { status, canAskAgain } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") {
    if (!canAskAgain) {
      flashSettingsToast("Permiso de notificaciones bloqueado. Actívalo en Ajustes.");
    }
    return { ok: false, message: "Sin permiso de notificaciones" };
  }
  await Notifications.scheduleNotificationAsync({
    content: { title: "Sova Local", body: title },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 60 * 30,
    },
  });
  return { ok: true, message: `Recordatorio programado: ${title}` };
}

async function navigate(destination: string): Promise<ExecutionResult> {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  await Linking.openURL(url);
  return { ok: true, message: `Ruta abierta hacia ${destination}` };
}

const STOPWORDS = new Set([
  "el", "la", "los", "las", "de", "del", "en", "y", "que", "un", "una", "unos", "unas",
  "todos", "todas", "los videos", "video", "videos", "les", "le", "da", "dale", "like",
  "a", "con", "por", "para", "abre", "abrir", "abre y", "sobre",
]);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Pulls out the topic the user wants Sova to look for on screen, e.g. "inteligencia artificial". */
function extractTopicKeywords(instruction: string): string[] {
  const lower = instruction.toLowerCase();
  const markers = [
    "que digan o hablen sobre ",
    "que hablen sobre ",
    "que hablen de ",
    "que digan sobre ",
    "que digan de ",
    "sobre ",
    "relacionados con ",
    "relacionado con ",
    "de ",
  ];
  let topic = "";
  for (const marker of markers) {
    const idx = lower.indexOf(marker);
    if (idx !== -1) {
      topic = instruction.slice(idx + marker.length).trim();
      break;
    }
  }
  if (!topic) return [];
  const words = normalize(topic)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  return Array.from(new Set(words));
}

const MAX_AUTOMATION_STEPS = 25;
const STEP_DELAY_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Words that mean "this tap/write could spend money or move funds". Sova
 * Local must never let the automation loop press these without an explicit
 * human confirmation first — see ConfirmModal.
 */
const SENSITIVE_PATTERN =
  /\b(pagar|pago|comprar|compra|confirmar compra|confirmar pago|transferir|transferencia|enviar dinero|donar|donaci[oó]n|suscrib|checkout|buy now|pay|purchase|transfer money)\b/i;

function isSensitiveText(text: string): boolean {
  return SENSITIVE_PATTERN.test(text);
}

/**
 * Real blocking safety gate: shows the ConfirmModal and only lets the
 * automation loop proceed with a sensitive tap/write if the user explicitly
 * taps "Confirmar". Returns false (and leaves the action un-executed) on
 * cancel or timeout.
 */
async function confirmSensitiveStep(label: string): Promise<boolean> {
  setAgentState("PAUSED_SAFETY", label);
  const confirmed = await requestUserConfirmation({
    title: "Acción sensible detectada",
    message: `Sova Local está a punto de: "${label}". Esto puede implicar un pago o movimiento de dinero. ¿Confirmas que quieres continuar?`,
  });
  return confirmed;
}

/**
 * Real, perception-based, cross-app automation: opens the target app, then
 * repeatedly reads the actual on-screen accessibility tree and acts on it
 * (tap a matching "like"/action element, then scroll for more content).
 * Every tap/scroll here is a genuine AccessibilityService action against
 * whatever is really on screen — nothing is simulated. Only runs once this
 * project is compiled natively (see native-scaffold/README.md) and the user
 * has enabled Sova Local under Ajustes → Accesibilidad.
 */
async function runVisualAutomation(appId: string, instruction: string): Promise<ExecutionResult> {
  const app = APPS_CATALOG.find((a) => a.id === appId);
  if (!app) return { ok: false, message: "No conozco esa app todavía" };

  if (!NativeAutomation.isAvailable) {
    flashSettingsToast(
      "Esta acción necesita el build nativo de Sova Local (con AccessibilityService). Compílalo fuera de Replit — ver Automatización avanzada en Ajustes.",
    );
    return {
      ok: false,
      message:
        "Automatización visual no disponible en este build. Compila la app fuera de Replit (Android Studio / tu cuenta de EAS) para activar el control real de pantalla — ver Automatización avanzada en Ajustes.",
    };
  }

  if (!NativeAutomation.isServiceEnabled()) {
    flashToast("Activa Sova Local en Ajustes → Accesibilidad para permitir el control de pantalla.", {
      label: "Abrir ajustes",
      onPress: () => NativeAutomation.openAccessibilitySettings(),
    });
    return {
      ok: false,
      message: "Sova Local necesita que actives el servicio de Accesibilidad para automatizar la pantalla",
    };
  }

  if (isSensitiveText(instruction)) {
    const confirmed = await confirmSensitiveStep(instruction);
    if (!confirmed) {
      setAgentState("IDLE");
      return { ok: false, message: "Acción cancelada por seguridad: el usuario no confirmó el pago/transferencia" };
    }
  }

  setAgentState("OPENING_APP", app.label);
  const launched = NativeAutomation.launchApp(app.androidPackage);
  if (!launched) {
    setAgentState("ERROR", `No se pudo abrir ${app.label}`);
    return { ok: false, message: `No se pudo abrir ${app.label} para automatizar` };
  }
  await NativeAutomation.waitForScreenStable(2500);

  const topicKeywords = extractTopicKeywords(instruction);
  const wantsLike = /\b(dale like|da like|like a|dar like)\b/.test(instruction.toLowerCase());
  const visitedTexts = new Set<string>();
  let actionsPerformed = 0;

  for (let step = 0; step < MAX_AUTOMATION_STEPS; step++) {
    // Emergency stop: if a real human just touched the screen, hand control
    // back to them immediately instead of fighting over the phone.
    if (NativeAutomation.isPausedByUserTouch()) {
      setAgentState("PAUSED_USER_TOUCH");
      return {
        ok: false,
        message: "Automatización pausada: detecté que tocaste la pantalla manualmente",
      };
    }

    setAgentState("SCANNING_SCREEN", app.label);
    const nodes = NativeAutomation.getScreenSnapshot();
    if (nodes.length === 0) break;

    if (topicKeywords.length > 0) {
      const contentMatch = nodes.find((n) => {
        const haystack = normalize(`${n.text} ${n.desc}`);
        const key = `${n.text}|${n.desc}`;
        return topicKeywords.some((k) => haystack.includes(k)) && !visitedTexts.has(key);
      });

      if (contentMatch) {
        visitedTexts.add(`${contentMatch.text}|${contentMatch.desc}`);
        if (wantsLike) {
          const likeNode = nodes.find((n) => {
            const desc = normalize(n.desc);
            return n.clickable && (desc.includes("like") || desc.includes("me gusta") || desc.includes("corazon"));
          });
          if (likeNode) {
            if (isSensitiveText(`${likeNode.text} ${likeNode.desc}`)) {
              const confirmed = await confirmSensitiveStep(`tocar "${likeNode.text || likeNode.desc}"`);
              if (!confirmed) continue;
            }
            setAgentState("PERFORMING_CLICK", likeNode.text || likeNode.desc || "elemento");
            NativeAutomation.performCommand({ type: "CLICK_XY", x: likeNode.x, y: likeNode.y });
            actionsPerformed++;
            await NativeAutomation.waitForScreenStable(1500);
          }
        }
      }
    }

    setAgentState("WAITING_SCREEN", app.label);
    NativeAutomation.performCommand({ type: "SCROLL", direction: "DOWN" });
    await sleep(STEP_DELAY_MS);
  }

  setAgentState("COMPLETED", app.label);

  if (topicKeywords.length === 0) {
    return {
      ok: true,
      message: `Navegación completada en ${app.label} (no se identificó un tema específico para filtrar contenido).`,
    };
  }

  return {
    ok: true,
    message:
      actionsPerformed > 0
        ? `Listo: recorrí ${app.label} e interactué con ${actionsPerformed} publicación(es) sobre "${topicKeywords.join(" ")}"`
        : `Recorrí ${app.label} pero no encontré contenido sobre "${topicKeywords.join(" ")}" en esta sesión`,
  };
}

export async function executeAction(action: PlannedAction): Promise<ExecutionResult> {
  switch (action.type) {
    case "open_app":
      return openApp(action.params.appId ?? "");
    case "search_web":
      return searchWeb(action.params.query ?? "");
    case "send_sms":
      return sendSms(action.params.to ?? "", action.params.body ?? "", action.params.to);
    case "call":
      return makeCall(action.params.number ?? "", action.params.name);
    case "create_event":
      return createEvent(action.params.title ?? "Evento");
    case "set_reminder":
      return setReminder(action.params.title ?? "Recordatorio");
    case "navigate":
      return navigate(action.params.destination ?? "");
    case "visual_automation":
      return runVisualAutomation(action.params.appId ?? "", action.params.instruction ?? "");
    default:
      return {
        ok: false,
        message:
          action.params.note ??
          "Esta acción necesita el módulo de automatización avanzada (ver Automatización avanzada en Ajustes)",
      };
  }
}
