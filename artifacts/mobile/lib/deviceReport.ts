/**
 * Real, on-device diagnostics — no mocked numbers. Every field here comes
 * from an actual Expo/Android API call that works today in Expo Go, unlike
 * the accessibility-driven screen automation (which needs a native build).
 * This is what answers "revisa mi celular y haz un análisis del equipo".
 */

import * as Battery from "expo-battery";
import * as Device from "expo-device";
import * as FileSystemLegacy from "expo-file-system/legacy";
import * as Network from "expo-network";
import { Platform } from "react-native";

export type DeviceReport = {
  model: string;
  osLabel: string;
  totalStorageBytes: number | null;
  freeStorageBytes: number | null;
  usedStorageBytes: number | null;
  storageUsedFraction: number | null;
  batteryLevel: number | null;
  batteryState: string;
  lowPowerMode: boolean | null;
  networkType: string;
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
};

const BATTERY_STATE_LABELS: Record<number, string> = {
  0: "desconocido",
  1: "descargando",
  2: "cargando",
  3: "cargada",
};

function bytesToGb(bytes: number): number {
  return bytes / (1024 * 1024 * 1024);
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return "No disponible";
  const gb = bytesToGb(bytes);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(0)} MB`;
}

/**
 * Collects a full, real snapshot of the device: model, OS, storage,
 * battery, and network — used both for the chat "análisis del equipo"
 * reply and for the Optimización panel in Ajustes.
 */
export async function collectDeviceReport(): Promise<DeviceReport> {
  const [freeStorage, totalStorage, batteryLevel, batteryState, lowPowerMode, networkState] =
    await Promise.all([
      FileSystemLegacy.getFreeDiskStorageAsync().catch(() => null),
      FileSystemLegacy.getTotalDiskCapacityAsync().catch(() => null),
      Battery.getBatteryLevelAsync().catch(() => null),
      Battery.getBatteryStateAsync().catch(() => null),
      Battery.isLowPowerModeEnabledAsync().catch(() => null),
      Network.getNetworkStateAsync().catch(() => null),
    ]);

  const usedStorage =
    totalStorage != null && freeStorage != null ? totalStorage - freeStorage : null;

  return {
    model: Device.modelName ?? Device.deviceName ?? "Dispositivo Android",
    osLabel: `${Device.osName ?? Platform.OS} ${Device.osVersion ?? ""}`.trim(),
    totalStorageBytes: totalStorage,
    freeStorageBytes: freeStorage,
    usedStorageBytes: usedStorage,
    storageUsedFraction:
      totalStorage != null && usedStorage != null && totalStorage > 0
        ? usedStorage / totalStorage
        : null,
    batteryLevel: batteryLevel != null && batteryLevel >= 0 ? batteryLevel : null,
    batteryState: batteryState != null ? (BATTERY_STATE_LABELS[batteryState] ?? "desconocido") : "desconocido",
    lowPowerMode: lowPowerMode,
    networkType: networkState?.type ?? "desconocido",
    isConnected: networkState?.isConnected ?? null,
    isInternetReachable: networkState?.isInternetReachable ?? null,
  };
}

/**
 * Real cache cleanup: deletes every file/folder Sova Local itself has
 * written to its own cache directory and returns the bytes actually freed.
 * Android sandboxes every app so no app — Sova included — can read or wipe
 * another app's private cache/data without that app's own OS-mediated
 * "Borrar caché" button; that limit is why the Optimización panel also
 * deep-links into Android's real Storage/Apps settings for the rest.
 */
export async function clearSovaCache(): Promise<number> {
  const dir = FileSystemLegacy.cacheDirectory;
  if (!dir) return 0;
  let freed = 0;
  try {
    const entries = await FileSystemLegacy.readDirectoryAsync(dir);
    for (const entry of entries) {
      const path = `${dir}${entry}`;
      try {
        const info = await FileSystemLegacy.getInfoAsync(path);
        if (info.exists && "size" in info && typeof info.size === "number") {
          freed += info.size;
        }
        await FileSystemLegacy.deleteAsync(path, { idempotent: true });
      } catch {
        // Ignore individual entries Sova can't delete (e.g. in-use files).
      }
    }
  } catch {
    return 0;
  }
  return freed;
}

/**
 * Turns the raw report into the chat reply for "analiza mi celular" /
 * "revisa el equipo": a real summary plus concrete, honest recommendations
 * (never a fake "optimization complete" message).
 */
export function describeDeviceReport(report: DeviceReport): string {
  const lines: string[] = [];
  lines.push(`📱 ${report.model} — ${report.osLabel}`);

  if (report.totalStorageBytes != null) {
    const pct = report.storageUsedFraction != null ? Math.round(report.storageUsedFraction * 100) : null;
    lines.push(
      `💾 Almacenamiento: ${formatBytes(report.usedStorageBytes)} usados de ${formatBytes(
        report.totalStorageBytes,
      )}${pct != null ? ` (${pct}%)` : ""} — libres: ${formatBytes(report.freeStorageBytes)}`,
    );
    if (report.storageUsedFraction != null && report.storageUsedFraction > 0.85) {
      lines.push("⚠️ Almacenamiento casi lleno. Te recomiendo liberar espacio desde Ajustes → Optimización.");
    }
  } else {
    lines.push("💾 No pude leer el almacenamiento en este entorno de previsualización.");
  }

  if (report.batteryLevel != null) {
    lines.push(
      `🔋 Batería: ${Math.round(report.batteryLevel * 100)}% (${report.batteryState})${
        report.lowPowerMode ? " — ahorro de energía activo" : ""
      }`,
    );
  }

  lines.push(
    `📶 Red: ${report.networkType}${report.isConnected === false ? " — sin conexión" : ""}${
      report.isInternetReachable === false ? " (sin salida a internet)" : ""
    }`,
  );

  lines.push("Ve a Ajustes → Optimización para liberar espacio y revisar más a fondo.");

  return lines.join("\n");
}
