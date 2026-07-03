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
import type { PlannedAction } from "./localBrain";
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
    default:
      return {
        ok: false,
        message:
          action.params.note ??
          "Esta acción necesita el módulo de automatización avanzada (ver Automatización avanzada en Ajustes)",
      };
  }
}
