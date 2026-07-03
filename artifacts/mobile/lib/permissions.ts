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
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const PRIMED_KEY = "sova_permissions_primed_v1";

export async function primePermissionsOnce(): Promise<void> {
  if (Platform.OS === "web") return;

  const already = await AsyncStorage.getItem(PRIMED_KEY).catch(() => null);
  if (already) return;

  await Promise.allSettled([
    Notifications.requestPermissionsAsync(),
    Calendar.requestCalendarPermissionsAsync(),
    Contacts.requestPermissionsAsync(),
  ]);

  await AsyncStorage.setItem(PRIMED_KEY, "1").catch(() => {});
}
