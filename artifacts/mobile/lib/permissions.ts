/**
 * Solicita automáticamente, una sola vez, todos los permisos que Sova Local
 * necesita para ejecutar acciones reales (calendario, notificaciones,
 * contactos). Se dispara apenas se abre la app por primera vez, para que
 * luego cada instrucción se ejecute sin interrupciones. expo-sms no
 * requiere un permiso runtime aparte: usa el compositor nativo de SMS.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Calendar from "expo-calendar";
import * as Contacts from "expo-contacts";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const PRIMED_KEY = "sova_permissions_primed_v2";

/**
 * Returns true the first time it actually primes permissions (so the
 * caller can flash a confirmation toast), false on subsequent launches.
 *
 * Covers every runtime (dangerous) permission Sova Local's real action
 * executors rely on: notifications (reminders), calendar (events),
 * contacts (resolving a name to a number for calls/SMS), and location
 * (tracing routes/directions). SMS itself has no runtime permission —
 * expo-sms opens the native SMS composer — and the accessibility-service
 * permission for on-screen automation cannot be requested here: Android
 * requires that toggle to be a manual tap in Ajustes → Accesibilidad
 * (see modules/automation-accessibility + Ajustes → Automatización
 * avanzada, which deep-links there).
 */
export async function primePermissionsOnce(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const already = await AsyncStorage.getItem(PRIMED_KEY).catch(() => null);
  if (already) return false;

  await Promise.allSettled([
    Notifications.requestPermissionsAsync(),
    Calendar.requestCalendarPermissionsAsync(),
    Contacts.requestPermissionsAsync(),
    Location.requestForegroundPermissionsAsync(),
  ]);

  await AsyncStorage.setItem(PRIMED_KEY, "1").catch(() => {});
  return true;
}
