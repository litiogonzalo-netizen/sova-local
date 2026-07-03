import { Feather } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";
import { clearSovaCache, collectDeviceReport, formatBytes, type DeviceReport } from "@/lib/deviceReport";
import * as NativeAutomation from "@/modules/automation-accessibility";

function StatRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.statRow}>
      <View style={[styles.statIcon, { backgroundColor: colors.accent }]}>
        <Feather name={icon} size={15} color={colors.primary} />
      </View>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

function SettingsLink({ label, screen }: { label: string; screen: "storage" | "apps" | "battery" }) {
  const colors = useColors();
  const disabled = !NativeAutomation.isAvailable;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => NativeAutomation.openSystemSettings(screen)}
      style={({ pressed }) => [
        styles.linkButton,
        {
          borderColor: colors.border,
          backgroundColor: colors.card,
          opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[styles.linkButtonText, { color: colors.foreground }]}>{label}</Text>
      <Feather name="external-link" size={15} color={colors.mutedForeground} />
    </Pressable>
  );
}

export default function OptimizerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [report, setReport] = React.useState<DeviceReport | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [clearing, setClearing] = React.useState(false);
  const [lastFreed, setLastFreed] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    const r = await collectDeviceReport().catch(() => null);
    setReport(r);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const onClearCache = async () => {
    setClearing(true);
    const freed = await clearSovaCache().catch(() => 0);
    setLastFreed(freed);
    await load();
    setClearing(false);
  };

  const storagePct =
    report?.storageUsedFraction != null ? Math.round(report.storageUsedFraction * 100) : null;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
    >
      <View style={[styles.badge, { backgroundColor: colors.accent }]}>
        <Feather name="activity" size={22} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>Optimización</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Datos reales de tu equipo — nada simulado. Android no permite que
        ninguna app, incluida Sova, libere RAM o borre la caché de otra app
        sin pasar por las pantallas del propio sistema; por eso esta sección
        combina lo que Sova puede hacer directamente con enlaces reales a
        Ajustes de Android para el resto.
      </Text>

      {loading && !report ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
      ) : report ? (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <StatRow icon="smartphone" label="Equipo" value={report.model} />
          <StatRow icon="cpu" label="Sistema" value={report.osLabel || "—"} />
          <StatRow
            icon="hard-drive"
            label="Almacenamiento usado"
            value={
              storagePct != null
                ? `${formatBytes(report.usedStorageBytes)} (${storagePct}%)`
                : "No disponible"
            }
          />
          <StatRow icon="database" label="Espacio libre" value={formatBytes(report.freeStorageBytes)} />
          <StatRow
            icon="battery-charging"
            label="Batería"
            value={
              report.batteryLevel != null
                ? `${Math.round(report.batteryLevel * 100)}% (${report.batteryState})`
                : "No disponible"
            }
          />
          <StatRow
            icon="wifi"
            label="Red"
            value={`${report.networkType}${report.isConnected === false ? " — desconectado" : ""}`}
          />
        </View>
      ) : (
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          No se pudo leer el estado del equipo en este entorno.
        </Text>
      )}

      <Pressable
        onPress={onClearCache}
        disabled={clearing}
        style={[styles.primaryButton, { backgroundColor: colors.primary, opacity: clearing ? 0.7 : 1 }]}
      >
        {clearing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Liberar caché de Sova Local</Text>
        )}
      </Pressable>
      {lastFreed != null && (
        <Text style={[styles.freedText, { color: colors.mutedForeground }]}>
          {lastFreed > 0 ? `Liberado: ${formatBytes(lastFreed)}` : "La caché ya estaba vacía"}
        </Text>
      )}

      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
        AJUSTES DE ANDROID (sistema)
      </Text>
      <View style={styles.linkGroup}>
        <SettingsLink label="Almacenamiento del sistema" screen="storage" />
        <SettingsLink label="Gestor de apps (RAM, caché por app)" screen="apps" />
        <SettingsLink label="Batería y ahorro de energía" screen="battery" />
      </View>
      {!NativeAutomation.isAvailable && (
        <Text style={[styles.note, { color: colors.mutedForeground }]}>
          Los enlaces directos a Ajustes de Android requieren el build nativo
          (no disponible en Expo Go / esta vista previa) — ver Automatización
          avanzada.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 24 },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 21, fontFamily: "Inter_700Bold", marginBottom: 10 },
  subtitle: { fontSize: 13.5, lineHeight: 20, fontFamily: "Inter_400Regular", marginBottom: 16 },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 6,
    marginBottom: 18,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  statLabel: { fontSize: 12.5, fontFamily: "Inter_400Regular", flex: 1 },
  statValue: { fontSize: 12.5, fontFamily: "Inter_600SemiBold" },
  primaryButton: {
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 6,
  },
  primaryButtonText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  freedText: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 10 },
  sectionLabel: {
    fontSize: 11.5,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    marginTop: 18,
    marginBottom: 8,
  },
  linkGroup: { gap: 10 },
  linkButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  linkButtonText: { fontSize: 13.5, fontFamily: "Inter_500Medium" },
  note: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 12, lineHeight: 17 },
});
