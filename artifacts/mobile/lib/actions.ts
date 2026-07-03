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
import * as FileSystemLegacy from "expo-file-system/legacy";

import { APPS_CATALOG } from "./appsCatalog";
import { findContactNumber } from "./contacts";
import { setAgentState } from "./agentState";
import { requestUserConfirmation } from "./confirmBridge";
import type { PlannedAction } from "./localBrain";
import * as NativeAutomation from "../modules/automation-accessibility";
import { flashSettingsToast, flashToast } from "./toastBridge";
import { clearSovaCache, collectDeviceReport, describeDeviceReport, formatBytes } from "./deviceReport";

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

// A high ceiling (not an artificially small one) so long/"infinite"
// research or automation instructions can genuinely keep going — real
// stopping happens on emergency stop, screen-content exhaustion (see
// STABLE_SNAPSHOT_LIMIT below), or this safety ceiling to protect battery.
const MAX_AUTOMATION_STEPS = 500;
// If the on-screen content stops changing for this many consecutive scans,
// we've reached the real end of the feed/page — stop instead of scrolling
// forever against nothing new.
const STABLE_SNAPSHOT_LIMIT = 6;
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
  let stableSnapshots = 0;
  let lastSnapshotSignature = "";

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

    // Real end-of-content detection: if the visible screen keeps producing
    // the exact same snapshot after several scrolls, there's nothing new
    // left to see — stop instead of scrolling forever against a dead end.
    const signature = nodes.map((n) => `${n.text}|${n.desc}`).join(";").slice(0, 4000);
    if (signature === lastSnapshotSignature) {
      stableSnapshots++;
      if (stableSnapshots >= STABLE_SNAPSHOT_LIMIT) break;
    } else {
      stableSnapshots = 0;
      lastSnapshotSignature = signature;
    }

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

/** Real device diagnostics for "revisa mi celular y analiza el equipo". */
async function reportOnDevice(): Promise<ExecutionResult> {
  const report = await collectDeviceReport();
  return { ok: true, message: describeDeviceReport(report) };
}

/**
 * Real optimization pass: frees whatever Sova Local can genuinely free
 * itself (its own cache) and reports it, then hands the user off to
 * Android's own Storage/Apps/Battery settings for everything an app is not
 * allowed to touch by itself. No app — Sova included — can silently free
 * another app's RAM or storage; that would break Android's sandbox, and no
 * legitimate app (rooted or not) can do it without the OS's own UI.
 */
async function optimizeDevice(): Promise<ExecutionResult> {
  const before = await collectDeviceReport();
  const freed = await clearSovaCache();
  const openedStorage = NativeAutomation.openSystemSettings("storage");

  const lines: string[] = [];
  lines.push(
    freed > 0
      ? `🧹 Liberé ${formatBytes(freed)} de la caché propia de Sova Local.`
      : "🧹 La caché propia de Sova Local ya estaba vacía.",
  );
  if (before.freeStorageBytes != null) {
    lines.push(`💾 Espacio libre actual: ${formatBytes(before.freeStorageBytes)}.`);
  }
  lines.push(
    openedStorage
      ? "📂 Abrí Ajustes → Almacenamiento de Android para que puedas liberar espacio de otras apps (Android no permite que ninguna app, incluida Sova, borre la caché de otra app sin pasar por esa pantalla)."
      : "📂 Ve a Ajustes → Almacenamiento de Android para liberar espacio de otras apps — Android no permite que ninguna app borre la caché de otra sin esa pantalla del sistema.",
  );
  if (!NativeAutomation.isAvailable) {
    lines.push(
      "ℹ️ En esta vista previa (Expo Go) no puedo abrir Ajustes del sistema directamente ni medir la RAM en uso por otras apps; eso requiere compilar la app fuera de Replit — ver Automatización avanzada.",
    );
  }
  return { ok: true, message: lines.join("\n") };
}

/**
 * "Investiga a fondo X": opens a real web search and, if the native
 * accessibility build is present, keeps reading/scrolling the real browser
 * screen for as long as there's genuinely new content (see
 * STABLE_SNAPSHOT_LIMIT) instead of stopping after a couple of steps —
 * this is what makes long/"infinite" research instructions not give up.
 */
async function research(topic: string): Promise<ExecutionResult> {
  const query = topic.trim() || "";
  if (!query) return { ok: false, message: "No identifiqué el tema a investigar" };

  if (!NativeAutomation.isAvailable || !NativeAutomation.isServiceEnabled()) {
    await searchWeb(query);
    return {
      ok: true,
      message: `Abrí una búsqueda real sobre "${query}". Para que Sova Local lea y recorra los resultados por sí sola (varias páginas, varios pasos) sin que tengas que hacerlo tú, activa el servicio de Accesibilidad — ver Automatización avanzada en Ajustes.`,
    };
  }

  return runVisualAutomation("browser", `investiga a fondo sobre ${query}, explora y recorre los resultados`);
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
    case "device_report":
      return reportOnDevice();
    case "optimize_device":
      return optimizeDevice();
    case "research":
      return research(action.params.topic ?? "");
    default:
      return {
        ok: false,
        message:
          action.params.note ??
          "Esta acción necesita el módulo de automatización avanzada (ver Automatización avanzada en Ajustes)",
      };
  }
}
